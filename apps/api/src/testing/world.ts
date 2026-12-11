import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthService } from '../auth/auth.service';
import { EntitiesService } from '../entities/entities.service';
import { ApprovalLimitsService } from '../entities/approval-limits.service';
import { IdentityService } from '../identity/identity.service';
import { PricingService } from '../pricing/pricing.service';
import { ApplicationsService } from '../applications/applications.service';
import { LoansService } from '../loans/loans.service';
import { SandboxProvider } from '../providers/sandbox.provider';
import { NotificationsService } from '../notifications/notifications.service';

export function makeLoanWorld() {
  const env = getEnvironment({
    nodeEnv: 'test',
    jwtSecret: 'test-secret',
    otpPepper: 'test-pepper',
    seedAdminPassword: 'Admin123!',
    seedBorrowerPassword: 'Borrower123!',
    paymongoWebhookSecret: 'whsec_test',
  });
  const store = new StoreService(env);
  const audit = new AuditService(store);
  const identity = new IdentityService(store, audit, env);
  const pricing = new PricingService(store, audit, identity);
  const entities = new EntitiesService(store, audit);
  const approvalLimits = new ApprovalLimitsService(store, entities);
  const auth = new AuthService(store, audit, env);
  const notifications = new NotificationsService(store);
  const applications = new ApplicationsService(store, audit, identity, pricing, approvalLimits, auth, notifications);
  const loans = new LoansService(store, audit, new SandboxProvider(), env, notifications);
  return { store, audit, identity, pricing, entities, approvalLimits, auth, applications, loans, notifications, env };
}

export const borrower: AuthenticatedUser = {
  id: 'user_borrower_sample',
  displayName: 'Maria Dela Cruz (SAMPLE)',
  roles: ['borrower'],
  permissions: ['profile:read', 'pricing:read', 'applications:read', 'applications:write', 'loans:read', 'payments:read', 'items:read', 'complaints:read'],
  entityIds: ['ent_sec_sample'],
};

export const loanOfficer: AuthenticatedUser = {
  id: 'user_loan_officer_sample',
  displayName: 'Loan Officer (SAMPLE)',
  roles: ['loan_officer'],
  permissions: ['entities:read', 'applications:read', 'applications:approve', 'loans:read', 'loans:disburse', 'payments:read', 'payments:verify', 'collections:read', 'collections:write'],
  entityIds: ['ent_sec_sample'],
};

export const admin: AuthenticatedUser = {
  id: 'user_admin_sample',
  displayName: 'Admin',
  roles: ['super_admin'],
  permissions: ['loans:read', 'loans:disburse', 'payments:read', 'payments:verify', 'items:read', 'items:write', 'complaints:read', 'complaints:edit', 'collections:read', 'collections:write', 'reports:read', 'applications:approve'],
  entityIds: ['ent_sec_sample', 'ent_coop_sample'],
};

export function approveSalaryApplication(applications: ApplicationsService, pricing: PricingService) {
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
  pricing.acknowledgeDisclosure(borrower, submitted.disclosureId!);
  applications.markOfferReady(loanOfficer, app.id);
  return applications.approve(loanOfficer, app.id, {});
}
