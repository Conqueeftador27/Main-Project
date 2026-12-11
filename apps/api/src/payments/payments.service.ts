import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import Decimal from 'decimal.js';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { LoanAccountRecord, PaymentAllocationRecord, PaymentRecord, StoreService } from '../store/store.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import { PAYMENT_PROVIDER, PaymentProvider } from '../providers/payment-provider.interface';
import { verifyPayMongoSignature } from '../providers/paymongo-signature';
import { CreateCheckoutSessionDto, CreatePaymentIntentDto, PaymentWebhookDto } from './dto';

Decimal.set({ precision: 34, rounding: Decimal.ROUND_HALF_UP });

function money(value: Decimal): string {
  return value.toDecimalPlaces(2).toFixed(2);
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
    @Inject(ENVIRONMENT) private readonly env: EnvironmentConfig,
  ) {}

  private methodTypesForChannel(channel: PaymentRecord['channel']): string[] {
    // Confirmed against PayMongo docs examples (qrph shown); gcash/maya/bank
    // mappings to re-confirm at contracting against the account's enabled methods.
    if (channel === 'gcash') return ['gcash'];
    if (channel === 'maya') return ['maya'];
    return ['qrph'];
  }

  async createCheckoutSession(user: AuthenticatedUser, paymentId: string, dto: CreateCheckoutSessionDto) {
    const payment = this.getPayment(user, paymentId);
    if (payment.status !== 'pending') {
      throw new ConflictException('A checkout session can only be created for a pending payment.');
    }
    let session;
    try {
      session = await this.provider.createCheckoutSession({
        amountCentavos: Math.round(Number(payment.amountPeso) * 100),
        description: `Loan payment ${payment.id}`,
        reference: payment.id,
        paymentMethodTypes: this.methodTypesForChannel(payment.channel),
        successUrl: dto.successUrl,
        cancelUrl: dto.cancelUrl,
        metadata: { paymentId: payment.id, loanAccountId: payment.loanAccountId },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Checkout session creation failed';
      this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: payment.entityId, action: 'payment.checkout_session_failed', recordType: 'payment', recordId: payment.id, metadata: { provider: this.provider.name, message } });
      throw err instanceof BadGatewayException ? err : new BadGatewayException(message);
    }
    payment.checkoutUrl = session.checkoutUrl;
    payment.checkoutProviderRef = session.providerRef;
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: payment.entityId, action: 'payment.checkout_session_created', recordType: 'payment', recordId: payment.id, metadata: { provider: this.provider.name, providerRef: session.providerRef } });
    return { paymentId: payment.id, checkoutUrl: session.checkoutUrl, providerRef: session.providerRef, status: payment.status };
  }

  private ownPersonId(user: AuthenticatedUser): string | undefined {
    return this.store.persons.find((row) => row.userId === user.id)?.id;
  }

  private assertLoanAccess(user: AuthenticatedUser, loan: LoanAccountRecord): void {
    const personId = this.ownPersonId(user);
    const own = personId !== undefined && loan.personId === personId;
    const staff = user.permissions.includes('payments:verify') && user.entityIds.includes(loan.entityId);
    if (!own && !staff) throw new ForbiddenException('Not allowed to access payments for this loan.');
  }

  private paidByRow(loan: LoanAccountRecord): Array<{ principal: Decimal; interest: Decimal; fee: Decimal }> {
    const rows = loan.schedule.map(() => ({ principal: new Decimal(0), interest: new Decimal(0), fee: new Decimal(0) }));
    for (const payment of this.store.payments) {
      if (payment.loanAccountId !== loan.id || payment.status !== 'successful') continue;
      for (const alloc of payment.allocations) {
        const row = rows[alloc.scheduleIndex - 1];
        if (!row) continue;
        row.principal = row.principal.plus(alloc.principalPeso);
        row.interest = row.interest.plus(alloc.interestPeso);
        row.fee = row.fee.plus(alloc.feePeso);
      }
    }
    return rows;
  }

  private refreshLoanStatus(loan: LoanAccountRecord): void {
    if (loan.status === 'pending_disbursement') return;
    const paid = this.paidByRow(loan);
    const fullyPaid = loan.schedule.every((row, i) => {
      const p = paid[i];
      return p.principal.plus(p.interest).plus(p.fee).greaterThanOrEqualTo(row.totalDue);
    });
    loan.status = fullyPaid ? 'paid' : 'active';
  }

  createIntent(user: AuthenticatedUser, dto: CreatePaymentIntentDto): PaymentRecord {
    const existing = this.store.payments.find((row) => row.idempotencyKey === dto.idempotencyKey);
    if (existing) return existing;
    const loan = this.store.loanAccounts.find((row) => row.id === dto.loanAccountId);
    if (!loan) throw new NotFoundException('Loan not found.');
    this.assertLoanAccess(user, loan);
    if (loan.status === 'pending_disbursement') throw new ConflictException('Loan is not yet disbursed.');
    if (loan.status === 'paid') throw new ConflictException('Loan is already fully paid.');
    const payment: PaymentRecord = {
      id: this.store.nextId('pay'),
      entityId: loan.entityId,
      loanAccountId: loan.id,
      personId: loan.personId,
      amountPeso: money(new Decimal(dto.amountPeso)),
      channel: dto.channel,
      providerRef: this.store.nextId('SBXPAY'),
      idempotencyKey: dto.idempotencyKey,
      status: 'pending',
      allocations: [],
      createdAt: new Date(),
    };
    this.store.payments.push(payment);
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: loan.entityId, action: 'payment.intent_created', recordType: 'payment', recordId: payment.id, metadata: { channel: dto.channel } });
    return payment;
  }

  handleWebhook(actor: AuthenticatedUser, dto: PaymentWebhookDto): PaymentRecord {
    const payment = this.store.payments.find((row) => row.providerRef === dto.providerRef);
    if (!payment) throw new NotFoundException('Payment not found for provider reference.');
    if (!actor.entityIds.includes(payment.entityId)) throw new ForbiddenException('User is not assigned to this entity.');

    // Idempotent replay: a successful payment never posts twice.
    if (payment.status === 'successful') return payment;
    if (payment.status === 'reversed') throw new ConflictException('Payment was reversed and cannot be re-processed.');
    if (new Decimal(dto.amountPeso).toDecimalPlaces(2).toFixed(2) !== payment.amountPeso) {
      throw new BadRequestException('Webhook amount does not match the payment intent amount.');
    }
    if (dto.providerStatus === 'failed') {
      payment.status = 'failed';
      this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: payment.entityId, action: 'payment.failed', recordType: 'payment', recordId: payment.id });
      return payment;
    }

    return this.applySuccessful(payment, actor.id, actor.displayName);
  }

  private applySuccessful(payment: PaymentRecord, actorUserId: string | undefined, actorLabel: string): PaymentRecord {
    const loan = this.store.loanAccounts.find((row) => row.id === payment.loanAccountId);
    if (!loan) throw new NotFoundException('Loan not found.');
    const paid = this.paidByRow(loan);
    let remaining = new Decimal(payment.amountPeso);
    const allocations: PaymentAllocationRecord[] = [];
    // Allocation order (SAMPLE v1 pending D-07): fees, then interest, then principal, row by row.
    loan.schedule.forEach((row, idx) => {
      if (remaining.lessThanOrEqualTo(0)) return;
      const p = paid[idx];
      const feeRemain = new Decimal(row.feeDue).minus(p.fee);
      const intRemain = new Decimal(row.interestDue).minus(p.interest);
      const prinRemain = new Decimal(row.principalDue).minus(p.principal);
      const feeAlloc = Decimal.min(remaining, Decimal.max(feeRemain, 0));
      remaining = remaining.minus(feeAlloc);
      const intAlloc = Decimal.min(remaining, Decimal.max(intRemain, 0));
      remaining = remaining.minus(intAlloc);
      const prinAlloc = Decimal.min(remaining, Decimal.max(prinRemain, 0));
      remaining = remaining.minus(prinAlloc);
      if (feeAlloc.plus(intAlloc).plus(prinAlloc).greaterThan(0)) {
        allocations.push({
          scheduleIndex: idx + 1,
          principalPeso: money(prinAlloc),
          interestPeso: money(intAlloc),
          feePeso: money(feeAlloc),
        });
      }
    });
    if (remaining.greaterThan(0)) {
      throw new BadRequestException('Payment amount exceeds the outstanding loan balance.');
    }

    payment.allocations = allocations;
    payment.status = 'successful';
    payment.completedAt = new Date();
    this.refreshLoanStatus(loan);
    this.audit.record({ actorUserId, actorLabel, entityId: payment.entityId, action: 'payment.succeeded', recordType: 'payment', recordId: payment.id, metadata: { allocations: allocations.length } });
    this.notifications.notify({
      entityId: payment.entityId,
      personId: payment.personId,
      type: 'payment_received',
      title: 'Payment received',
      body: `We received your payment of ${payment.amountPeso}. Thank you.`,
    });
    return payment;
  }

  /**
   * PayMongo checkout-session webhook (signature-verified, event-deduped).
   * The staff-simulated webhook remains the sandbox/manual path.
   */
  handleProviderWebhook(rawBody: string, signatureHeader?: string): { received: boolean; duplicate?: boolean; ignored?: string; paymentId?: string } {
    if (!this.env.paymongoWebhookSecret) {
      throw new ServiceUnavailableException('PayMongo webhook secret is not configured.');
    }
    let payload: {
      type?: string;
      data?: {
        id?: string;
        type?: string;
        attributes?: { livemode?: boolean };
        data?: { id?: string; attributes?: { livemode?: boolean; reference_number?: string } };
      };
    };
    try {
      payload = JSON.parse(rawBody) as typeof payload;
    } catch {
      throw new BadRequestException('Webhook payload is not valid JSON.');
    }
    const livemode = payload.data?.attributes?.livemode ?? payload.data?.data?.attributes?.livemode;
    const valid = verifyPayMongoSignature({
      rawBody,
      signatureHeader,
      webhookSecret: this.env.paymongoWebhookSecret,
      livemode: typeof livemode === 'boolean' ? livemode : undefined,
    });
    if (!valid) throw new UnauthorizedException('Invalid PayMongo webhook signature.');

    const eventId = payload.data?.id;
    if (eventId && this.store.processedWebhookEventIds.includes(eventId)) {
      return { received: true, duplicate: true };
    }
    const type = payload.data?.type ?? payload.type;
    if (type !== 'checkout_session.payment.paid') {
      if (eventId) this.store.processedWebhookEventIds.push(eventId);
      return { received: true, ignored: type ?? 'unknown' };
    }

    const session = payload.data?.data;
    const reference = session?.attributes?.reference_number;
    const payment = this.store.payments.find(
      (row) =>
        (session?.id !== undefined && row.checkoutProviderRef === session.id) ||
        (reference !== undefined && row.id === reference),
    );
    if (!payment) {
      // Valid signature, but no payment matches this event. Reject with 401 so
      // the provider keeps retrying until the payment record exists (an early
      // delivery must never be dropped). No allocation runs on this path, and
      // the event id is deliberately NOT deduped so retries are re-evaluated.
      this.audit.record({ actorLabel: 'PayMongo webhook', action: 'payment.webhook_unmatched', recordType: 'payment', metadata: { eventId, type } });
      throw new UnauthorizedException('Webhook event references an unknown payment.');
    }
    if (payment.status === 'successful') {
      if (eventId) this.store.processedWebhookEventIds.push(eventId);
      return { received: true, duplicate: true, paymentId: payment.id };
    }
    if (payment.status === 'reversed') {
      if (eventId) this.store.processedWebhookEventIds.push(eventId);
      return { received: true, duplicate: true, paymentId: payment.id };
    }

    this.applySuccessful(payment, undefined, 'PayMongo webhook');
    if (eventId) this.store.processedWebhookEventIds.push(eventId);
    return { received: true, paymentId: payment.id };
  }

  reverse(actor: AuthenticatedUser, id: string, reason?: string): PaymentRecord {
    const payment = this.store.payments.find((row) => row.id === id);
    if (!payment) throw new NotFoundException('Payment not found.');
    if (!actor.entityIds.includes(payment.entityId)) throw new ForbiddenException('User is not assigned to this entity.');
    if (payment.status !== 'successful') throw new ConflictException('Only a successful payment can be reversed.');
    payment.status = 'reversed';
    const loan = this.store.loanAccounts.find((row) => row.id === payment.loanAccountId);
    if (loan) this.refreshLoanStatus(loan);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: payment.entityId, action: 'payment.reversed', recordType: 'payment', recordId: payment.id, metadata: { reason } });
    return payment;
  }

  listPayments(user: AuthenticatedUser, loanAccountId?: string): PaymentRecord[] {
    const personId = this.ownPersonId(user);
    const staff = user.permissions.includes('payments:verify');
    return this.store.payments.filter((row) => {
      const inScope = staff ? user.entityIds.includes(row.entityId) : personId !== undefined && row.personId === personId;
      return inScope && (!loanAccountId || row.loanAccountId === loanAccountId);
    });
  }

  getPayment(user: AuthenticatedUser, id: string): PaymentRecord {
    const payment = this.store.payments.find((row) => row.id === id);
    if (!payment) throw new NotFoundException('Payment not found.');
    const personId = this.ownPersonId(user);
    const own = personId !== undefined && payment.personId === personId;
    const staff = user.permissions.includes('payments:verify') && user.entityIds.includes(payment.entityId);
    if (!own && !staff) throw new ForbiddenException('Not allowed to access this payment.');
    return payment;
  }
}
