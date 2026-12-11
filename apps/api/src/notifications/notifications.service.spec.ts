import { admin, borrower, loanOfficer, makeLoanWorld, approveSalaryApplication } from '../testing/world';

describe('NotificationsService (sandbox inbox)', () => {
  it('delivers application and disbursement notifications to the borrower only', async () => {
    const { applications, pricing, loans, notifications } = makeLoanWorld();
    const app = approveSalaryApplication(applications, pricing);

    const afterApprove = notifications.listForUser(borrower);
    expect(afterApprove.map((n) => n.type)).toContain('application_submitted');
    expect(afterApprove.map((n) => n.type)).toContain('application_approved');
    expect(notifications.listForUser(loanOfficer)).toEqual([]);

    const { disbursement } = await loans.bookFromApplication(loanOfficer, {
      applicationId: app.id,
      method: 'gcash',
      destinationMasked: 'GCash ···0142',
    });
    loans.confirmDisbursement(admin, disbursement.id);

    const afterDisburse = notifications.listForUser(borrower);
    expect(afterDisburse[0].type).toBe('loan_disbursed');

    const first = afterDisburse[0];
    const read = notifications.markRead(borrower, first.id);
    expect(read.readAt).toBeTruthy();
    expect(notifications.markAllRead(borrower).updated).toBeGreaterThanOrEqual(2);
    expect(notifications.listForUser(borrower).every((n) => n.readAt)).toBe(true);

    const outsider = { ...borrower, id: 'user_someone_else', entityIds: ['ent_sec_sample'] };
    expect(() => notifications.markRead(outsider, first.id)).toThrow();
  });
});
