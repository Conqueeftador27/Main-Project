import { Inject, Injectable } from '@nestjs/common';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import { hashPassword } from '../common/security';
import type { AccessLevel, AccessScope } from '../access/access-catalog';
import { ACCESS_MODULES, permissionCodesForLevel } from '../access/access-catalog';

export type EntityType = 'lending_company' | 'financing_company' | 'cooperative';
export type EntityStatus = 'sandbox' | 'active' | 'suspended' | 'deferred';

export interface OrganizationRecord {
  id: string;
  legalName: string;
  type: EntityType;
  status: EntityStatus;
  timezone: string;
  complaintsEmail?: string;
  supportPhone?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface LicenseRecord {
  id: string;
  entityId: string;
  regulator: 'SEC' | 'CDA';
  registrationNumber: string;
  certificateNumber: string;
  capitalTierPeso?: string;
  status: 'sandbox_only' | 'not_registered' | 'active' | 'suspended' | 'revoked';
  effectiveAt?: Date;
  expiresAt?: Date;
}

export interface OlpRegistrationRecord {
  id: string;
  entityId: string;
  brandName: string;
  appId?: string;
  domains: string[];
  storeLinks: string[];
  disclosureDate: Date;
  lockInEndsAt: Date;
  status: 'sandbox_only' | 'registered' | 'delisted' | 'retired';
}

export type UserStatus = 'active' | 'suspended' | 'deactivated';
export type UserKind = 'employee' | 'borrower';

export interface UserRecord {
  id: string;
  username?: string;
  email?: string;
  mobile?: string;
  displayName: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  employeeNo?: string;
  kind?: UserKind;
  passwordHash?: string;
  passwordHashHistory?: string[];
  mustChangePassword?: boolean;
  passwordChangedAt?: Date;
  totpSecret?: string;
  totpEnabledAt?: Date;
  failedLoginAttempts?: number;
  loginLockedUntil?: Date;
  lockedAt?: Date;
  lockedByUserId?: string;
  lockReason?: string;
  status: UserStatus;
  lastLoginAt?: Date;
  createdByUserId?: string;
  deactivatedAt?: Date;
  deactivatedByUserId?: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface ApprovalLimitRecord {
  id: string;
  entityId: string;
  roleCode: string;
  /** Stored as decimal string (pesos) — production compares via decimal arithmetic. */
  maxAmountPeso: string;
  coApprovalThresholdPeso?: string;
}

export interface RoleRecord {
  id: string;
  code: string;
  name: string;
  description?: string;
  isSystem?: boolean;
  rank?: number;
  status?: 'active' | 'inactive';
  createdAt?: Date;
}
export interface PermissionRecord { id: string; code: string; description: string; }
export interface RolePermissionRecord { roleId: string; permissionId: string; }

export interface RoleModuleAccessRecord {
  roleId: string;
  moduleKey: string;
  level: AccessLevel;
  scope: AccessScope;
  updatedAt?: Date;
}
export interface UserEntityRoleRecord {
  id?: string;
  userId: string;
  entityId: string;
  roleId: string;
  branchId?: string;
  employeeNo?: string;
  department?: string;
  jobTitle?: string;
  status?: 'active' | 'inactive';
  validFrom?: Date;
  validTo?: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  familyId?: string;
  refreshTokenHash: string;
  expiresAt: Date;
  absoluteExpiresAt?: Date;
  lastSeenAt: Date;
  revokedAt?: Date;
  revokedReason?: string;
  rotatedFromId?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export type LoginMethod = 'password' | 'otp' | 'mfa' | 'refresh';

export interface LoginHistoryRecord {
  id: string;
  userId?: string;
  usernameAttempted: string;
  method: LoginMethod;
  success: boolean;
  failureReason?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  requestedByUserId?: string;
  createdAt: Date;
}

export interface OtpChallengeRecord {
  id: string;
  mobile: string;
  codeHash: string;
  purpose: string;
  attempts: number;
  expiresAt: Date;
  consumedAt?: Date;
  createdAt: Date;
}

export interface PersonRecord {
  id: string;
  userId?: string;
  legalName: string;
  dateOfBirth?: string;
  mobile?: string;
  email?: string;
  createdAt: Date;
}

export type AccountType = 'borrower' | 'lender';

export interface AccountRecord {
  id: string;
  entityId: string;
  personId: string;
  type: AccountType;
  status: 'pending_verification' | 'active' | 'suspended';
  createdAt: Date;
}

export type KycDocumentType = 'gov_id' | 'selfie' | 'proof_of_income' | 'proof_of_address' | 'business_permit' | 'other';
export type KycDocumentStatus = 'pending' | 'verified' | 'rejected';

export interface KycDocumentRecord {
  id: string;
  entityId: string;
  personId: string;
  accountId?: string;
  docType: KycDocumentType;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  contentHash: string;
  contentBase64?: string;
  storageKey: string;
  status: KycDocumentStatus;
  rejectionReason?: string;
  remarks?: string;
  expiresAt?: Date;
  reviewedByUserId?: string;
  reviewedAt?: Date;
  createdAt: Date;
}

export type ConsentPurpose = 'service' | 'bureau' | 'marketing' | 'device_permissions';

export interface ConsentRecord {
  id: string;
  entityId: string;
  personId: string;
  purpose: ConsentPurpose;
  granted: boolean;
  noticeVersion: string;
  source: string;
  createdAt: Date;
}

export interface PrivacyNoticeRecord {
  entityId: string;
  version: string;
  title: string;
  body: string;
  effectiveAt: Date;
}

export type PrivacyRequestType = 'access' | 'rectification' | 'erasure' | 'portability' | 'objection';
export type PrivacyRequestStatus = 'received' | 'acknowledged' | 'in_progress' | 'completed' | 'refused';

export interface PrivacyRequestRecord {
  id: string;
  entityId: string;
  personId: string;
  requesterUserId: string;
  type: PrivacyRequestType;
  status: PrivacyRequestStatus;
  message?: string;
  outcomeNote?: string;
  receivedAt: Date;
  dueAt: Date;
  acknowledgedAt?: Date;
  completedAt?: Date;
}

export interface BreachStepRecord {
  key: string;
  label: string;
  completedAt?: Date;
}

export interface BreachIncidentRecord {
  id: string;
  entityId: string;
  title: string;
  summary: string;
  subjectsAffected: number;
  detectedAt: Date;
  steps: BreachStepRecord[];
  createdByUserId: string;
  createdAt: Date;
}

export type InterestMethod = 'outstanding_balance' | 'flat';

export interface ProductRecord {
  id: string;
  entityId: string;
  code: string;
  name: string;
  kind: 'cash' | 'item';
  status: 'active' | 'archived';
  createdAt: Date;
}

export interface ProductTermsVersionRecord {
  id: string;
  productId: string;
  entityId: string;
  versionLabel: string;
  minAmountPeso: string;
  maxAmountPeso: string;
  allowedTermsMonths: number[];
  interestMethod: InterestMethod;
  nominalMonthlyRatePercent: string;
  feePercent: string;
  latePenaltyMonthlyPercent: string;
  status: 'draft' | 'active' | 'superseded';
  effectiveFrom: Date;
  createdAt: Date;
}

export interface ScheduleRowRecord {
  index: number;
  dueDate: string;
  principalDue: string;
  interestDue: string;
  feeDue: string;
  totalDue: string;
}

export interface DisclosureRecord {
  id: string;
  entityId: string;
  personId: string;
  productId: string;
  termsVersionId: string;
  amountPeso: string;
  months: number;
  financeChargePeso: string;
  totalPayablePeso: string;
  nirMonthlyPercent: string;
  eirMonthlyPercent: string;
  feePercent?: string;
  latePenaltyMonthlyPercent?: string;
  monthlyPaymentPeso: string;
  schedule: ScheduleRowRecord[];
  coverage: { covered: boolean; reason: string };
  caps: { allowed: boolean; violations: string[]; adjustments?: string[] };
  contentHash: string;
  acknowledgedAt?: Date;
  createdAt: Date;
}

export type LoanApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'offer_ready'
  | 'approved'
  | 'rejected'
  | 'appeal_review';

export interface LoanApplicationRecord {
  id: string;
  entityId: string;
  personId: string;
  createdByUserId: string;
  productId: string;
  termsVersionId: string;
  amountPeso: string;
  months: number;
  purpose?: string;
  status: LoanApplicationStatus;
  quoteSnapshot: {
    monthlyPaymentPeso: string;
    totalPayablePeso: string;
    financeChargePeso: string;
    eirMonthlyPercent: string;
  };
  disclosureId?: string;
  affordabilityAssessmentId?: string;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApplicationStatusHistoryRecord {
  id: string;
  applicationId: string;
  entityId: string;
  fromStatus: LoanApplicationStatus | null;
  toStatus: LoanApplicationStatus;
  actorUserId: string;
  actorLabel: string;
  reason?: string;
  createdAt: Date;
}

export interface AffordabilityAssessmentRecord {
  id: string;
  applicationId: string;
  entityId: string;
  monthlyIncomePeso: string;
  existingDebtsPeso: string;
  livingExpensesPeso: string;
  disposableCapacityPeso: string;
  monthlyPaymentPeso: string;
  result: 'pass' | 'fail';
  reasonCodes: string[];
  ruleSetVersion: string;
  createdAt: Date;
}

export interface ApprovalDecisionRecord {
  id: string;
  applicationId: string;
  entityId: string;
  stepOrder: number;
  approverUserId: string;
  approverLabel: string;
  decision: 'approved' | 'rejected';
  reason?: string;
  amountPeso: string;
  limitCheck: { allowed: boolean; requiresCoApproval: boolean; limitPeso: number | null };
  createdAt: Date;
}

export type LoanAccountStatus = 'pending_disbursement' | 'active' | 'paid';

export interface LoanAccountRecord {
  id: string;
  entityId: string;
  applicationId: string;
  personId: string;
  productId: string;
  termsVersionId: string;
  disclosureId: string;
  principalPeso: string;
  months: number;
  status: LoanAccountStatus;
  schedule: ScheduleRowRecord[];
  disbursedAt?: Date;
  createdAt: Date;
}

export type DisbursementKind = 'loan' | 'merchant_payout' | 'lender_withdrawal';
export type DisbursementStatus = 'pending' | 'confirmed' | 'failed';

export interface DisbursementRecord {
  id: string;
  entityId: string;
  kind: DisbursementKind;
  loanAccountId?: string;
  itemFinancingId?: string;
  amountPeso: string;
  method: 'gcash' | 'maya' | 'bank';
  destinationMasked: string;
  providerRef: string;
  status: DisbursementStatus;
  initiatedByUserId: string;
  confirmedByUserId?: string;
  createdAt: Date;
  confirmedAt?: Date;
}

export interface PaymentAllocationRecord {
  scheduleIndex: number;
  principalPeso: string;
  interestPeso: string;
  feePeso: string;
}

export type PaymentStatus = 'pending' | 'successful' | 'failed' | 'reversed';

export interface PaymentRecord {
  id: string;
  entityId: string;
  loanAccountId: string;
  personId: string;
  amountPeso: string;
  channel: 'gcash' | 'maya' | 'bank';
  providerRef: string;
  idempotencyKey: string;
  status: PaymentStatus;
  allocations: PaymentAllocationRecord[];
  checkoutUrl?: string;
  checkoutProviderRef?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface MerchantRecord {
  id: string;
  entityId: string;
  name: string;
  permitRef?: string;
  payoutAccountMasked?: string;
  status: 'active' | 'suspended';
  createdAt: Date;
}

export interface CatalogItemRecord {
  id: string;
  entityId: string;
  merchantId?: string;
  name: string;
  category: 'Gadgets' | 'Appliances';
  cashPricePeso: string;
  stock: number;
  status: 'active' | 'archived';
  createdAt: Date;
}

export type ItemFinancingStatus = 'pending_delivery' | 'delivered' | 'owned';

export interface ItemFinancingRecord {
  id: string;
  entityId: string;
  personId: string;
  catalogItemId: string;
  applicationId?: string;
  loanAccountId?: string;
  disclosureId?: string;
  cashPricePeso: string;
  amountFinancedPeso: string;
  months: number;
  status: ItemFinancingStatus;
  deliveredAt?: Date;
  ownershipTransferredAt?: Date;
  createdAt: Date;
}

export type ComplaintStatus = 'received' | 'acknowledged' | 'in_investigation' | 'resolved' | 'escalated';

export interface ComplaintRecord {
  id: string;
  entityId: string;
  personId?: string;
  category: string;
  message: string;
  status: ComplaintStatus;
  suspendedCharges: boolean;
  receivedAt: Date;
  ackDueAt: Date;
  resolveDueAt: Date;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  resolutionNote?: string;
}

export interface CollectionCaseRecord {
  id: string;
  entityId: string;
  loanAccountId: string;
  bucket: string;
  assignedToUserId?: string;
  status: 'open' | 'closed';
  createdAt: Date;
}

export interface CollectionActivityRecord {
  id: string;
  caseId: string;
  entityId: string;
  channel: 'sms' | 'email' | 'push' | 'call';
  templateCode: string;
  outcome: string;
  actorUserId: string;
  createdAt: Date;
}

export interface NotificationRecord {
  id: string;
  entityId: string;
  personId: string;
  type: string;
  title: string;
  body: string;
  readAt?: Date;
  createdAt: Date;
}

export interface AuditLogRecord {
  id: string;
  entityId?: string;
  actorUserId?: string;
  actorLabel: string;
  action: string;
  recordType: string;
  recordId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  createdAt: Date;
}

export type ApprovalPolicyStage = 'manager' | 'final';

export interface ApprovalPolicyRecord {
  id: string;
  entityId: string;
  kind: WorkflowKind;
  stage: ApprovalPolicyStage;
  roleCode: string;
  minAmountPeso: string;
  maxAmountPeso: string;
  active: boolean;
  note?: string;
  updatedAt: Date;
}

export type WorkflowKind = 'cash' | 'item';

export type WorkflowStatus =
  | 'draft'
  | 'submitted'
  | 'pending_investigation'
  | 'pending_evaluation'
  | 'recommended'
  | 'pending_manager'
  | 'pending_final'
  | 'approved'
  | 'pending_release'
  | 'pending_disbursement'
  | 'released'
  | 'active'
  | 'paid'
  | 'overdue'
  | 'rejected'
  | 'returned';

export interface WorkflowItemRecord {
  catalogItemId?: string;
  name: string;
  cashPricePeso: string;
  downPaymentPeso: string;
  amountFinancedPeso: string;
}

export interface WorkflowPaymentRecord {
  id: string;
  applicationId: string;
  kind: 'down_payment' | 'installment' | 'cash_loan';
  amountPeso: string;
  reference: string;
  receiptNo?: string;
  method: 'cash' | 'gcash' | 'maya' | 'bank';
  status?: 'posted' | 'reversed';
  reversedAt?: Date;
  reversedByLabel?: string;
  reversalReason?: string;
  recordedByUserId: string;
  recordedByLabel: string;
  paidAt: Date;
}

/** Collections follow-up logged against a workflow account. */
export interface WorkflowCollectionActivityRecord {
  id: string;
  applicationId: string;
  entityId: string;
  channel: 'sms' | 'email' | 'push' | 'call' | 'visit';
  outcome: string;
  promiseDate?: Date;
  promiseAmountPeso?: string;
  escalated?: boolean;
  actorUserId: string;
  actorLabel: string;
  createdAt: Date;
}

export type CollectionStatus =
  | 'current'
  | 'due_soon'
  | 'due_today'
  | 'overdue'
  | 'promise_to_pay'
  | 'partially_paid'
  | 'fully_paid'
  | 'for_follow_up'
  | 'escalated';

export interface WorkflowDecisionRecord {
  decision: 'verified' | 'flagged' | 'recommend' | 'decline';
  comments: string;
  riskScore?: string;
  monthlyCapacityPeso?: string;
  byUserId: string;
  byLabel: string;
  at: Date;
}

export interface WorkflowActionRecord {
  id: string;
  applicationId: string;
  entityId: string;
  stage: string;
  action:
    | 'created'
    | 'submitted'
    | 'investigation_verified'
    | 'investigation_flagged'
    | 'recommended'
    | 'declined'
    | 'endorsed'
    | 'manager_approved'
    | 'final_approved'
    | 'rejected'
    | 'returned'
    | 'resubmitted'
    | 'down_payment_confirmed'
    | 'released'
    | 'disbursed'
    | 'payment_recorded'
    | 'payment_reversed'
    | 'collection_logged'
    | 'collection_escalated'
    | 'collector_assigned';
  actorUserId: string;
  actorLabel: string;
  actorRole?: string;
  comments?: string;
  level?: string;
  amountPeso?: string;
  authorityLimitPeso?: string;
  ipAddress?: string;
  createdAt: Date;
}

export interface WorkflowApplicationRecord {
  id: string;
  reference: string;
  entityId: string;
  branchId: string;
  kind: WorkflowKind;
  borrowerPersonId: string;
  borrowerName: string;
  borrowerMobile?: string;
  borrowerEmail?: string;
  productId?: string;
  productName: string;
  purpose?: string;
  items: WorkflowItemRecord[];
  amountPeso: string;
  months: number;
  status: WorkflowStatus;
  createdByUserId: string;
  assignedInvestigatorId?: string;
  assignedAnalystId?: string;
  investigation?: WorkflowDecisionRecord;
  evaluation?: WorkflowDecisionRecord;
  managerDecision?: WorkflowDecisionRecord;
  finalDecision?: WorkflowDecisionRecord;
  rejectionReason?: string;
  returnReason?: string;
  revision: number;
  downPaymentConfirmedAt?: Date;
  downPaymentReference?: string;
  releasedAt?: Date;
  disbursedAt?: Date;
  disbursementMethod?: 'cash' | 'gcash' | 'maya' | 'bank';
  disbursementDestination?: string;
  firstDueDate?: Date;
  payments: WorkflowPaymentRecord[];
  assignedCollectorId?: string;
  collectionStatus?: CollectionStatus;
  promiseToPayDate?: Date;
  promiseAmountPeso?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkflowConfigRecord {
  cashProduct: {
    name: string;
    minAmountPeso: string;
    maxAmountPeso: string;
    monthlyRatePercent: string;
    termsMonths: number[];
    processingFeePeso: string;
    paymentFrequency: string;
    collateral: string;
    status: string;
  };
  itemFinancing: {
    category: string;
    downPaymentPercent: string;
    termsMonths: number[];
    monthlyRatePercent: string;
    paymentFrequency: string;
    maxFinancedPeso: string;
    status: string;
  };
}

export function defaultWorkflowConfig(): WorkflowConfigRecord {
  return {
    cashProduct: {
      name: 'Personal Cash Loan',
      minAmountPeso: '5000.00',
      maxAmountPeso: '100000.00',
      monthlyRatePercent: '2.00',
      termsMonths: [3, 6, 9, 12],
      processingFeePeso: '500.00',
      paymentFrequency: 'Monthly',
      collateral: 'None for this demo',
      status: 'Active',
    },
    itemFinancing: {
      category: 'Appliance & Gadget Financing',
      downPaymentPercent: '20.00',
      termsMonths: [3, 6, 9, 12],
      monthlyRatePercent: '2.00',
      paymentFrequency: 'Monthly',
      maxFinancedPeso: '150000.00',
      status: 'Active',
    },
  };
}

/** SAMPLE configuration edited from the Settings screen (demo only). */
export interface DemoSettingsRecord {
  organization: {
    legalName: string;
    tradeName: string;
    entityType: string;
    secRegistration: string;
    branchName: string;
    branchAddress: string;
    contactEmail: string;
    contactPhone: string;
    logoLabel: string;
  };
  lending: {
    activeProduct: string;
    interestRatePercent: string;
    processingFeePeso: string;
    allowedTerms: string;
    paymentFrequency: string;
    latePenaltyPercent: string;
    graceDays: string;
  };
  workflow: {
    managerLimitPeso: string;
    finalLimitPeso: string;
    requiredDocuments: string;
    applicationStatuses: string;
    approvalRouting: string;
  };
  payments: {
    methods: string;
    receiptPrefix: string;
    postingRule: string;
    duplicateRule: string;
  };
  notifications: {
    applicationUpdates: boolean;
    approvalUpdates: boolean;
    paymentReminders: boolean;
    overdueReminders: boolean;
  };
}

export function defaultDemoSettings(): DemoSettingsRecord {
  return {
    organization: {
      legalName: 'Marketplace Lending Corp. (SAMPLE)',
      tradeName: 'Marketplace Lending Portal',
      entityType: 'Lending company',
      secRegistration: 'SAMPLE-SEC-0000',
      branchName: 'Manila Head Office (SAMPLE)',
      branchAddress: 'SAMPLE address, Manila, Philippines',
      contactEmail: 'support@placeholder.example',
      contactPhone: '+63 SAMPLE',
      logoLabel: 'M',
    },
    lending: {
      activeProduct: 'Personal Cash Loan + Appliance & Gadget Financing',
      interestRatePercent: '2.00',
      processingFeePeso: '500.00',
      allowedTerms: '3, 6, 9, 12 months',
      paymentFrequency: 'Monthly',
      latePenaltyPercent: '5.00',
      graceDays: '3',
    },
    workflow: {
      managerLimitPeso: '50000.00',
      finalLimitPeso: '100000.00',
      requiredDocuments: 'Government ID, proof of income, proof of billing, selfie',
      applicationStatuses: 'Draft, Submitted, Pending KYC, Pending Investigation, Pending Evaluation, Recommended, Pending Manager Approval, Pending Final Approval, Approved, Rejected, Returned for Correction, Pending Disbursement, Pending Product Release',
      approvalRouting: 'Loan Officer → Investigator → Analyst → Branch Manager → Senior Approver (above branch limit) → Cashier',
    },
    payments: {
      methods: 'Cash, Bank Transfer, E-Wallet (GCash/Maya), Over-the-Counter',
      receiptPrefix: 'OR-DEMO',
      postingRule: 'Post only verified payments; update balance and schedule on posting',
      duplicateRule: 'A payment reference can be posted only once per loan account',
    },
    notifications: {
      applicationUpdates: true,
      approvalUpdates: true,
      paymentReminders: true,
      overdueReminders: true,
    },
  };
}


function daysFromNow(days: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

@Injectable()
export class StoreService {
  organizations: OrganizationRecord[] = [];
  licenses: LicenseRecord[] = [];
  olpRegistrations: OlpRegistrationRecord[] = [];
  users: UserRecord[] = [];
  roles: RoleRecord[] = [];
  permissions: PermissionRecord[] = [];
  rolePermissions: RolePermissionRecord[] = [];
  userEntityRoles: UserEntityRoleRecord[] = [];
  approvalLimits: ApprovalLimitRecord[] = [];
  sessions: SessionRecord[] = [];
  loginHistory: LoginHistoryRecord[] = [];
  passwordResetTokens: PasswordResetTokenRecord[] = [];
  otpChallenges: OtpChallengeRecord[] = [];
  auditLogs: AuditLogRecord[] = [];
  persons: PersonRecord[] = [];
  accounts: AccountRecord[] = [];
  kycDocuments: KycDocumentRecord[] = [];
  consents: ConsentRecord[] = [];
  privacyNotices: PrivacyNoticeRecord[] = [];
  privacyRequests: PrivacyRequestRecord[] = [];
  breachIncidents: BreachIncidentRecord[] = [];
  products: ProductRecord[] = [];
  productTermsVersions: ProductTermsVersionRecord[] = [];
  disclosures: DisclosureRecord[] = [];
  loanApplications: LoanApplicationRecord[] = [];
  applicationStatusHistory: ApplicationStatusHistoryRecord[] = [];
  affordabilityAssessments: AffordabilityAssessmentRecord[] = [];
  approvalRecords: ApprovalDecisionRecord[] = [];
  loanAccounts: LoanAccountRecord[] = [];
  disbursements: DisbursementRecord[] = [];
  payments: PaymentRecord[] = [];
  merchants: MerchantRecord[] = [];
  catalogItems: CatalogItemRecord[] = [];
  itemFinancings: ItemFinancingRecord[] = [];
  complaints: ComplaintRecord[] = [];
  collectionCases: CollectionCaseRecord[] = [];
  collectionActivities: CollectionActivityRecord[] = [];
  notifications: NotificationRecord[] = [];
  processedWebhookEventIds: string[] = [];
  roleModuleAccess: RoleModuleAccessRecord[] = [];
  approvalPolicies: ApprovalPolicyRecord[] = [];
  workflowApplications: WorkflowApplicationRecord[] = [];
  workflowActions: WorkflowActionRecord[] = [];
  workflowCollectionActivities: WorkflowCollectionActivityRecord[] = [];
  workflowConfig: WorkflowConfigRecord = defaultWorkflowConfig();
  demoSettings: DemoSettingsRecord = defaultDemoSettings();

  constructor(@Inject(ENVIRONMENT) env: EnvironmentConfig) {
    this.seed(env);
  }

  /** Restore the SAMPLE demo dataset. Keeps existing sessions so the current demo login stays valid. */
  resetDemoData(env: EnvironmentConfig): { resetAt: Date; applicationCount: number; userCount: number } {
    const keepSessions = [...this.sessions];
    const keepLoginHistory = [...this.loginHistory];
    const arrays: unknown[][] = [
      this.organizations, this.licenses, this.olpRegistrations, this.users, this.roles, this.permissions,
      this.rolePermissions, this.userEntityRoles, this.approvalLimits, this.passwordResetTokens,
      this.otpChallenges, this.persons, this.accounts, this.kycDocuments, this.consents,
      this.privacyNotices, this.privacyRequests, this.breachIncidents, this.processedWebhookEventIds,
      this.products, this.productTermsVersions, this.disclosures, this.loanApplications,
      this.applicationStatusHistory, this.affordabilityAssessments, this.approvalRecords,
      this.loanAccounts, this.disbursements, this.payments, this.merchants, this.catalogItems,
      this.itemFinancings, this.complaints, this.collectionCases, this.collectionActivities,
      this.notifications, this.roleModuleAccess, this.approvalPolicies, this.workflowApplications,
      this.workflowActions, this.workflowCollectionActivities,
    ];
    for (const array of arrays) array.length = 0;
    this.workflowConfig = defaultWorkflowConfig();
    this.demoSettings = defaultDemoSettings();
    this.sessions.length = 0;
    this.loginHistory.length = 0;
    this.seed(env);
    this.sessions.push(...keepSessions);
    this.loginHistory.push(...keepLoginHistory);
    return {
      resetAt: new Date(),
      applicationCount: this.workflowApplications.length,
      userCount: this.users.length,
    };
  }

  private seed(env: EnvironmentConfig): void {
    const now = new Date();
    const secId = 'ent_sec_sample';
    const coopId = 'ent_coop_sample';

    this.organizations.push(
      {
        id: secId,
        legalName: 'Marketplace Lending Corp. (SAMPLE — not licensed)',
        type: 'lending_company',
        status: 'sandbox',
        timezone: 'Asia/Manila',
        complaintsEmail: 'complaints@placeholder.example',
        supportPhone: '+63 SAMPLE',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: coopId,
        legalName: 'Sample Multipurpose Cooperative (SAMPLE — deferred phase)',
        type: 'cooperative',
        status: 'deferred',
        timezone: 'Asia/Manila',
        complaintsEmail: 'complaints@placeholder.example',
        createdAt: now,
        updatedAt: now,
      },
    );

    this.licenses.push(
      {
        id: 'lic_sec_sample',
        entityId: secId,
        regulator: 'SEC',
        registrationNumber: 'SAMPLE-0000000',
        certificateNumber: 'SAMPLE-CA-0000',
        capitalTierPeso: '5000000',
        status: 'sandbox_only',
        effectiveAt: now,
      },
      {
        id: 'lic_coop_sample',
        entityId: coopId,
        regulator: 'CDA',
        registrationNumber: 'SAMPLE-CDA-0000',
        certificateNumber: 'SAMPLE-CDA-CERT-0000',
        status: 'not_registered',
      },
    );

    this.olpRegistrations.push({
      id: 'olp_sec_sample',
      entityId: secId,
      brandName: 'Marketplace Lending (SAMPLE)',
      domains: ['placeholder.example'],
      storeLinks: [],
      disclosureDate: now,
      lockInEndsAt: addMonths(now, 60),
      status: 'sandbox_only',
    });

    const permissionCodes = [
      ['entities:read', 'View entity records in scope'],
      ['entities:write', 'Create/update entity records'],
      ['licenses:read', 'View license records'],
      ['licenses:write', 'Create/update license records'],
      ['olps:read', 'View OLP registrations'],
      ['olps:write', 'Create OLP registrations'],
      ['audit:read', 'Read audit logs'],
      ['profile:read', 'Read own profile'],
      ['kyc:review', 'Review KYC documents'],
      ['privacy:requests:read', 'Read data-subject requests in scope'],
      ['privacy:requests:edit', 'Acknowledge/complete data-subject requests'],
      ['privacy:breach:read', 'Read breach incidents in scope'],
      ['privacy:breach:edit', 'Create/update breach incidents'],
      ['identity:manage', 'Manage identity records in scope'],
      ['pricing:read', 'View products and pricing quotes'],
      ['pricing:write', 'Manage products, terms versions and disclosures'],
      ['applications:read', 'View loan applications in scope'],
      ['applications:write', 'Create/submit own loan applications'],
      ['applications:approve', 'Approve/reject loan applications'],
      ['loans:read', 'View loans and disbursements in scope'],
      ['loans:disburse', 'Book loans and confirm disbursements'],
      ['payments:read', 'View payments in scope'],
      ['payments:verify', 'Verify/reverse payments (simulated provider)'],
      ['items:read', 'View merchants, catalog and item financings'],
      ['items:write', 'Manage merchants, catalog stock and deliveries'],
      ['complaints:read', 'Read complaints in scope'],
      ['complaints:edit', 'Acknowledge/resolve complaints'],
      ['collections:read', 'Read collection cases in scope'],
      ['collections:write', 'Log collection activities'],
      ['reports:read', 'Read regulator report packs'],
      ['users:read', 'Read user records in scope'],
      ['users:write', 'Suspend/reactivate user accounts'],
      ['users:create', 'Create employee accounts'],
      ['users:edit', 'Edit employee profiles and assignments'],
      ['users:lock', 'Lock/unlock accounts and revoke sessions'],
      ['users:reset-password', 'Issue a temporary password reset'],
      ['users:view-history', 'View login history, sessions and activity'],
    ] as const;
    this.permissions = permissionCodes.map(([code, description], idx) => ({
      id: `perm_${idx + 1}`,
      code,
      description,
    }));
    const permId = (code: string) => this.permissions.find((p) => p.code === code)!.id;

    this.roles = [
      { id: 'role_super_admin', code: 'super_admin', name: 'Super Administrator (sandbox seed)' },
      { id: 'role_borrower', code: 'borrower', name: 'Borrower' },
      { id: 'role_loan_officer', code: 'loan_officer', name: 'Loan Officer (sandbox seed)' },
      { id: 'role_dpo', code: 'dpo', name: 'Data Protection Officer (sandbox seed)' },
    ];
    const allPerms = this.permissions.map((p) => p.id);
    this.rolePermissions = [
      ...allPerms.map((permissionId) => ({ roleId: 'role_super_admin', permissionId })),
      { roleId: 'role_borrower', permissionId: permId('profile:read') },
      { roleId: 'role_borrower', permissionId: permId('pricing:read') },
      { roleId: 'role_borrower', permissionId: permId('applications:read') },
      { roleId: 'role_borrower', permissionId: permId('applications:write') },
      { roleId: 'role_borrower', permissionId: permId('payments:read') },
      { roleId: 'role_borrower', permissionId: permId('items:read') },
      { roleId: 'role_borrower', permissionId: permId('complaints:read') },
      { roleId: 'role_borrower', permissionId: permId('loans:read') },
      { roleId: 'role_loan_officer', permissionId: permId('entities:read') },
      { roleId: 'role_loan_officer', permissionId: permId('kyc:review') },
      { roleId: 'role_loan_officer', permissionId: permId('profile:read') },
      { roleId: 'role_loan_officer', permissionId: permId('applications:read') },
      { roleId: 'role_loan_officer', permissionId: permId('applications:approve') },
      { roleId: 'role_loan_officer', permissionId: permId('loans:read') },
      { roleId: 'role_loan_officer', permissionId: permId('loans:disburse') },
      { roleId: 'role_loan_officer', permissionId: permId('payments:read') },
      { roleId: 'role_loan_officer', permissionId: permId('payments:verify') },
      { roleId: 'role_loan_officer', permissionId: permId('items:read') },
      { roleId: 'role_loan_officer', permissionId: permId('collections:read') },
      { roleId: 'role_loan_officer', permissionId: permId('collections:write') },
      { roleId: 'role_loan_officer', permissionId: permId('users:read') },
      { roleId: 'role_dpo', permissionId: permId('privacy:requests:read') },
      { roleId: 'role_dpo', permissionId: permId('privacy:requests:edit') },
      { roleId: 'role_dpo', permissionId: permId('privacy:breach:read') },
      { roleId: 'role_dpo', permissionId: permId('privacy:breach:edit') },
      { roleId: 'role_dpo', permissionId: permId('audit:read') },
      { roleId: 'role_dpo', permissionId: permId('profile:read') },
      { roleId: 'role_dpo', permissionId: permId('complaints:read') },
      { roleId: 'role_dpo', permissionId: permId('complaints:edit') },
      { roleId: 'role_dpo', permissionId: permId('reports:read') },
    ];

    const adminId = 'user_admin_sample';
    const borrowerId = 'user_borrower_sample';
    const dpoId = 'user_dpo_sample';
    const loanOfficerId = 'user_loan_officer_sample';
    this.users.push(
      {
        id: adminId,
        username: 'admin',
        email: 'admin@example.com',
        displayName: 'Foundation Admin (SAMPLE)',
        firstName: 'Foundation',
        lastName: 'Admin',
        employeeNo: 'EMP-0001',
        kind: 'employee',
        passwordHash: hashPassword(env.seedAdminPassword),
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: borrowerId,
        email: 'borrower@example.com',
        mobile: '+639175550142',
        displayName: 'Maria Dela Cruz (SAMPLE)',
        kind: 'borrower',
        passwordHash: hashPassword(env.seedBorrowerPassword),
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: dpoId,
        username: 'dpo',
        email: 'dpo@example.com',
        displayName: 'DPO (SAMPLE)',
        firstName: 'Data Protection',
        lastName: 'Officer',
        employeeNo: 'EMP-0002',
        kind: 'employee',
        passwordHash: hashPassword('Dpo123!'),
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: loanOfficerId,
        username: 'loan.officer',
        email: 'loan.officer@example.com',
        displayName: 'Loan Officer (SAMPLE)',
        firstName: 'Loan',
        lastName: 'Officer',
        employeeNo: 'EMP-0003',
        kind: 'employee',
        passwordHash: hashPassword('Loan123!'),
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    );
    this.userEntityRoles.push(
      { userId: adminId, entityId: secId, roleId: 'role_super_admin', employeeNo: 'EMP-0001', department: 'Administration', jobTitle: 'Super Administrator', status: 'active', validFrom: now },
      { userId: adminId, entityId: coopId, roleId: 'role_super_admin', employeeNo: 'EMP-0001', department: 'Administration', jobTitle: 'Super Administrator', status: 'active', validFrom: now },
      { userId: borrowerId, entityId: secId, roleId: 'role_borrower' },
      { userId: dpoId, entityId: secId, roleId: 'role_dpo', employeeNo: 'EMP-0002', department: 'Compliance', jobTitle: 'Data Protection Officer', status: 'active', validFrom: now },
      { userId: loanOfficerId, entityId: secId, roleId: 'role_loan_officer', employeeNo: 'EMP-0003', department: 'Credit', jobTitle: 'Loan Officer', status: 'active', validFrom: now },
    );

    // M6 identity seeds (SAMPLE): Maria's person + SEC borrower account, privacy notice v2026.1.
    this.persons.push({
      id: 'person_maria_sample',
      userId: borrowerId,
      legalName: 'Maria Dela Cruz',
      mobile: '+639175550142',
      email: 'borrower@example.com',
      createdAt: now,
    });
    this.accounts.push({
      id: 'acc_maria_sec_borrower',
      entityId: secId,
      personId: 'person_maria_sample',
      type: 'borrower',
      status: 'pending_verification',
      createdAt: now,
    });
    this.privacyNotices.push(
      {
        entityId: secId,
        version: '2026.1',
        title: 'Privacy Notice (SAMPLE)',
        body: 'SAMPLE placeholder notice. Production text requires DPO/counsel approval (REG-D10). We process identity, income and transaction data to evaluate and service your loan; we never access your contact list.',
        effectiveAt: now,
      },
      {
        entityId: coopId,
        version: '2026.1',
        title: 'Privacy Notice — Cooperative (SAMPLE, deferred)',
        body: 'SAMPLE placeholder for the deferred cooperative phase.',
        effectiveAt: now,
      },
    );

    // SAMPLE seed limits — real values are Decision D-09 (owner + counsel).
    this.approvalLimits.push(
      { id: 'apl_sec_super_admin', entityId: secId, roleCode: 'super_admin', maxAmountPeso: '1000000', coApprovalThresholdPeso: '250000' },
      { id: 'apl_sec_loan_officer', entityId: secId, roleCode: 'loan_officer', maxAmountPeso: '100000', coApprovalThresholdPeso: '50000' },
      { id: 'apl_coop_super_admin', entityId: coopId, roleCode: 'super_admin', maxAmountPeso: '500000', coApprovalThresholdPeso: '100000' },
    );

    // SAMPLE seed products/terms — real values are Decision D-06 / REG-D02/D03 (counsel + accountant).
    this.products.push(
      { id: 'prod_salary_sec', entityId: secId, code: 'salary_loan', name: 'Salary Loan (SAMPLE)', kind: 'cash', status: 'active', createdAt: now },
      { id: 'prod_biz_sec', entityId: secId, code: 'small_business_loan', name: 'Small Business Loan (SAMPLE)', kind: 'cash', status: 'active', createdAt: now },
      { id: 'prod_item_sec', entityId: secId, code: 'item_installment', name: 'Item Installment (SAMPLE)', kind: 'item', status: 'active', createdAt: now },
    );
    this.productTermsVersions.push(
      {
        id: 'ver_salary_v1', productId: 'prod_salary_sec', entityId: secId, versionLabel: 'SAMPLE v1',
        minAmountPeso: '5000', maxAmountPeso: '50000', allowedTermsMonths: [3, 6, 9, 12],
        interestMethod: 'outstanding_balance', nominalMonthlyRatePercent: '2.00', feePercent: '1.00',
        latePenaltyMonthlyPercent: '5.00', status: 'active', effectiveFrom: now, createdAt: now,
      },
      {
        id: 'ver_biz_v1', productId: 'prod_biz_sec', entityId: secId, versionLabel: 'SAMPLE v1',
        minAmountPeso: '10000', maxAmountPeso: '100000', allowedTermsMonths: [3, 6, 12, 18, 24],
        interestMethod: 'outstanding_balance', nominalMonthlyRatePercent: '2.50', feePercent: '1.00',
        latePenaltyMonthlyPercent: '5.00', status: 'active', effectiveFrom: now, createdAt: now,
      },
      {
        id: 'ver_item_v1', productId: 'prod_item_sec', entityId: secId, versionLabel: 'SAMPLE v1',
        minAmountPeso: '3000', maxAmountPeso: '150000', allowedTermsMonths: [6, 12, 18, 24],
        interestMethod: 'outstanding_balance', nominalMonthlyRatePercent: '2.50', feePercent: '1.00',
        latePenaltyMonthlyPercent: '5.00', status: 'active', effectiveFrom: now, createdAt: now,
      },
    );

    // SAMPLE merchant + catalog seeds (M11) — production values pending REG-D09/D-10.
    this.merchants.push({
      id: 'merch_sample_1',
      entityId: secId,
      name: 'Sample Appliance Trading (SAMPLE)',
      permitRef: 'SAMPLE-PERMIT-0000',
      payoutAccountMasked: 'GCash ···0000',
      status: 'active',
      createdAt: now,
    });
    this.catalogItems.push(
      { id: 'item_laptop_sample', entityId: secId, merchantId: 'merch_sample_1', name: '14-inch Laptop (SAMPLE)', category: 'Gadgets', cashPricePeso: '35000.00', stock: 6, status: 'active', createdAt: now },
      { id: 'item_phone_sample', entityId: secId, merchantId: 'merch_sample_1', name: 'Smartphone 128 GB (SAMPLE)', category: 'Gadgets', cashPricePeso: '20000.00', stock: 14, status: 'active', createdAt: now },
      { id: 'item_aircon_sample', entityId: secId, merchantId: 'merch_sample_1', name: '1.0 HP Split-Type Aircon (SAMPLE)', category: 'Appliances', cashPricePeso: '28000.00', stock: 5, status: 'active', createdAt: now },
      { id: 'item_micro_sample', entityId: secId, merchantId: 'merch_sample_1', name: 'Microwave Oven 20L (SAMPLE)', category: 'Appliances', cashPricePeso: '6500.00', stock: 7, status: 'active', createdAt: now },
      { id: 'item_washer_sample', entityId: secId, merchantId: 'merch_sample_1', name: '7 kg Washing Machine (SAMPLE)', category: 'Appliances', cashPricePeso: '28000.00', stock: 0, status: 'active', createdAt: now },
    );

    this.seedAccessDemo(now, secId, coopId);

    this.seedOperationsDemo(now, secId, coopId);

    this.auditLogs.push({
      id: 'audit_seed_1',
      actorLabel: 'System',
      action: 'foundation.seeded',
      recordType: 'system',
      metadata: { mode: 'sandbox_memory' },
      createdAt: now,
    });
  }

  /**
   * SAMPLE demo access-control and multi-level workflow data.
   * Everything in this method is demo-only: passwords are shared for the
   * development switcher and every record is labelled SAMPLE in the UI.
   */
  private seedAccessDemo(now: Date, secId: string, coopId: string): void {
    const t = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86_400_000);
    const roleById = (id: string) => this.roles.find((row) => row.id === id)!;

    const demoRoles: RoleRecord[] = [
      { id: 'role_sys_admin', code: 'sys_admin', name: 'System Administrator', description: 'User, role, permission and settings administration', isSystem: true, rank: 90, status: 'active', createdAt: now },
      { id: 'role_branch_manager', code: 'branch_manager', name: 'Branch Manager', description: 'Branch operations and first-level approval', isSystem: true, rank: 70, status: 'active', createdAt: now },
      { id: 'role_credit_investigator', code: 'credit_investigator', name: 'Credit Investigator', description: 'Borrower verification and field investigation', isSystem: true, rank: 45, status: 'active', createdAt: now },
      { id: 'role_kyc_officer', code: 'kyc_officer', name: 'KYC Officer', description: 'Identity and document verification', isSystem: true, rank: 45, status: 'active', createdAt: now },
      { id: 'role_credit_analyst', code: 'credit_analyst', name: 'Credit Analyst', description: 'Credit evaluation and recommendation', isSystem: true, rank: 50, status: 'active', createdAt: now },
      { id: 'role_senior_approver', code: 'senior_approver', name: 'Senior Approver', description: 'Final approval above branch authority', isSystem: true, rank: 80, status: 'active', createdAt: now },
      { id: 'role_cashier', code: 'cashier', name: 'Cashier', description: 'Disbursement, down payments and repayments', isSystem: true, rank: 40, status: 'active', createdAt: now },
      { id: 'role_collection_officer', code: 'collection_officer', name: 'Collection Officer', description: 'Collection monitoring and follow-up', isSystem: true, rank: 40, status: 'active', createdAt: now },
      { id: 'role_auditor', code: 'auditor', name: 'Auditor', description: 'Read-only records and audit trail', isSystem: true, rank: 60, status: 'active', createdAt: now },
    ];
    for (const role of demoRoles) {
      if (!this.roles.some((row) => row.code === role.code)) this.roles.push(role);
    }
    Object.assign(roleById('role_super_admin'), { name: 'Super Administrator', description: 'Full system access; configuration only for loan approvals', isSystem: true, rank: 100, status: 'active', createdAt: now });
    Object.assign(roleById('role_loan_officer'), { name: 'Loan Officer', description: 'Borrower registration and application intake', isSystem: true, rank: 40, status: 'active', createdAt: now });
    Object.assign(roleById('role_borrower'), { name: 'Borrower', description: 'Borrower self-service', isSystem: true, rank: 10, status: 'active', createdAt: now });
    Object.assign(roleById('role_dpo'), { name: 'Data Protection Officer', description: 'Privacy programme', isSystem: true, rank: 50, status: 'active', createdAt: now });

    // New module/action permission codes (legacy coarse codes are retained).
    for (const module of ACCESS_MODULES) {
      for (const action of module.actions) {
        const code = `${module.key}:${action}`;
        if (!this.permissions.some((row) => row.code === code)) {
          this.permissions.push({
            id: `perm_${this.permissions.length + 1}`,
            code,
            description: `${module.name} — ${action}`,
          });
        }
      }
    }

    const allFull = Object.fromEntries(ACCESS_MODULES.map((module) => [module.key, ['full', 'all'] as [AccessLevel, AccessScope]]));
    const matrix: Record<string, Record<string, [AccessLevel, AccessScope]>> = {
      super_admin: allFull,
      sys_admin: {
        dashboard: ['full', 'all'], borrowers: ['full', 'all'], applications: ['full', 'all'],
        investigation: ['view', 'all'], evaluation: ['view', 'all'], approval: ['view', 'all'],
        disbursement: ['view', 'all'], payments: ['view', 'all'], collections: ['view', 'all'],
        reports: ['full', 'all'], users: ['manage', 'all'], settings: ['manage', 'all'], audit: ['full', 'all'],
      },
      branch_manager: {
        dashboard: ['view', 'branch'], borrowers: ['view', 'branch'], applications: ['view', 'branch'],
        investigation: ['view', 'branch'], evaluation: ['view', 'branch'], approval: ['approve', 'branch'],
        disbursement: ['view', 'branch'], payments: ['view', 'branch'], collections: ['view', 'branch'],
        reports: ['view', 'branch'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['view', 'branch'],
      },
      loan_officer: {
        dashboard: ['view', 'own'], borrowers: ['edit', 'own'], applications: ['edit', 'own'],
        investigation: ['view', 'own'], evaluation: ['view', 'own'], approval: ['none', 'all'],
        disbursement: ['none', 'all'], payments: ['none', 'all'], collections: ['none', 'all'],
        reports: ['view', 'own'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['none', 'all'],
      },
      credit_investigator: {
        dashboard: ['view', 'assigned'], borrowers: ['review', 'assigned'], applications: ['view', 'assigned'],
        investigation: ['review', 'assigned'], evaluation: ['view', 'assigned'], approval: ['none', 'all'],
        disbursement: ['none', 'all'], payments: ['none', 'all'], collections: ['none', 'all'],
        reports: ['view', 'assigned'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['none', 'all'],
      },
      kyc_officer: {
        dashboard: ['view', 'assigned'], borrowers: ['review', 'assigned'], applications: ['view', 'assigned'],
        investigation: ['view', 'assigned'], evaluation: ['view', 'assigned'], approval: ['none', 'all'],
        disbursement: ['none', 'all'], payments: ['none', 'all'], collections: ['none', 'all'],
        reports: ['view', 'assigned'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['none', 'all'],
      },
      credit_analyst: {
        dashboard: ['view', 'assigned'], borrowers: ['view', 'assigned'], applications: ['view', 'assigned'],
        investigation: ['view', 'assigned'], evaluation: ['recommend', 'assigned'], approval: ['recommend', 'assigned'],
        disbursement: ['none', 'all'], payments: ['none', 'all'], collections: ['none', 'all'],
        reports: ['view', 'assigned'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['none', 'all'],
      },
      senior_approver: {
        dashboard: ['view', 'pending'], borrowers: ['view', 'all'], applications: ['view', 'all'],
        investigation: ['view', 'all'], evaluation: ['view', 'all'], approval: ['approve', 'all'],
        disbursement: ['view', 'all'], payments: ['view', 'all'], collections: ['view', 'all'],
        reports: ['view', 'all'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['view', 'all'],
      },
      cashier: {
        dashboard: ['view', 'own'], borrowers: ['view', 'all'], applications: ['view', 'all'],
        investigation: ['none', 'all'], evaluation: ['none', 'all'], approval: ['none', 'all'],
        disbursement: ['process', 'all'], payments: ['process', 'all'], collections: ['view', 'all'],
        reports: ['view', 'own'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['none', 'all'],
      },
      collection_officer: {
        dashboard: ['view', 'own'], borrowers: ['view', 'all'], applications: ['view', 'all'],
        investigation: ['none', 'all'], evaluation: ['none', 'all'], approval: ['none', 'all'],
        disbursement: ['none', 'all'], payments: ['view', 'all'], collections: ['manage', 'all'],
        reports: ['view', 'own'], users: ['none', 'all'], settings: ['none', 'all'], audit: ['none', 'all'],
      },
      auditor: {
        dashboard: ['view', 'all'], borrowers: ['view', 'all'], applications: ['view', 'all'],
        investigation: ['view', 'all'], evaluation: ['view', 'all'], approval: ['view', 'all'],
        disbursement: ['view', 'all'], payments: ['view', 'all'], collections: ['view', 'all'],
        reports: ['full', 'all'], users: ['view', 'all'], settings: ['none', 'all'], audit: ['full', 'all'],
      },
    };

    const permissionByCode = new Map(this.permissions.map((row) => [row.code, row.id]));
    const grant = (roleId: string, code: string) => {
      const permissionId = permissionByCode.get(code);
      if (!permissionId) return;
      if (!this.rolePermissions.some((row) => row.roleId === roleId && row.permissionId === permissionId)) {
        this.rolePermissions.push({ roleId, permissionId });
      }
    };

    for (const [roleCode, modules] of Object.entries(matrix)) {
      const role = this.roles.find((row) => row.code === roleCode);
      if (!role) continue;
      for (const module of ACCESS_MODULES) {
        const [level, scope] = modules[module.key] ?? ['none', 'all'];
        this.roleModuleAccess.push({ roleId: role.id, moduleKey: module.key, level, scope, updatedAt: now });
        if (level === 'none') continue;
        for (const code of permissionCodesForLevel(module.key, level)) grant(role.id, code);
      }
    }

    // Legacy coarse permissions keep the pre-existing screens working per role.
    const legacy: Record<string, string[]> = {
      sys_admin: ['entities:read', 'licenses:read', 'olps:read', 'audit:read', 'profile:read', 'privacy:requests:read', 'privacy:breach:read', 'kyc:review', 'identity:manage', 'pricing:read', 'applications:read', 'loans:read', 'payments:read', 'items:read', 'complaints:read', 'collections:read', 'reports:read', 'users:read', 'users:write', 'users:create', 'users:edit', 'users:lock', 'users:reset-password', 'users:view-history'],
      branch_manager: ['entities:read', 'licenses:read', 'olps:read', 'audit:read', 'profile:read', 'kyc:review', 'pricing:read', 'applications:read', 'applications:approve', 'loans:read', 'payments:read', 'items:read', 'complaints:read', 'collections:read', 'reports:read', 'users:read'],
      loan_officer: ['entities:read', 'kyc:review', 'profile:read', 'applications:read', 'applications:write', 'loans:read', 'payments:read', 'items:read', 'reports:read'],
      credit_investigator: ['entities:read', 'kyc:review', 'profile:read', 'applications:read', 'items:read'],
      kyc_officer: ['entities:read', 'kyc:review', 'profile:read', 'applications:read', 'items:read', 'reports:read'],
      credit_analyst: ['entities:read', 'profile:read', 'applications:read', 'reports:read'],
      senior_approver: ['entities:read', 'profile:read', 'applications:read', 'applications:approve', 'loans:read', 'payments:read', 'payments:verify', 'reports:read', 'audit:read'],
      cashier: ['entities:read', 'profile:read', 'applications:read', 'loans:read', 'loans:disburse', 'payments:read', 'payments:verify', 'reports:read'],
      collection_officer: ['entities:read', 'profile:read', 'applications:read', 'loans:read', 'payments:read', 'collections:read', 'collections:write', 'reports:read'],
      auditor: ['entities:read', 'licenses:read', 'olps:read', 'audit:read', 'profile:read', 'privacy:requests:read', 'privacy:breach:read', 'kyc:review', 'pricing:read', 'applications:read', 'loans:read', 'payments:read', 'items:read', 'complaints:read', 'collections:read', 'reports:read', 'users:read', 'users:view-history'],
    };
    for (const [roleCode, codes] of Object.entries(legacy)) {
      const role = this.roles.find((row) => row.code === roleCode);
      if (!role) continue;
      for (const code of codes) grant(role.id, code);
    }

    // ---- Sample accounts (demo password displayed in the portal) ----
    const demoHash = hashPassword('Demo123!');
    const demoUsers = [
      { username: 'superadmin', first: 'Sofia', last: 'Ramirez', role: 'role_super_admin', dept: 'Administration', title: 'Super Administrator', branch: 'BR-HQ', no: 'EMP-1001' },
      { username: 'sysadmin', first: 'Marco', last: 'Villanueva', role: 'role_sys_admin', dept: 'Information Technology', title: 'System Administrator', branch: 'BR-HQ', no: 'EMP-1002' },
      { username: 'branchmanager', first: 'Bianca', last: 'Santos', role: 'role_branch_manager', dept: 'Operations', title: 'Branch Manager — Manila', branch: 'BR-MANILA', no: 'EMP-1003' },
      { username: 'loanofficer', first: 'Paolo', last: 'Reyes', role: 'role_loan_officer', dept: 'Credit', title: 'Loan Officer', branch: 'BR-MANILA', no: 'EMP-1004' },
      { username: 'investigator', first: 'Elena', last: 'Garcia', role: 'role_credit_investigator', dept: 'Credit', title: 'Credit Investigator', branch: 'BR-MANILA', no: 'EMP-1005' },
      { username: 'kycofficer', first: 'Kristine', last: 'Bautista', role: 'role_kyc_officer', dept: 'Credit', title: 'KYC Officer', branch: 'BR-MANILA', no: 'EMP-1011' },
      { username: 'analyst', first: 'Rafael', last: 'Mendoza', role: 'role_credit_analyst', dept: 'Credit', title: 'Credit Analyst', branch: 'BR-MANILA', no: 'EMP-1006' },
      { username: 'seniorapprover', first: 'Camila', last: 'Torres', role: 'role_senior_approver', dept: 'Credit', title: 'Senior Approver', branch: 'BR-HQ', no: 'EMP-1007' },
      { username: 'cashier', first: 'Jasmine', last: 'Lim', role: 'role_cashier', dept: 'Finance', title: 'Cashier / Disbursement Officer', branch: 'BR-MANILA', no: 'EMP-1008' },
      { username: 'collector', first: 'Dennis', last: 'Aquino', role: 'role_collection_officer', dept: 'Collections', title: 'Collection Officer', branch: 'BR-MANILA', no: 'EMP-1009' },
      { username: 'auditor', first: 'Victor', last: 'Tan', role: 'role_auditor', dept: 'Compliance', title: 'Internal Auditor', branch: 'BR-HQ', no: 'EMP-1010' },
    ] as const;

    for (const demo of demoUsers) {
      if (this.users.some((row) => row.username === demo.username)) continue;
      const id = `user_demo_${demo.username}`;
      this.users.push({
        id,
        username: demo.username,
        email: `${demo.username}@example.com`,
        mobile: `+6391700${demo.no.slice(-4)}`,
        displayName: `${demo.first} ${demo.last}`,
        firstName: demo.first,
        lastName: demo.last,
        employeeNo: demo.no,
        kind: 'employee',
        passwordHash: demoHash,
        status: 'active',
        mustChangePassword: false,
        createdByUserId: 'user_admin_sample',
        createdAt: now,
        updatedAt: now,
      });
      this.userEntityRoles.push({
        userId: id,
        entityId: secId,
        roleId: demo.role,
        employeeNo: demo.no,
        department: demo.dept,
        jobTitle: demo.title,
        branchId: demo.branch,
        status: 'active',
        validFrom: now,
      });
    }
    // The Super Administrator demo account covers both sample entities,
    // mirroring the Foundation Admin's configured scope.
    if (!this.userEntityRoles.some((row) => row.userId === 'user_demo_superadmin' && row.entityId === coopId)) {
      this.userEntityRoles.push({
        userId: 'user_demo_superadmin',
        entityId: coopId,
        roleId: 'role_super_admin',
        employeeNo: 'EMP-1001',
        department: 'Administration',
        jobTitle: 'Super Administrator',
        branchId: 'BR-HQ',
        status: 'active',
        validFrom: now,
      });
    }

    // ---- Sample borrowers, catalog and workflow products ----
    const borrowers = [
      { id: 'person_pancho_madlangtuta', name: 'Pancho Madlangtuta', mobile: '+639171000001' },
      { id: 'person_maria_cruz', name: 'Maria Cruz', mobile: '+639171000002' },
      { id: 'person_juan_uno', name: 'Juan Uno', mobile: '+639171000003' },
      { id: 'person_ana_marie_ross', name: 'Ana Marie Ross', mobile: '+639171000004' },
      { id: 'person_angela_white', name: 'Angela White', mobile: '+639171000005' },
      { id: 'person_sophie_locke', name: 'Sophie Locke', mobile: '+639171000006' },
      { id: 'person_rosa_luna', name: 'Rosa Luna', mobile: '+639171000007' },
      { id: 'person_ben_torres', name: 'Ben Torres', mobile: '+639171000008' },
      { id: 'person_liza_ramos', name: 'Liza Ramos', mobile: '+639171000009' },
      { id: 'person_mark_villar', name: 'Mark Villar', mobile: '+639171000010' },
      { id: 'person_grace_ong', name: 'Grace Ong', mobile: '+639171000011' },
      { id: 'person_noel_bautista', name: 'Noel Bautista', mobile: '+639171000012' },
      { id: 'person_tess_cruz', name: 'Tess Cruz', mobile: '+639171000013' },
      { id: 'person_ivy_chan', name: 'Ivy Chan', mobile: '+639171000014' },
      { id: 'person_rico_diaz', name: 'Rico Diaz', mobile: '+639171000015' },
      { id: 'person_rina_flores', name: 'Rina Flores', mobile: '+639171000016' },
      { id: 'person_carlo_reyes', name: 'Carlo Reyes', mobile: '+639171000017' },
    ];
    for (const borrower of borrowers) {
      if (!this.persons.some((row) => row.id === borrower.id)) {
        this.persons.push({ id: borrower.id, legalName: borrower.name, mobile: borrower.mobile, createdAt: now });
      }
      const accountId = `acc_${borrower.id}`;
      if (!this.accounts.some((row) => row.id === accountId)) {
        this.accounts.push({ id: accountId, entityId: secId, personId: borrower.id, type: 'borrower', status: 'active', createdAt: now });
      }
    }

    const catalog = [
      { id: 'item_samsung_tv_55', name: 'Samsung 55-inch Smart TV', category: 'Appliances' as const, price: '35000.00' },
      { id: 'item_lg_refrigerator', name: 'LG Refrigerator', category: 'Appliances' as const, price: '28000.00' },
      { id: 'item_auto_washer', name: 'Automatic Washing Machine', category: 'Appliances' as const, price: '22000.00' },
      { id: 'item_laptop_computer', name: 'Laptop Computer', category: 'Gadgets' as const, price: '45000.00' },
      { id: 'item_smartphone', name: 'Smartphone', category: 'Gadgets' as const, price: '18000.00' },
      { id: 'item_tablet', name: 'Tablet', category: 'Gadgets' as const, price: '15000.00' },
    ];
    for (const item of catalog) {
      if (!this.catalogItems.some((row) => row.id === item.id)) {
        this.catalogItems.push({
          id: item.id, entityId: secId, merchantId: 'merch_sample_1', name: item.name,
          category: item.category, cashPricePeso: item.price, stock: 12, status: 'active', createdAt: now,
        });
      }
    }

    this.approvalPolicies.push(
      { id: 'policy_cash_manager', entityId: secId, kind: 'cash', stage: 'manager', roleCode: 'branch_manager', minAmountPeso: '0.00', maxAmountPeso: '50000.00', active: true, note: 'SAMPLE: branch manager cash-loan authority', updatedAt: now },
      { id: 'policy_cash_final', entityId: secId, kind: 'cash', stage: 'final', roleCode: 'senior_approver', minAmountPeso: '50000.01', maxAmountPeso: '100000.00', active: true, note: 'SAMPLE: senior approver cash-loan authority', updatedAt: now },
      { id: 'policy_item_manager', entityId: secId, kind: 'item', stage: 'manager', roleCode: 'branch_manager', minAmountPeso: '0.00', maxAmountPeso: '30000.00', active: true, note: 'SAMPLE: branch manager installment authority', updatedAt: now },
      { id: 'policy_item_final', entityId: secId, kind: 'item', stage: 'final', roleCode: 'senior_approver', minAmountPeso: '30000.01', maxAmountPeso: '150000.00', active: true, note: 'SAMPLE: senior approver installment authority', updatedAt: now },
    );

    const A = {
      lo: { id: 'user_demo_loanofficer', label: 'Paolo Reyes', role: 'loan_officer' },
      inv: { id: 'user_demo_investigator', label: 'Elena Garcia', role: 'credit_investigator' },
      ana: { id: 'user_demo_analyst', label: 'Rafael Mendoza', role: 'credit_analyst' },
      mgr: { id: 'user_demo_branchmanager', label: 'Bianca Santos', role: 'branch_manager' },
      sen: { id: 'user_demo_seniorapprover', label: 'Camila Torres', role: 'senior_approver' },
      csh: { id: 'user_demo_cashier', label: 'Jasmine Lim', role: 'cashier' },
      col: { id: 'user_demo_collector', label: 'Dennis Aquino', role: 'collection_officer' },
    };
    const personId = (name: string) => `person_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

    const mk = (input: Partial<WorkflowApplicationRecord> & {
      reference: string; kind: WorkflowKind; borrowerName: string; amountPeso: string; months: number;
      productName: string; status: WorkflowStatus; createdByUserId: string; createdAt: Date;
    }): WorkflowApplicationRecord => {
      const app: WorkflowApplicationRecord = {
        id: `wfa_${input.reference.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        entityId: secId,
        branchId: 'BR-MANILA',
        borrowerPersonId: personId(input.borrowerName),
        borrowerMobile: borrowers.find((row) => row.name === input.borrowerName)?.mobile,
        items: [],
        revision: 1,
        payments: [],
        updatedAt: input.createdAt,
        ...input,
      };
      this.workflowApplications.push(app);
      return app;
    };

    const act = (
      app: WorkflowApplicationRecord,
      stage: string,
      action: WorkflowActionRecord['action'],
      actor: { id: string; label: string; role: string },
      comments?: string,
      at = app.updatedAt,
      extra: Partial<WorkflowActionRecord> = {},
    ) => {
      this.workflowActions.push({
        id: this.nextId('wact'),
        applicationId: app.id,
        entityId: app.entityId,
        stage,
        action,
        actorUserId: actor.id,
        actorLabel: actor.label,
        actorRole: actor.role,
        comments,
        ipAddress: '127.0.0.1',
        createdAt: at,
        ...extra,
      });
    };

    const pay = (
      app: WorkflowApplicationRecord,
      kind: WorkflowPaymentRecord['kind'],
      amountPeso: string,
      at: Date,
      reference: string,
    ) => {
      app.payments.push({
        id: this.nextId('wpay'),
        applicationId: app.id,
        kind,
        amountPeso,
        reference,
        method: 'gcash',
        recordedByUserId: A.csh.id,
        recordedByLabel: A.csh.label,
        paidAt: at,
      });
    };

    const cash = (reference: string, borrowerName: string, amountPeso: string, months: number, purpose: string) =>
      mk({
        reference, kind: 'cash', borrowerName, amountPeso, months, purpose,
        productName: 'Personal Cash Loan', productId: 'prod_personal_cash',
        status: 'draft', createdByUserId: A.lo.id, createdAt: t(2),
        assignedInvestigatorId: A.inv.id,
      });

    // 1. Pending credit investigation.
    const cl1 = cash('CL-2026-001', 'Pancho Madlangtuta', '20000.00', 6, 'Emergency expenses');
    cl1.status = 'pending_investigation';
    cl1.createdAt = t(2);
    cl1.updatedAt = t(2);
    act(cl1, 'loan_officer', 'created', A.lo, 'Application encoded from the Manila branch walk-in.', t(2));
    act(cl1, 'loan_officer', 'submitted', A.lo, 'Documents uploaded: valid ID, payslip, certificate of employment.', t(2));

    // 2. Pending manager approval (within branch authority).
    const cl2 = cash('CL-2026-002', 'Maria Cruz', '50000.00', 12, 'Business capital');
    cl2.status = 'pending_manager';
    cl2.createdAt = t(4); cl2.updatedAt = t(1);
    cl2.investigation = { decision: 'verified', comments: 'Residence and business address verified. Existing loan with another lender confirmed and within tolerance.', byUserId: A.inv.id, byLabel: A.inv.label, at: t(3) };
    cl2.evaluation = { decision: 'recommend', comments: 'Stable sari-sari store income; disposable capacity supports the monthly amortization.', riskScore: '2.4', monthlyCapacityPeso: '18500.00', byUserId: A.ana.id, byLabel: A.ana.label, at: t(1) };
    act(cl2, 'loan_officer', 'created', A.lo, 'Business capital application with 12-month term.', t(4));
    act(cl2, 'loan_officer', 'submitted', A.lo, 'Complete documents submitted.', t(4));
    act(cl2, 'credit_investigator', 'investigation_verified', A.inv, cl2.investigation.comments, t(3));
    act(cl2, 'credit_analyst', 'recommended', A.ana, cl2.evaluation.comments, t(1));

    // 3. Pending final approval (above branch authority, manager endorsed).
    const cl3 = cash('CL-2026-003', 'Juan Uno', '80000.00', 12, 'Home renovation');
    cl3.status = 'pending_final';
    cl3.createdAt = t(6); cl3.updatedAt = t(3);
    cl3.investigation = { decision: 'verified', comments: 'Collateral not required; employment and income verified with employer HR.', byUserId: A.inv.id, byLabel: A.inv.label, at: t(5) };
    cl3.evaluation = { decision: 'recommend', comments: 'Debt service ratio 31%; recommend approval subject to final authority.', riskScore: '3.1', monthlyCapacityPeso: '26000.00', byUserId: A.ana.id, byLabel: A.ana.label, at: t(4) };
    act(cl3, 'loan_officer', 'created', A.lo, 'Home renovation application.', t(6));
    act(cl3, 'loan_officer', 'submitted', A.lo, 'Complete documents submitted.', t(6));
    act(cl3, 'credit_investigator', 'investigation_verified', A.inv, cl3.investigation.comments, t(5));
    act(cl3, 'credit_analyst', 'recommended', A.ana, cl3.evaluation.comments, t(4));
    act(cl3, 'branch_manager', 'endorsed', A.mgr, 'Amount exceeds the ₱50,000 branch authority. Endorsed to the Senior Approver; no branch approval recorded.', t(3), { level: 'manager', amountPeso: cl3.amountPeso, authorityLimitPeso: '50000.00' });

    // 4. Appliance financing pending evaluation.
    const af1 = mk({
      reference: 'AF-2026-001', kind: 'item', borrowerName: 'Ana Marie Ross', amountPeso: '28000.00', months: 12,
      productName: 'Samsung 55-inch Smart TV', status: 'pending_evaluation', createdByUserId: A.lo.id, createdAt: t(3),
      assignedInvestigatorId: A.inv.id,
      items: [{ catalogItemId: 'item_samsung_tv_55', name: 'Samsung 55-inch Smart TV', cashPricePeso: '35000.00', downPaymentPeso: '7000.00', amountFinancedPeso: '28000.00' }],
    });
    af1.updatedAt = t(1);
    af1.investigation = { decision: 'verified', comments: 'Borrower identity and employment verified; down payment source is salary savings.', byUserId: A.inv.id, byLabel: A.inv.label, at: t(1) };
    act(af1, 'loan_officer', 'created', A.lo, 'Appliance financing for a 55-inch smart TV; 20% down payment.', t(3));
    act(af1, 'loan_officer', 'submitted', A.lo, 'Sales invoice and borrower documents attached.', t(3));
    act(af1, 'credit_investigator', 'investigation_verified', A.inv, af1.investigation.comments, t(1));

    // 5. Appliance financing approved, pending release.
    const af2 = mk({
      reference: 'AF-2026-002', kind: 'item', borrowerName: 'Angela White', amountPeso: '36000.00', months: 6,
      productName: 'Laptop Computer', status: 'pending_release', createdByUserId: A.lo.id, createdAt: t(7),
      items: [{ catalogItemId: 'item_laptop_computer', name: 'Laptop Computer', cashPricePeso: '45000.00', downPaymentPeso: '9000.00', amountFinancedPeso: '36000.00' }],
    });
    af2.updatedAt = t(3);
    af2.investigation = { decision: 'verified', comments: 'Employment and address verified. Down payment available.', byUserId: A.inv.id, byLabel: A.inv.label, at: t(6) };
    af2.evaluation = { decision: 'recommend', comments: 'Affordable at 6 months; net disposable income is 2.4x the installment.', riskScore: '1.8', monthlyCapacityPeso: '22000.00', byUserId: A.ana.id, byLabel: A.ana.label, at: t(5) };
    af2.managerDecision = { decision: 'recommend', comments: 'Above ₱30,000 branch authority — endorsed for final approval.', byUserId: A.mgr.id, byLabel: A.mgr.label, at: t(4) };
    af2.finalDecision = { decision: 'recommend', comments: 'Approved at final authority. Release only after down payment confirmation.', byUserId: A.sen.id, byLabel: A.sen.label, at: t(3) };
    act(af2, 'loan_officer', 'created', A.lo, 'Laptop installment application.', t(7));
    act(af2, 'loan_officer', 'submitted', A.lo, 'Documents and quotation submitted.', t(7));
    act(af2, 'credit_investigator', 'investigation_verified', A.inv, af2.investigation.comments, t(6));
    act(af2, 'credit_analyst', 'recommended', A.ana, af2.evaluation.comments, t(5));
    act(af2, 'branch_manager', 'endorsed', A.mgr, af2.managerDecision.comments, t(4), { level: 'manager', amountPeso: af2.amountPeso, authorityLimitPeso: '30000.00' });
    act(af2, 'senior_approver', 'final_approved', A.sen, af2.finalDecision.comments, t(3), { level: 'final', amountPeso: af2.amountPeso, authorityLimitPeso: '150000.00' });

    // 6. Appliance financing pending manager approval (within authority).
    const af3 = mk({
      reference: 'AF-2026-003', kind: 'item', borrowerName: 'Sophie Locke', amountPeso: '14400.00', months: 12,
      productName: 'Smartphone', status: 'pending_manager', createdByUserId: A.lo.id, createdAt: t(3),
      assignedInvestigatorId: A.inv.id,
      items: [{ catalogItemId: 'item_smartphone', name: 'Smartphone', cashPricePeso: '18000.00', downPaymentPeso: '3600.00', amountFinancedPeso: '14400.00' }],
    });
    af3.updatedAt = t(1);
    af3.investigation = { decision: 'verified', comments: 'Identity and contact details verified by phone and ID check.', byUserId: A.inv.id, byLabel: A.inv.label, at: t(2) };
    af3.evaluation = { decision: 'recommend', comments: 'Low ticket size; installment is 8% of monthly income.', riskScore: '1.4', monthlyCapacityPeso: '16000.00', byUserId: A.ana.id, byLabel: A.ana.label, at: t(1) };
    act(af3, 'loan_officer', 'created', A.lo, 'Smartphone installment application.', t(3));
    act(af3, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(3));
    act(af3, 'credit_investigator', 'investigation_verified', A.inv, af3.investigation.comments, t(2));
    act(af3, 'credit_analyst', 'recommended', A.ana, af3.evaluation.comments, t(1));

    // 7. Draft.
    const cl4 = cash('CL-2026-004', 'Rosa Luna', '30000.00', 6, 'Medical bills');
    cl4.createdAt = t(1); cl4.updatedAt = t(1);
    act(cl4, 'loan_officer', 'created', A.lo, 'Draft saved; awaiting proof of income.', t(1));

    // 8. Returned for correction.
    const cl5 = cash('CL-2026-005', 'Ben Torres', '45000.00', 9, 'Debt consolidation');
    cl5.status = 'returned';
    cl5.createdAt = t(5); cl5.updatedAt = t(2);
    cl5.returnReason = 'Proof of income is incomplete. Upload the latest three payslips and the certificate of employment.';
    act(cl5, 'loan_officer', 'created', A.lo, 'Debt consolidation application.', t(5));
    act(cl5, 'loan_officer', 'submitted', A.lo, 'Initial documents submitted.', t(5));
    act(cl5, 'credit_investigator', 'investigation_flagged', A.inv, cl5.returnReason, t(2));

    // 9. Rejected at final stage.
    const cl6 = cash('CL-2026-006', 'Liza Ramos', '60000.00', 12, 'Travel');
    cl6.status = 'rejected';
    cl6.createdAt = t(6); cl6.updatedAt = t(2);
    cl6.rejectionReason = 'Debt service ratio of 48% exceeds the SAMPLE policy ceiling. Application declined.';
    act(cl6, 'loan_officer', 'created', A.lo, 'Travel loan application.', t(6));
    act(cl6, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(6));
    act(cl6, 'credit_investigator', 'investigation_verified', A.inv, 'Employment verified; existing obligations confirmed.', t(5));
    act(cl6, 'credit_analyst', 'recommended', A.ana, 'Recommend decline: debt service ratio exceeds policy.', t(4));
    act(cl6, 'branch_manager', 'endorsed', A.mgr, 'Above branch authority; forwarded to final approver with a decline recommendation.', t(3), { level: 'manager', amountPeso: cl6.amountPeso, authorityLimitPeso: '50000.00' });
    act(cl6, 'senior_approver', 'rejected', A.sen, cl6.rejectionReason, t(2), { level: 'final', amountPeso: cl6.amountPeso, authorityLimitPeso: '100000.00' });

    // 10. Pending disbursement.
    const cl7 = cash('CL-2026-007', 'Mark Villar', '25000.00', 6, 'Working capital');
    cl7.status = 'pending_disbursement';
    cl7.createdAt = t(5); cl7.updatedAt = t(1);
    cl7.investigation = { decision: 'verified', comments: 'Verified employment and residence.', byUserId: A.inv.id, byLabel: A.inv.label, at: t(4) };
    cl7.evaluation = { decision: 'recommend', comments: 'Within capacity; recommend approval.', riskScore: '2.0', monthlyCapacityPeso: '14000.00', byUserId: A.ana.id, byLabel: A.ana.label, at: t(3) };
    cl7.managerDecision = { decision: 'recommend', comments: 'Approved within ₱50,000 branch authority.', byUserId: A.mgr.id, byLabel: A.mgr.label, at: t(1) };
    act(cl7, 'loan_officer', 'created', A.lo, 'Working capital application.', t(5));
    act(cl7, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(5));
    act(cl7, 'credit_investigator', 'investigation_verified', A.inv, cl7.investigation.comments, t(4));
    act(cl7, 'credit_analyst', 'recommended', A.ana, cl7.evaluation.comments, t(3));
    act(cl7, 'branch_manager', 'manager_approved', A.mgr, cl7.managerDecision.comments, t(1), { level: 'manager', amountPeso: cl7.amountPeso, authorityLimitPeso: '50000.00' });

    // 11. Active cash loan with one installment paid.
    const cl8 = cash('CL-2026-008', 'Grace Ong', '40000.00', 12, 'Business expansion');
    cl8.status = 'active';
    cl8.createdAt = t(30); cl8.updatedAt = t(5);
    cl8.disbursedAt = t(20); cl8.disbursementMethod = 'gcash'; cl8.disbursementDestination = 'GCash ···0011';
    cl8.firstDueDate = t(-10);
    act(cl8, 'loan_officer', 'created', A.lo, 'Business expansion loan.', t(30));
    act(cl8, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(30));
    act(cl8, 'credit_investigator', 'investigation_verified', A.inv, 'Business and residence verified.', t(29));
    act(cl8, 'credit_analyst', 'recommended', A.ana, 'Recommend approval; capacity is sufficient.', t(28));
    act(cl8, 'branch_manager', 'manager_approved', A.mgr, 'Approved within branch authority.', t(25), { level: 'manager', amountPeso: cl8.amountPeso, authorityLimitPeso: '50000.00' });
    act(cl8, 'cashier', 'disbursed', A.csh, 'Disbursed to GCash wallet; borrower acknowledged receipt.', t(20));
    pay(cl8, 'installment', '4133.33', t(5), 'GCASH-INST-0001');

    // 12. Fully paid cash loan.
    const cl9 = cash('CL-2026-009', 'Noel Bautista', '15000.00', 3, 'Emergency expenses');
    cl9.status = 'paid';
    cl9.createdAt = t(120); cl9.updatedAt = t(30);
    cl9.disbursedAt = t(110); cl9.disbursementMethod = 'cash'; cl9.disbursementDestination = 'Branch cash release';
    cl9.firstDueDate = t(80);
    act(cl9, 'loan_officer', 'created', A.lo, 'Emergency loan.', t(120));
    act(cl9, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(120));
    act(cl9, 'credit_investigator', 'investigation_verified', A.inv, 'Verified.', t(119));
    act(cl9, 'credit_analyst', 'recommended', A.ana, 'Recommend approval.', t(118));
    act(cl9, 'branch_manager', 'manager_approved', A.mgr, 'Approved within branch authority.', t(115), { level: 'manager', amountPeso: cl9.amountPeso, authorityLimitPeso: '50000.00' });
    act(cl9, 'cashier', 'disbursed', A.csh, 'Released in branch cash.', t(110));
    pay(cl9, 'installment', '5300.00', t(80), 'CASH-INST-0001');
    pay(cl9, 'installment', '5300.00', t(50), 'CASH-INST-0002');
    pay(cl9, 'installment', '5300.00', t(20), 'CASH-INST-0003');

    // 13. Overdue cash loan.
    const cl10 = cash('CL-2026-010', 'Tess Cruz', '35000.00', 6, 'Home repair');
    cl10.status = 'overdue';
    cl10.createdAt = t(90); cl10.updatedAt = t(10);
    cl10.disbursedAt = t(80); cl10.disbursementMethod = 'bank'; cl10.disbursementDestination = 'BPI ···4421';
    cl10.firstDueDate = t(45);
    act(cl10, 'loan_officer', 'created', A.lo, 'Home repair loan.', t(90));
    act(cl10, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(90));
    act(cl10, 'credit_investigator', 'investigation_verified', A.inv, 'Verified.', t(89));
    act(cl10, 'credit_analyst', 'recommended', A.ana, 'Recommend approval.', t(88));
    act(cl10, 'branch_manager', 'manager_approved', A.mgr, 'Approved within branch authority.', t(85), { level: 'manager', amountPeso: cl10.amountPeso, authorityLimitPeso: '50000.00' });
    act(cl10, 'cashier', 'disbursed', A.csh, 'Disbursed to bank account.', t(80));
    pay(cl10, 'installment', '3000.00', t(40), 'BANK-INST-0001');
    act(cl10, 'collection_officer', 'payment_recorded', A.col, 'Partial payment received; two installments now past due.', t(10));

    // 14. Appliance released.
    const af4 = mk({
      reference: 'AF-2026-004', kind: 'item', borrowerName: 'Ivy Chan', amountPeso: '22400.00', months: 9,
      productName: 'LG Refrigerator', status: 'released', createdByUserId: A.lo.id, createdAt: t(30),
      items: [{ catalogItemId: 'item_lg_refrigerator', name: 'LG Refrigerator', cashPricePeso: '28000.00', downPaymentPeso: '5600.00', amountFinancedPeso: '22400.00' }],
    });
    af4.updatedAt = t(15);
    af4.downPaymentConfirmedAt = t(17); af4.downPaymentReference = 'DP-GCASH-0004';
    af4.releasedAt = t(15); af4.firstDueDate = t(-15);
    act(af4, 'loan_officer', 'created', A.lo, 'Refrigerator installment.', t(30));
    act(af4, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(30));
    act(af4, 'credit_investigator', 'investigation_verified', A.inv, 'Verified.', t(29));
    act(af4, 'credit_analyst', 'recommended', A.ana, 'Recommend approval.', t(28));
    act(af4, 'branch_manager', 'manager_approved', A.mgr, 'Approved within ₱30,000 branch authority.', t(25), { level: 'manager', amountPeso: af4.amountPeso, authorityLimitPeso: '30000.00' });
    act(af4, 'cashier', 'down_payment_confirmed', A.csh, '20% down payment received.', t(17));
    act(af4, 'cashier', 'released', A.csh, 'Unit released to borrower; delivery receipt signed.', t(15));
    pay(af4, 'down_payment', '5600.00', t(17), 'DP-GCASH-0004');
    pay(af4, 'installment', '2936.89', t(5), 'GCASH-INST-0004');

    // 15. Appliance overdue.
    const af5 = mk({
      reference: 'AF-2026-005', kind: 'item', borrowerName: 'Rico Diaz', amountPeso: '17600.00', months: 9,
      productName: 'Automatic Washing Machine', status: 'overdue', createdByUserId: A.lo.id, createdAt: t(100),
      items: [{ catalogItemId: 'item_auto_washer', name: 'Automatic Washing Machine', cashPricePeso: '22000.00', downPaymentPeso: '4400.00', amountFinancedPeso: '17600.00' }],
    });
    af5.updatedAt = t(20);
    af5.downPaymentConfirmedAt = t(95); af5.downPaymentReference = 'DP-CASH-0005';
    af5.releasedAt = t(93); af5.firstDueDate = t(50);
    act(af5, 'loan_officer', 'created', A.lo, 'Washing machine installment.', t(100));
    act(af5, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(100));
    act(af5, 'credit_investigator', 'investigation_verified', A.inv, 'Verified.', t(99));
    act(af5, 'credit_analyst', 'recommended', A.ana, 'Recommend approval.', t(98));
    act(af5, 'branch_manager', 'manager_approved', A.mgr, 'Approved within branch authority.', t(96), { level: 'manager', amountPeso: af5.amountPeso, authorityLimitPeso: '30000.00' });
    act(af5, 'cashier', 'down_payment_confirmed', A.csh, 'Down payment received in cash.', t(95));
    act(af5, 'cashier', 'released', A.csh, 'Unit released.', t(93));
    act(af5, 'collection_officer', 'payment_recorded', A.col, 'No installment received for two cycles; account escalated.', t(20));

    // 16. Newly submitted (awaiting investigation).
    const cl11 = cash('CL-2026-011', 'Rina Flores', '22000.00', 6, 'Tuition');
    cl11.status = 'submitted';
    cl11.createdAt = t(0); cl11.updatedAt = t(0);
    act(cl11, 'loan_officer', 'created', A.lo, 'Tuition loan application.', t(0));
    act(cl11, 'loan_officer', 'submitted', A.lo, 'Documents submitted; awaiting investigator assignment.', t(0));

    // 17. Analyst recommended (awaiting routing to approver).
    const af6 = mk({
      reference: 'AF-2026-006', kind: 'item', borrowerName: 'Carlo Reyes', amountPeso: '12000.00', months: 6,
      productName: 'Tablet', status: 'recommended', createdByUserId: A.lo.id, createdAt: t(2),
      items: [{ catalogItemId: 'item_tablet', name: 'Tablet', cashPricePeso: '15000.00', downPaymentPeso: '3000.00', amountFinancedPeso: '12000.00' }],
    });
    af6.updatedAt = t(0);
    af6.investigation = { decision: 'verified', comments: 'Verified.', byUserId: A.inv.id, byLabel: A.inv.label, at: t(1) };
    af6.evaluation = { decision: 'recommend', comments: 'Recommend approval at branch authority.', riskScore: '1.2', monthlyCapacityPeso: '15000.00', byUserId: A.ana.id, byLabel: A.ana.label, at: t(0) };
    act(af6, 'loan_officer', 'created', A.lo, 'Tablet installment.', t(2));
    act(af6, 'loan_officer', 'submitted', A.lo, 'Documents submitted.', t(2));
    act(af6, 'credit_investigator', 'investigation_verified', A.inv, af6.investigation.comments, t(1));
    act(af6, 'credit_analyst', 'recommended', A.ana, af6.evaluation.comments, t(0));
  }

  /**
   * SAMPLE operations data for every portal module: KYC documents, mirrored
   * loan applications / accounts / disbursements / payments, collection cases,
   * complaints and privacy requests for both sample entities.
   */
  private seedOperationsDemo(now: Date, secId: string, coopId: string): void {
    const t = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86_400_000);
    const isoDate = (d: Date) => d.toISOString().slice(0, 10);
    const addMonths = (d: Date, months: number) => new Date(d.getTime() + months * 30 * 86_400_000);
    const kycOfficerId = 'user_demo_kycofficer';
    const cashierId = 'user_demo_cashier';
    const collectorId = 'user_demo_collector';
    const adminId = 'user_admin_sample';

    // ---- Cooperative borrowers ----
    const coopBorrowers = [
      { id: 'person_lorenzo_santos', name: 'Lorenzo Santos', mobile: '+639181000001' },
      { id: 'person_corazon_dela_cruz', name: 'Corazon Dela Cruz', mobile: '+639181000002' },
      { id: 'person_ferdinand_uy', name: 'Ferdinand Uy', mobile: '+639181000003' },
    ];
    for (const b of coopBorrowers) {
      this.persons.push({ id: b.id, legalName: b.name, mobile: b.mobile, createdAt: now });
      this.accounts.push({ id: `acc_${b.id}`, entityId: coopId, personId: b.id, type: 'borrower', status: 'active', createdAt: now });
    }

    // ---- Cooperative workflow applications ----
    const coopApp = (input: Partial<WorkflowApplicationRecord> & {
      id: string; reference: string; borrowerPersonId: string; borrowerName: string; amountPeso: string;
      months: number; status: WorkflowStatus; createdAt: Date; updatedAt: Date;
    }): WorkflowApplicationRecord => {
      const app: WorkflowApplicationRecord = {
        entityId: coopId,
        branchId: 'BR-CEBU',
        kind: 'cash',
        productName: 'Personal Cash Loan',
        items: [],
        createdByUserId: adminId,
        revision: 1,
        payments: [],
        ...input,
      };
      this.workflowApplications.push(app);
      return app;
    };
    const coopAct = (app: WorkflowApplicationRecord, stage: string, action: WorkflowActionRecord['action'], actorLabel: string, at: Date, comments: string) => {
      this.workflowActions.push({
        id: this.nextId('wact'), applicationId: app.id, entityId: coopId, stage, action,
        actorUserId: adminId, actorLabel, actorRole: stage, comments, createdAt: at,
      });
    };

    const coop1 = coopApp({
      id: 'wfa_coop_cl_101', reference: 'CL-2026-101', borrowerPersonId: 'person_lorenzo_santos', borrowerName: 'Lorenzo Santos',
      borrowerMobile: '+639181000001', amountPeso: '30000.00', months: 6, status: 'active', createdAt: t(45), updatedAt: t(15),
      disbursedAt: t(30), disbursementMethod: 'cash', disbursementDestination: 'Coop cash release', firstDueDate: t(-5),
      investigation: { decision: 'verified', comments: 'Coop member since 2019; share capital and savings verified.', byUserId: adminId, byLabel: 'Elena Garcia', at: t(40) },
      evaluation: { decision: 'recommend', comments: 'Within capability; payroll deduction available.', riskScore: '2.0', monthlyCapacityPeso: '18000.00', byUserId: adminId, byLabel: 'Rafael Mendoza', at: t(38) },
      managerDecision: { decision: 'recommend', comments: 'Approved within branch authority.', byUserId: adminId, byLabel: 'Bianca Santos', at: t(35) },
      payments: [{
        id: 'wpay_coop_101_1', applicationId: 'wfa_coop_cl_101', kind: 'installment', amountPeso: '5600.00',
        reference: 'COOP-INST-0001', receiptNo: 'OR-DEMO-C101-1', method: 'cash', status: 'posted',
        recordedByUserId: cashierId, recordedByLabel: 'Jasmine Lim', paidAt: t(15),
      }],
    });
    coopAct(coop1, 'loan_officer', 'created', 'Paolo Reyes', t(45), 'Coop member cash loan.');
    coopAct(coop1, 'loan_officer', 'submitted', 'Paolo Reyes', t(45), 'Documents complete.');
    coopAct(coop1, 'credit_investigator', 'investigation_verified', 'Elena Garcia', t(40), coop1.investigation!.comments);
    coopAct(coop1, 'credit_analyst', 'recommended', 'Rafael Mendoza', t(38), coop1.evaluation!.comments);
    coopAct(coop1, 'branch_manager', 'manager_approved', 'Bianca Santos', t(35), 'Approved within branch authority.');
    coopAct(coop1, 'cashier', 'disbursed', 'Jasmine Lim', t(30), 'Released from coop cash.');
    coopAct(coop1, 'cashier', 'payment_recorded', 'Jasmine Lim', t(15), 'First installment received.');

    const coop2 = coopApp({
      id: 'wfa_coop_cl_102', reference: 'CL-2026-102', borrowerPersonId: 'person_corazon_dela_cruz', borrowerName: 'Corazon Dela Cruz',
      amountPeso: '25000.00', months: 9, status: 'pending_manager', createdAt: t(6), updatedAt: t(2),
      investigation: { decision: 'verified', comments: 'Residence and sari-sari store verified.', byUserId: adminId, byLabel: 'Elena Garcia', at: t(4) },
      evaluation: { decision: 'recommend', comments: 'Stable store income; recommend approval.', riskScore: '2.6', monthlyCapacityPeso: '12000.00', byUserId: adminId, byLabel: 'Rafael Mendoza', at: t(2) },
    });
    coopAct(coop2, 'loan_officer', 'created', 'Paolo Reyes', t(6), 'Small business capital.');
    coopAct(coop2, 'loan_officer', 'submitted', 'Paolo Reyes', t(6), 'Documents submitted.');
    coopAct(coop2, 'credit_investigator', 'investigation_verified', 'Elena Garcia', t(4), coop2.investigation!.comments);
    coopAct(coop2, 'credit_analyst', 'recommended', 'Rafael Mendoza', t(2), coop2.evaluation!.comments);

    const coop3 = coopApp({
      id: 'wfa_coop_af_103', reference: 'AF-2026-103', borrowerPersonId: 'person_ferdinand_uy', borrowerName: 'Ferdinand Uy',
      kind: 'item', productName: 'Samsung 55-inch Smart TV', amountPeso: '28000.00', months: 12, status: 'paid',
      createdAt: t(180), updatedAt: t(40), releasedAt: t(160), firstDueDate: t(130),
      items: [{ catalogItemId: 'item_samsung_tv_55', name: 'Samsung 55-inch Smart TV', cashPricePeso: '35000.00', downPaymentPeso: '7000.00', amountFinancedPeso: '28000.00' }],
      finalDecision: { decision: 'recommend', comments: 'Approved at final authority.', byUserId: adminId, byLabel: 'Camila Torres', at: t(165) },
      payments: [
        { id: 'wpay_coop_103_1', applicationId: 'wfa_coop_af_103', kind: 'installment', amountPeso: '2800.00', reference: 'COOP-INST-0103', receiptNo: 'OR-DEMO-C103-1', method: 'gcash', status: 'posted', recordedByUserId: cashierId, recordedByLabel: 'Jasmine Lim', paidAt: t(120) },
        { id: 'wpay_coop_103_2', applicationId: 'wfa_coop_af_103', kind: 'installment', amountPeso: '2800.00', reference: 'COOP-INST-0104', receiptNo: 'OR-DEMO-C103-2', method: 'gcash', status: 'posted', recordedByUserId: cashierId, recordedByLabel: 'Jasmine Lim', paidAt: t(90) },
        { id: 'wpay_coop_103_3', applicationId: 'wfa_coop_af_103', kind: 'installment', amountPeso: '2800.00', reference: 'COOP-INST-0105', receiptNo: 'OR-DEMO-C103-3', method: 'gcash', status: 'posted', recordedByUserId: cashierId, recordedByLabel: 'Jasmine Lim', paidAt: t(60) },
      ],
    });
    coopAct(coop3, 'cashier', 'released', 'Jasmine Lim', t(160), 'TV released to member.');
    coopAct(coop3, 'cashier', 'payment_recorded', 'Jasmine Lim', t(60), 'Installments received.');

    // Approval policy bands for the cooperative as well.
    this.approvalPolicies.push(
      { id: 'policy_coop_cash_manager', entityId: coopId, kind: 'cash', stage: 'manager', roleCode: 'branch_manager', minAmountPeso: '0.00', maxAmountPeso: '50000.00', active: true, note: 'SAMPLE: coop branch manager cash-loan authority', updatedAt: now },
      { id: 'policy_coop_cash_final', entityId: coopId, kind: 'cash', stage: 'final', roleCode: 'senior_approver', minAmountPeso: '50000.01', maxAmountPeso: '100000.00', active: true, note: 'SAMPLE: coop senior approver cash-loan authority', updatedAt: now },
      { id: 'policy_coop_item_manager', entityId: coopId, kind: 'item', stage: 'manager', roleCode: 'branch_manager', minAmountPeso: '0.00', maxAmountPeso: '30000.00', active: true, note: 'SAMPLE: coop branch manager installment authority', updatedAt: now },
      { id: 'policy_coop_item_final', entityId: coopId, kind: 'item', stage: 'final', roleCode: 'senior_approver', minAmountPeso: '30000.01', maxAmountPeso: '150000.00', active: true, note: 'SAMPLE: coop senior approver installment authority', updatedAt: now },
    );

    // ---- KYC documents (fictional SAMPLE files, no personal identity content) ----
    const addDoc = (input: {
      personId: string; entityId: string; docType: KycDocumentType; fileName: string; status: KycDocumentStatus;
      createdDaysAgo: number; reviewedDaysAgo?: number; reason?: string; remarks?: string; expiresDaysFromNow?: number;
    }) => {
      this.kycDocuments.push({
        id: this.nextId('doc'),
        entityId: input.entityId,
        personId: input.personId,
        docType: input.docType,
        fileName: input.fileName,
        contentType: 'application/pdf',
        sizeBytes: 150_000 + Math.floor(Math.random() * 50_000),
        contentHash: 'sample-document-hash',
        storageKey: `vault/demo/${input.fileName}`,
        status: input.status,
        rejectionReason: input.reason,
        remarks: input.remarks ?? 'SAMPLE document registered for the demonstration environment.',
        expiresAt: input.expiresDaysFromNow !== undefined ? new Date(now.getTime() + input.expiresDaysFromNow * 86_400_000) : undefined,
        reviewedByUserId: input.reviewedDaysAgo !== undefined ? kycOfficerId : undefined,
        reviewedAt: input.reviewedDaysAgo !== undefined ? t(input.reviewedDaysAgo) : undefined,
        createdAt: t(input.createdDaysAgo),
      });
    };
    // Pancho Madlangtuta (CL-2026-001, pending investigation)
    addDoc({ personId: 'person_pancho_madlangtuta', entityId: secId, docType: 'gov_id', fileName: 'sample-government-id.pdf', status: 'pending', createdDaysAgo: 2 });
    addDoc({ personId: 'person_pancho_madlangtuta', entityId: secId, docType: 'proof_of_income', fileName: 'sample-payslip-november.pdf', status: 'pending', createdDaysAgo: 2 });
    addDoc({ personId: 'person_pancho_madlangtuta', entityId: secId, docType: 'proof_of_address', fileName: 'sample-proof-of-billing.pdf', status: 'pending', createdDaysAgo: 2 });
    // Maria Cruz (CL-2026-002, pending manager)
    addDoc({ personId: 'person_maria_cruz', entityId: secId, docType: 'gov_id', fileName: 'sample-government-id.pdf', status: 'verified', createdDaysAgo: 5, reviewedDaysAgo: 4, expiresDaysFromNow: 400 });
    addDoc({ personId: 'person_maria_cruz', entityId: secId, docType: 'proof_of_income', fileName: 'sample-certificate-of-employment.pdf', status: 'verified', createdDaysAgo: 5, reviewedDaysAgo: 4 });
    addDoc({ personId: 'person_maria_cruz', entityId: secId, docType: 'proof_of_address', fileName: 'sample-proof-of-billing.pdf', status: 'pending', createdDaysAgo: 4 });
    // Juan Uno (CL-2026-003, pending final)
    addDoc({ personId: 'person_juan_uno', entityId: secId, docType: 'gov_id', fileName: 'sample-government-id.pdf', status: 'verified', createdDaysAgo: 7, reviewedDaysAgo: 6 });
    addDoc({ personId: 'person_juan_uno', entityId: secId, docType: 'proof_of_income', fileName: 'sample-bank-statement.pdf', status: 'rejected', createdDaysAgo: 7, reviewedDaysAgo: 5, reason: 'Scan is blurry and the statement period is incomplete. Please resubmit.' });
    // Ana Marie Ross (AF-2026-001)
    addDoc({ personId: 'person_ana_marie_ross', entityId: secId, docType: 'gov_id', fileName: 'sample-government-id.pdf', status: 'pending', createdDaysAgo: 3 });
    addDoc({ personId: 'person_ana_marie_ross', entityId: secId, docType: 'selfie', fileName: 'sample-selfie-verification.jpg', status: 'pending', createdDaysAgo: 3 });
    // Angela White (AF-2026-002, pending release)
    addDoc({ personId: 'person_angela_white', entityId: secId, docType: 'gov_id', fileName: 'sample-government-id.pdf', status: 'verified', createdDaysAgo: 8, reviewedDaysAgo: 7 });
    addDoc({ personId: 'person_angela_white', entityId: secId, docType: 'proof_of_income', fileName: 'sample-payslip-november.pdf', status: 'verified', createdDaysAgo: 8, reviewedDaysAgo: 7 });
    // Sophie Locke (AF-2026-003)
    addDoc({ personId: 'person_sophie_locke', entityId: secId, docType: 'gov_id', fileName: 'sample-government-id.pdf', status: 'pending', createdDaysAgo: 3 });
    // Rina Flores (CL-2026-011)
    addDoc({ personId: 'person_rina_flores', entityId: secId, docType: 'proof_of_income', fileName: 'sample-payslip-november.pdf', status: 'pending', createdDaysAgo: 1 });
    // Cooperative member
    addDoc({ personId: 'person_lorenzo_santos', entityId: coopId, docType: 'gov_id', fileName: 'sample-government-id.pdf', status: 'verified', createdDaysAgo: 45, reviewedDaysAgo: 44 });
    addDoc({ personId: 'person_lorenzo_santos', entityId: coopId, docType: 'proof_of_income', fileName: 'sample-payslip-november.pdf', status: 'pending', createdDaysAgo: 2 });

    // ---- Mirror workflow records into the legacy operational modules ----
    for (const app of this.workflowApplications) {
      for (const payment of app.payments) {
        payment.status = payment.status ?? 'posted';
        payment.receiptNo = payment.receiptNo ?? `OR-DEMO-${payment.reference.replace(/[^A-Z0-9]/gi, '').slice(-8).toUpperCase()}`;
      }
      const amount = Number(app.amountPeso);
      const rate = 2;
      const monthly = (amount * (1 + (rate / 100) * app.months)) / app.months;
      const productId = app.kind === 'cash' ? 'prod_salary_sec' : 'prod_item_sec';
      const termsVersionId = app.kind === 'cash' ? 'ver_salary_v1' : 'ver_item_v1';
      const approvedLike = ['approved', 'pending_release', 'pending_disbursement', 'active', 'released', 'paid', 'overdue'].includes(app.status);
      const legacyStatus: LoanApplicationStatus = app.status === 'rejected'
        ? 'rejected'
        : app.status === 'draft'
          ? 'draft'
          : approvedLike ? 'approved' : 'submitted';
      this.loanApplications.push({
        id: app.reference,
        entityId: app.entityId,
        personId: app.borrowerPersonId,
        createdByUserId: app.createdByUserId,
        productId,
        termsVersionId,
        amountPeso: app.amountPeso,
        months: app.months,
        purpose: app.purpose,
        status: legacyStatus,
        quoteSnapshot: {
          monthlyPaymentPeso: monthly.toFixed(2),
          totalPayablePeso: (monthly * app.months).toFixed(2),
          financeChargePeso: (monthly * app.months - amount).toFixed(2),
          eirMonthlyPercent: '2.10',
        },
        rejectionReason: app.rejectionReason,
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
      });
      if (!approvedLike) continue;

      const loanId = `LN-2026-${app.reference.slice(-3)}`;
      const principalDue = amount / app.months;
      const interestDue = (amount * rate) / 100;
      const firstDue = app.firstDueDate ?? t(-5);
      const schedule: ScheduleRowRecord[] = Array.from({ length: app.months }, (_, index) => ({
        index: index + 1,
        dueDate: isoDate(addMonths(firstDue, index)),
        principalDue: principalDue.toFixed(2),
        interestDue: interestDue.toFixed(2),
        feeDue: '0.00',
        totalDue: (principalDue + interestDue).toFixed(2),
      }));
      this.loanAccounts.push({
        id: loanId,
        entityId: app.entityId,
        applicationId: app.reference,
        personId: app.borrowerPersonId,
        productId,
        termsVersionId,
        disclosureId: `demo-disclosure-${app.reference}`,
        principalPeso: app.amountPeso,
        months: app.months,
        status: app.status === 'paid' ? 'paid' : 'active',
        schedule,
        disbursedAt: app.disbursedAt ?? app.releasedAt ?? t(30),
        createdAt: app.createdAt,
      });
      this.disbursements.push({
        id: `disb_${app.reference}`,
        entityId: app.entityId,
        kind: 'loan',
        loanAccountId: loanId,
        amountPeso: app.amountPeso,
        method: 'gcash',
        destinationMasked: 'GCash ···0000',
        providerRef: `DEMO-DISB-${app.reference}`,
        status: 'confirmed',
        initiatedByUserId: cashierId,
        confirmedByUserId: adminId,
        createdAt: app.disbursedAt ?? t(30),
        confirmedAt: app.disbursedAt ?? t(30),
      });

      const paidByRow = new Map<number, number>();
      for (const payment of app.payments.filter((row) => row.kind === 'installment' && row.status !== 'reversed')) {
        let remaining = Number(payment.amountPeso);
        const allocations: PaymentAllocationRecord[] = [];
        for (const row of schedule) {
          const rowTotal = Number(row.totalDue);
          const already = paidByRow.get(row.index) ?? 0;
          const open = rowTotal - already;
          if (open <= 0.005) continue;
          const take = Math.min(open, remaining);
          const ratio = take / rowTotal;
          allocations.push({
            scheduleIndex: row.index,
            principalPeso: (Number(row.principalDue) * ratio).toFixed(2),
            interestPeso: (Number(row.interestDue) * ratio).toFixed(2),
            feePeso: '0.00',
          });
          paidByRow.set(row.index, already + take);
          remaining -= take;
          if (remaining <= 0.005) break;
        }
        this.payments.push({
          id: this.nextId('pay'),
          entityId: app.entityId,
          loanAccountId: loanId,
          personId: app.borrowerPersonId,
          amountPeso: payment.amountPeso,
          channel: payment.method === 'gcash' ? 'gcash' : payment.method === 'maya' ? 'maya' : 'bank',
          providerRef: payment.receiptNo ?? payment.reference,
          idempotencyKey: `demo-${payment.reference}`,
          status: 'successful',
          allocations,
          createdAt: payment.paidAt,
          completedAt: payment.paidAt,
        });
      }

      const unpaid = schedule.find((row) => (paidByRow.get(row.index) ?? 0) < Number(row.totalDue) - 0.005);
      if (app.status === 'overdue' && unpaid) {
        const overdueDays = Math.floor((now.getTime() - new Date(`${unpaid.dueDate}T00:00:00`).getTime()) / 86_400_000);
        const bucket = overdueDays <= 30 ? '1-30' : overdueDays <= 60 ? '31-60' : overdueDays <= 90 ? '61-90' : '90+';
        const caseId = `case_${app.reference}`;
        this.collectionCases.push({
          id: caseId, entityId: app.entityId, loanAccountId: loanId, bucket,
          assignedToUserId: collectorId, status: 'open', createdAt: t(10),
        });
        this.collectionActivities.push(
          { id: this.nextId('act'), caseId, entityId: app.entityId, channel: 'sms', templateCode: 'overdue_notice', outcome: 'Overdue reminder sent to the borrower.', actorUserId: collectorId, createdAt: t(9) },
          { id: this.nextId('act'), caseId, entityId: app.entityId, channel: 'call', templateCode: 'payment_reminder', outcome: 'Borrower reached by phone; promised partial payment this week.', actorUserId: collectorId, createdAt: t(4) },
        );
        this.workflowCollectionActivities.push(
          { id: this.nextId('colact'), applicationId: app.id, entityId: app.entityId, channel: 'sms', outcome: 'Overdue notice sent using the approved template.', actorUserId: collectorId, actorLabel: 'Dennis Aquino', createdAt: t(9) },
          { id: this.nextId('colact'), applicationId: app.id, entityId: app.entityId, channel: 'call', outcome: 'Borrower reached; promised partial payment this week.', promiseDate: t(-3), promiseAmountPeso: '1500.00', actorUserId: collectorId, actorLabel: 'Dennis Aquino', createdAt: t(4) },
        );
      }
    }

    // ---- Complaints ----
    const complaint = (input: Partial<ComplaintRecord> & { id: string; entityId: string; personId: string; category: string; message: string; status: ComplaintStatus; receivedDaysAgo: number }) => {
      const receivedAt = t(input.receivedDaysAgo);
      this.complaints.push({
        id: input.id,
        entityId: input.entityId,
        personId: input.personId,
        category: input.category,
        message: input.message,
        status: input.status,
        suspendedCharges: input.suspendedCharges ?? false,
        receivedAt,
        ackDueAt: new Date(receivedAt.getTime() + 2 * 86_400_000),
        resolveDueAt: new Date(receivedAt.getTime() + 30 * 86_400_000),
        acknowledgedAt: input.status === 'received' ? undefined : new Date(receivedAt.getTime() + 86_400_000),
        resolvedAt: input.status === 'resolved' ? new Date(receivedAt.getTime() + 5 * 86_400_000) : undefined,
        resolutionNote: input.resolutionNote,
      });
    };
    complaint({ id: 'cmp_demo_001', entityId: secId, personId: 'person_maria_cruz', category: 'Payment Not Reflected', message: 'My GCash payment last week is not showing in my loan balance.', status: 'in_investigation', receivedDaysAgo: 4 });
    complaint({ id: 'cmp_demo_002', entityId: secId, personId: 'person_grace_ong', category: 'Incorrect Loan Computation', message: 'The amortization on my statement differs from the amount disclosed to me.', status: 'acknowledged', receivedDaysAgo: 6, suspendedCharges: true });
    complaint({ id: 'cmp_demo_003', entityId: secId, personId: 'person_tess_cruz', category: 'Collection Concern', message: 'I received a collection reminder for an account I already settled.', status: 'resolved', receivedDaysAgo: 20, resolutionNote: 'Payment was posted late by the provider; balance corrected and the borrower was informed.' });
    complaint({ id: 'cmp_demo_004', entityId: secId, personId: 'person_angela_white', category: 'Delayed Loan Release', message: 'My appliance release is delayed even after approval.', status: 'escalated', receivedDaysAgo: 3 });
    complaint({ id: 'cmp_demo_005', entityId: secId, personId: 'person_juan_uno', category: 'Data Privacy Concern', message: 'Someone from another branch discussed my application details.', status: 'received', receivedDaysAgo: 1 });
    complaint({ id: 'cmp_demo_006', entityId: coopId, personId: 'person_corazon_dela_cruz', category: 'Unauthorized Transaction', message: 'There is a collection entry I do not recognize on my coop loan.', status: 'acknowledged', receivedDaysAgo: 8 });
    complaint({ id: 'cmp_demo_007', entityId: secId, personId: 'person_ben_torres', category: 'Staff Conduct', message: 'Follow-up call was outside the approved contact hours.', status: 'resolved', receivedDaysAgo: 35, resolutionNote: 'Counseled the assigned collector; contact schedule updated.' });

    // ---- Privacy requests ----
    const privacy = (input: Partial<PrivacyRequestRecord> & { id: string; personId: string; type: PrivacyRequestType; status: PrivacyRequestStatus; receivedDaysAgo: number }) => {
      const receivedAt = t(input.receivedDaysAgo);
      this.privacyRequests.push({
        id: input.id,
        entityId: input.entityId ?? secId,
        personId: input.personId,
        requesterUserId: input.requesterUserId ?? 'user_borrower_sample',
        type: input.type,
        status: input.status,
        message: input.message,
        outcomeNote: input.outcomeNote,
        receivedAt,
        dueAt: new Date(receivedAt.getTime() + 15 * 86_400_000),
        acknowledgedAt: input.status === 'received' ? undefined : new Date(receivedAt.getTime() + 2 * 86_400_000),
        completedAt: input.status === 'completed' ? new Date(receivedAt.getTime() + 8 * 86_400_000) : undefined,
      });
    };
    privacy({ id: 'prv_demo_001', personId: 'person_maria_sample', type: 'access', status: 'completed', receivedDaysAgo: 20, outcomeNote: 'Data extract provided through the secure channel after identity verification.' });
    privacy({ id: 'prv_demo_002', personId: 'person_maria_cruz', type: 'rectification', status: 'acknowledged', receivedDaysAgo: 5, message: 'Mobile number on record is outdated.' });
    privacy({ id: 'prv_demo_003', personId: 'person_grace_ong', type: 'erasure', status: 'received', receivedDaysAgo: 1, message: 'Request to delete marketing contact details.' });
    privacy({ id: 'prv_demo_004', personId: 'person_lorenzo_santos', entityId: coopId, type: 'objection', status: 'in_progress', receivedDaysAgo: 9, message: 'Objection to processing for promotional messages.' });

    this.breachIncidents.push({
      id: 'brc_demo_001',
      entityId: secId,
      title: 'SAMPLE incident: misdirected collection email',
      summary: 'A reminder email was sent to an outdated borrower address. Contained the same day; no credential or financial data was exposed.',
      subjectsAffected: 1,
      detectedAt: t(5),
      steps: [
        { key: 'scope_determined', label: 'Breach contained and scope determined', completedAt: t(4) },
        { key: 'npc_notified', label: 'NPC notified via PDBNF (within 72 hours)' },
        { key: 'subjects_notified', label: 'Affected data subjects notified individually' },
        { key: 'full_report_submitted', label: 'Full report submitted to the NPC' },
        { key: 'asir_updated', label: 'Annual Security Incident Report updated' },
      ],
      createdByUserId: 'user_dpo_sample',
      createdAt: t(5),
    });
  }

  nextId(prefix: string): string {
    return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  }

  refreshExpiry(days: number): Date {
    return daysFromNow(days);
  }
}
