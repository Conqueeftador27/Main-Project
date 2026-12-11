import { createHmac } from 'node:crypto';
import { admin, borrower, loanOfficer, makeLoanWorld, approveSalaryApplication } from '../testing/world';

describe('LoansService (M9 sandbox)', () => {
  it('books an approved application and confirms disbursement with maker-checker', async () => {
    const { applications, pricing, loans } = makeLoanWorld();
    const app = approveSalaryApplication(applications, pricing);

    const { loan, disbursement } = await loans.bookFromApplication(loanOfficer, {
      applicationId: app.id,
      method: 'gcash',
      destinationMasked: 'GCash ···0142',
    });
    expect(loan.status).toBe('pending_disbursement');
    expect(loan.schedule).toHaveLength(6);
    expect(disbursement.status).toBe('pending');

    await expect(loans.bookFromApplication(loanOfficer, { applicationId: app.id, method: 'gcash', destinationMasked: 'GCash ···0142' })).rejects.toThrow();
    expect(disbursement.providerRef).toContain('SBX-');
    expect(() => loans.confirmDisbursement(loanOfficer, disbursement.id)).toThrow();

    const confirmed = loans.confirmDisbursement(admin, disbursement.id);
    expect(confirmed.status).toBe('confirmed');
    expect(loans.getLoan(admin, loan.id).status).toBe('active');
    expect(borrower.id).toBe('user_borrower_sample');
  });

  it('confirms disbursement from a signature-verified PayMongo webhook, idempotently', async () => {
    const { applications, pricing, loans } = makeLoanWorld();
    const app = approveSalaryApplication(applications, pricing);
    const { loan, disbursement } = await loans.bookFromApplication(loanOfficer, {
      applicationId: app.id,
      method: 'gcash',
      destinationMasked: 'GCash ···0142',
    });

    const payload = {
      type: 'transfer.outward.successful',
      data: {
        id: 'evt_wh_1',
        attributes: { livemode: false, transfer_id: disbursement.providerRef, status: 'succeeded' },
      },
    };
    const rawBody = JSON.stringify(payload);
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', 'whsec_test').update(`${t}.${rawBody}`).digest('hex');
    const header = `t=${t},te=${sig},li=`;

    expect(() => loans.handleProviderWebhook(`${rawBody} `, header)).toThrow();
    const result = loans.handleProviderWebhook(rawBody, header);
    expect(result).toMatchObject({ received: true, disbursementId: disbursement.id });
    expect(loans.getLoan(admin, loan.id).status).toBe('active');

    const replay = loans.handleProviderWebhook(rawBody, header);
    expect(replay.duplicate).toBe(true);
  });
});
