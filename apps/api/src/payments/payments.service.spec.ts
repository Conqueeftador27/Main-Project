import { createHmac } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { admin, borrower, loanOfficer, makeLoanWorld, approveSalaryApplication } from '../testing/world';
import { PaymentsService } from './payments.service';
import { SandboxProvider } from '../providers/sandbox.provider';
import type { CheckoutSessionRequest, PaymentProvider } from '../providers/payment-provider.interface';

async function makeActiveLoan() {
  const world = makeLoanWorld();
  const app = approveSalaryApplication(world.applications, world.pricing);
  const { loan, disbursement } = await world.loans.bookFromApplication(loanOfficer, {
    applicationId: app.id,
    method: 'gcash',
    destinationMasked: 'GCash ···0142',
  });
  world.loans.confirmDisbursement(admin, disbursement.id);
  return { ...world, loan };
}

describe('PaymentsService (M10 sandbox)', () => {
  it('allocates a verified payment fee→interest→principal and marks the loan paid at the end', async () => {
    const { store, loan, env } = await makeActiveLoan();
    const payments = new PaymentsService(store, new AuditService(store), new NotificationsService(store), new SandboxProvider(), env);

    const intent = payments.createIntent(borrower, {
      loanAccountId: loan.id,
      amountPeso: 3766.66,
      channel: 'gcash',
      idempotencyKey: 'idem-key-0001',
    });
    const replay = payments.createIntent(borrower, {
      loanAccountId: loan.id,
      amountPeso: 3766.66,
      channel: 'gcash',
      idempotencyKey: 'idem-key-0001',
    });
    expect(replay.id).toBe(intent.id);

    expect(() =>
      payments.handleWebhook(loanOfficer, { providerRef: intent.providerRef, providerStatus: 'success', amountPeso: 1 }),
    ).toThrow();

    const done = payments.handleWebhook(loanOfficer, {
      providerRef: intent.providerRef,
      providerStatus: 'success',
      amountPeso: 3766.66,
    });
    expect(done.status).toBe('successful');
    expect(done.allocations).toEqual([
      { scheduleIndex: 1, principalPeso: '3333.33', interestPeso: '400.00', feePeso: '33.33' },
    ]);

    // Webhook replay never double-posts.
    const again = payments.handleWebhook(loanOfficer, {
      providerRef: intent.providerRef,
      providerStatus: 'success',
      amountPeso: 3766.66,
    });
    expect(again.status).toBe('successful');

    const rest = payments.createIntent(borrower, {
      loanAccountId: loan.id,
      amountPeso: 17833.34,
      channel: 'gcash',
      idempotencyKey: 'idem-key-0002',
    });
    payments.handleWebhook(loanOfficer, { providerRef: rest.providerRef, providerStatus: 'success', amountPeso: 17833.34 });
    expect(store.loanAccounts.find((l) => l.id === loan.id)?.status).toBe('paid');

    // Reversal reopens the loan.
    payments.reverse(loanOfficer, rest.id, 'Duplicate (SAMPLE)');
    expect(store.loanAccounts.find((l) => l.id === loan.id)?.status).toBe('active');
  });

  it('creates a checkout session for a pending intent via the provider adapter', async () => {
    const { store, loan, env } = await makeActiveLoan();
    const captured: CheckoutSessionRequest[] = [];
    const fakeProvider: PaymentProvider = {
      name: 'fake',
      initiateDisbursement: async () => ({ providerRef: 'x', status: 'pending' }),
      createCheckoutSession: async (req) => {
        captured.push(req);
        return { checkoutUrl: 'https://checkout.example/cs_1', providerRef: 'cs_1' };
      },
    };
    const payments = new PaymentsService(store, new AuditService(store), new NotificationsService(store), fakeProvider, env);
    const intent = payments.createIntent(borrower, {
      loanAccountId: loan.id,
      amountPeso: 3766.66,
      channel: 'gcash',
      idempotencyKey: 'idem-checkout-1',
    });

    const session = await payments.createCheckoutSession(borrower, intent.id, { successUrl: 'https://example.com/ok' });
    expect(session.checkoutUrl).toBe('https://checkout.example/cs_1');
    expect(captured).toHaveLength(1);
    expect(captured[0]).toMatchObject({ amountCentavos: 376666, paymentMethodTypes: ['gcash'], reference: intent.id });
    expect(store.payments.find((p) => p.id === intent.id)?.checkoutUrl).toBe('https://checkout.example/cs_1');
  });

  it('confirms payment from a signature-verified PayMongo checkout webhook, idempotently', async () => {
    const { store, loan, env } = await makeActiveLoan();
    const fakeProvider: PaymentProvider = {
      name: 'fake',
      initiateDisbursement: async () => ({ providerRef: 'x', status: 'pending' }),
      createCheckoutSession: async () => ({ checkoutUrl: 'https://checkout.example/cs_9', providerRef: 'cs_9' }),
    };
    const payments = new PaymentsService(store, new AuditService(store), new NotificationsService(store), fakeProvider, env);
    const intent = payments.createIntent(borrower, {
      loanAccountId: loan.id,
      amountPeso: 3766.66,
      channel: 'gcash',
      idempotencyKey: 'idem-webhook-1',
    });
    await payments.createCheckoutSession(borrower, intent.id, {});

    const payload = {
      data: {
        id: 'evt_pay_1',
        type: 'checkout_session.payment.paid',
        data: { id: 'cs_9', attributes: { livemode: false, reference_number: intent.id } },
      },
    };
    const rawBody = JSON.stringify(payload);
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', 'whsec_test').update(`${t}.${rawBody}`).digest('hex');
    const header = `t=${t},te=${sig},li=`;

    expect(() => payments.handleProviderWebhook(`${rawBody} `, header)).toThrow();
    const result = payments.handleProviderWebhook(rawBody, header);
    expect(result).toMatchObject({ received: true, paymentId: intent.id });
    expect(store.payments.find((p) => p.id === intent.id)?.status).toBe('successful');

    const replay = payments.handleProviderWebhook(rawBody, header);
    expect(replay.duplicate).toBe(true);
  });

  it('rejects a signature-verified webhook that matches no payment (401)', async () => {
    const { store, loan, env } = await makeActiveLoan();
    const fakeProvider: PaymentProvider = {
      name: 'fake',
      initiateDisbursement: async () => ({ providerRef: 'x', status: 'pending' }),
      createCheckoutSession: async () => ({ checkoutUrl: 'https://checkout.example/cs_x', providerRef: 'cs_x' }),
    };
    const payments = new PaymentsService(store, new AuditService(store), new NotificationsService(store), fakeProvider, env);
    const payload = {
      data: {
        id: 'evt_unmatched_1',
        type: 'checkout_session.payment.paid',
        data: { id: 'cs_unknown', attributes: { livemode: false, reference_number: 'pay_does_not_exist' } },
      },
    };
    const rawBody = JSON.stringify(payload);
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', 'whsec_test').update(`${t}.${rawBody}`).digest('hex');
    const header = `t=${t},te=${sig},li=`;

    const paymentsBefore = store.payments.length;
    expect(() => payments.handleProviderWebhook(rawBody, header)).toThrow();

    // No payment created, no loan touched — unmatched webhook has zero financial effect.
    expect(store.payments).toHaveLength(paymentsBefore);
    expect(store.loanAccounts.find((l) => l.id === loan?.id)?.status).toBe('active');
  });
});
