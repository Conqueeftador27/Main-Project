import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { IdentityService } from '../identity/identity.service';
import { ComplaintsService } from './complaints.service';
import { CollectionsService } from './collections.service';
import { ReportsService } from './reports.service';
import { admin, borrower, loanOfficer } from '../testing/world';

const dpo: AuthenticatedUser = {
  id: 'user_dpo_sample',
  displayName: 'DPO (SAMPLE)',
  roles: ['dpo'],
  permissions: ['complaints:read', 'complaints:edit', 'reports:read'],
  entityIds: ['ent_sec_sample'],
};

function makeComplaintsWorld() {
  const env = getEnvironment({
    nodeEnv: 'test',
    jwtSecret: 'test-secret',
    otpPepper: 'test-pepper',
    seedAdminPassword: 'Admin123!',
    seedBorrowerPassword: 'Borrower123!',
  });
  const store = new StoreService(env);
  const audit = new AuditService(store);
  const identity = new IdentityService(store, audit, env);
  const complaints = new ComplaintsService(store, audit, identity);
  const collections = new CollectionsService(store, audit);
  const reports = new ReportsService(store, complaints);
  return { store, complaints, collections, reports };
}

describe('ComplaintsService (M15 sandbox)', () => {
  it('runs create → acknowledge → suspend charges → resolve with FCPAM timers', () => {
    const { store, complaints } = makeComplaintsWorld();
    store.complaints.length = 0; // isolate from the seeded SAMPLE complaints
    const created = complaints.create(borrower, {
      entityId: 'ent_sec_sample',
      category: 'Payment not reflected',
      message: 'Paid via GCash but balance did not update (SAMPLE)',
    });
    expect(created.status).toBe('received');
    expect(created.resolveDueAt.getTime() - created.receivedAt.getTime()).toBe(30 * 86_400_000);
    expect(created.ackDueAt.getTime()).toBeGreaterThan(created.receivedAt.getTime());

    const acked = complaints.acknowledge(dpo, created.id);
    expect(acked.status).toBe('acknowledged');
    const suspended = complaints.setSuspended(dpo, created.id, { suspended: true });
    expect(suspended.suspendedCharges).toBe(true);

    const resolved = complaints.resolve(dpo, created.id, { resolutionNote: 'Reconciled (SAMPLE)' });
    expect(resolved.status).toBe('resolved');

    const stats = complaints.stats(admin);
    expect(stats.totalReceived).toBe(1);
    expect(stats.byCategory[0]).toMatchObject({ category: 'Payment not reflected', received: 1, resolved: 1 });
  });
});

describe('CollectionsService + ReportsService (M15 sandbox)', () => {
  it('buckets an overdue loan, logs a template-bound activity, and reports aging', () => {
    const { store, collections, reports } = makeComplaintsWorld();
    store.loanAccounts.length = 0; // isolate from the seeded SAMPLE loan accounts
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    store.loanAccounts.push({
      id: 'loan_overdue_test',
      entityId: 'ent_sec_sample',
      applicationId: 'app_manual',
      personId: 'person_maria_sample',
      productId: 'prod_salary_sec',
      termsVersionId: 'ver_salary_v1',
      disclosureId: 'disc_manual',
      principalPeso: '20000.00',
      months: 6,
      status: 'active',
      schedule: [
        { index: 1, dueDate: yesterday, principalDue: '1000.00', interestDue: '0.00', feeDue: '0.00', totalDue: '1000.00' },
      ],
      createdAt: new Date(),
    });

    const kase = collections.createCase(loanOfficer, { loanAccountId: 'loan_overdue_test' });
    expect(kase.bucket).toBe('1-30');

    const activity = collections.logActivity(loanOfficer, kase.id, {
      channel: 'sms',
      templateCode: 'payment_reminder',
      outcome: 'Borrower confirmed payment date (SAMPLE)',
    });
    expect(activity.templateCode).toBe('payment_reminder');
    expect(collections.listActivities(loanOfficer, kase.id)).toHaveLength(1);

    const aging = reports.aging(admin);
    const bucket = aging.rows.find((r) => r.bucket === '1-30');
    expect(bucket?.amountPeso).toBe('1000.00');
  });
});
