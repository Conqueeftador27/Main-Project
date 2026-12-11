import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthService } from '../auth/auth.service';
import { EntitiesService } from '../entities/entities.service';
import { ApprovalLimitsService } from '../entities/approval-limits.service';
import { IdentityService } from '../identity/identity.service';
import { PricingService } from '../pricing/pricing.service';
import { ApplicationsService } from './applications.service';
import { NotificationsService } from '../notifications/notifications.service';

function makeServices() {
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
  const pricing = new PricingService(store, audit, identity);
  const entities = new EntitiesService(store, audit);
  const approvalLimits = new ApprovalLimitsService(store, entities);
  const auth = new AuthService(store, audit, env);
  const applications = new ApplicationsService(store, audit, identity, pricing, approvalLimits, auth, new NotificationsService(store));
  return { applications, pricing, store };
}

const borrower: AuthenticatedUser = {
  id: 'user_borrower_sample',
  displayName: 'Maria Dela Cruz (SAMPLE)',
  roles: ['borrower'],
  permissions: ['profile:read', 'pricing:read', 'applications:read', 'applications:write'],
  entityIds: ['ent_sec_sample'],
};

const loanOfficer: AuthenticatedUser = {
  id: 'user_loan_officer_sample',
  displayName: 'Loan Officer (SAMPLE)',
  roles: ['loan_officer'],
  permissions: ['entities:read', 'applications:read', 'applications:approve'],
  entityIds: ['ent_sec_sample'],
};

function draftApprovedReady(applications: ApplicationsService, pricing: PricingService) {
  const app = applications.createDraft(borrower, {
    entityId: 'ent_sec_sample',
    productId: 'prod_salary_sec',
    amountPeso: 20000,
    months: 6,
    purpose: 'Emergency expenses (SAMPLE)',
  });
  applications.assessAffordability(borrower, app.id, {
    monthlyIncomePeso: 28000,
    existingDebtsPeso: 4000,
    livingExpensesPeso: 12000,
  });
  const submitted = applications.submit(borrower, app.id);
  return { app: submitted, disclosureId: submitted.disclosureId! };
}

describe('ApplicationsService (M8 sandbox)', () => {
  it('runs draft → affordability → submit → offer → approve with maker-checker', () => {
    const { applications, pricing, store } = makeServices();
    const draft = applications.createDraft(borrower, {
      entityId: 'ent_sec_sample',
      productId: 'prod_salary_sec',
      amountPeso: 20000,
      months: 6,
    });
    expect(draft.status).toBe('draft');
    expect(() => applications.submit(borrower, draft.id)).toThrow();

    const assessment = applications.assessAffordability(borrower, draft.id, {
      monthlyIncomePeso: 28000,
      existingDebtsPeso: 4000,
      livingExpensesPeso: 12000,
    });
    expect(assessment.result).toBe('pass');

    const submitted = applications.submit(borrower, draft.id);
    expect(submitted.status).toBe('submitted');
    expect(submitted.disclosureId).toBeTruthy();

    // Approval before disclosure acknowledgement must fail.
    expect(() => applications.approve(loanOfficer, draft.id, {})).toThrow();

    pricing.acknowledgeDisclosure(borrower, submitted.disclosureId!);
    applications.markOfferReady(loanOfficer, draft.id);

    // Maker cannot approve own application.
    expect(() => applications.approve(borrower, draft.id, {})).toThrow();

    const approved = applications.approve(loanOfficer, draft.id, {});
    expect(approved.status).toBe('approved');
    expect(store.approvalRecords.filter((r) => r.applicationId === draft.id)).toHaveLength(1);
    expect(store.applicationStatusHistory.filter((h) => h.applicationId === draft.id).length).toBeGreaterThanOrEqual(4);
  });

  it('requires co-approval above the threshold', () => {
    const { applications, pricing, store } = makeServices();
    const app = applications.createDraft(borrower, {
      entityId: 'ent_sec_sample',
      productId: 'prod_biz_sec',
      amountPeso: 60000,
      months: 12,
    });
    applications.assessAffordability(borrower, app.id, {
      monthlyIncomePeso: 80000,
      existingDebtsPeso: 5000,
      livingExpensesPeso: 15000,
    });
    const submitted = applications.submit(borrower, app.id);
    pricing.acknowledgeDisclosure(borrower, submitted.disclosureId!);

    expect(() => applications.approve(loanOfficer, app.id, {})).toThrow();
    const approved = applications.approve(loanOfficer, app.id, { coApproverUserId: 'user_admin_sample' });
    expect(approved.status).toBe('approved');
    expect(store.approvalRecords.filter((r) => r.applicationId === app.id)).toHaveLength(2);
  });

  it('declines on affordability failure and supports appeal', () => {
    const { applications } = makeServices();
    const app = applications.createDraft(borrower, {
      entityId: 'ent_sec_sample',
      productId: 'prod_salary_sec',
      amountPeso: 50000,
      months: 6,
    });
    const assessment = applications.assessAffordability(borrower, app.id, {
      monthlyIncomePeso: 10000,
      existingDebtsPeso: 5000,
      livingExpensesPeso: 8000,
    });
    expect(assessment.result).toBe('fail');
    expect(assessment.reasonCodes).toContain('insufficient_capacity');

    const submitted = applications.submit(borrower, app.id);
    expect(submitted.status).toBe('rejected');
    expect(submitted.rejectionReason).toContain('Insufficient capacity');

    const appealed = applications.appeal(borrower, app.id, { message: 'Income changed (SAMPLE)' });
    expect(appealed.status).toBe('appeal_review');
  });
});
