export interface Me {
  id: string;
  email?: string;
  mobile?: string;
  displayName: string;
  roles: string[];
  permissions: string[];
  entityIds: string[];
}

export interface Entity {
  id: string;
  legalName: string;
  type: string;
  status: string;
}

export interface LicenseDisplay {
  entityId: string;
  corporateName: string;
  regulator: string | null;
  secRegistrationNumber: string | null;
  cdaRegistrationNumber: string | null;
  certificateAuthorityNumber: string | null;
  licenseStatus: string;
  complaintsEmail: string | null;
  olpBrandNames: string[];
}

export interface ApprovalCheck {
  entityId: string;
  amountPeso: number;
  allowed: boolean;
  limitPeso: number | null;
  requiresCoApproval: boolean;
  reason: string;
}

export interface Product {
  id: string;
  entityId: string;
  code: string;
  name: string;
  kind: string;
  status: string;
}

export interface TermsVersion {
  id: string;
  productId: string;
  versionLabel: string;
  minAmountPeso: string;
  maxAmountPeso: string;
  allowedTermsMonths: number[];
  interestMethod: string;
  nominalMonthlyRatePercent: string;
  feePercent: string;
  latePenaltyMonthlyPercent: string;
  status: string;
}

export interface LoanApplication {
  id: string;
  entityId: string;
  personId: string;
  productId: string;
  amountPeso: string;
  months: number;
  purpose?: string;
  status: string;
  disclosureId?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface Disclosure {
  id: string;
  amountPeso: string;
  months: number;
  financeChargePeso: string;
  totalPayablePeso: string;
  nirMonthlyPercent: string;
  eirMonthlyPercent: string;
  acknowledgedAt?: string;
  schedule: Array<{ index: number; dueDate: string; principalDue: string; interestDue: string; feeDue: string; totalDue: string }>;
}

export interface KycDocument {
  id: string;
  entityId: string;
  docType: string;
  fileName: string;
  status: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  loanAccountId: string;
  amountPeso: string;
  channel: string;
  providerRef: string;
  status: string;
}

export interface Complaint {
  id: string;
  category: string;
  message: string;
  status: string;
  suspendedCharges: boolean;
  ackDueAt: string;
  resolveDueAt: string;
}

export interface PrivacyRequest {
  id: string;
  type: string;
  status: string;
  receivedAt: string;
  dueAt: string;
}

export interface BreachIncident {
  id: string;
  title: string;
  subjectsAffected: number;
  elapsedHours: number;
  notificationOverdue: boolean;
  steps: Array<{ key: string; label: string; completedAt?: string }>;
}

export interface LoanAccount {
  id: string;
  applicationId: string;
  principalPeso: string;
  months: number;
  status: string;
}

export interface Disbursement {
  id: string;
  kind: string;
  loanAccountId?: string;
  amountPeso: string;
  method: string;
  providerRef: string;
  status: string;
}

export interface CollectionCase {
  id: string;
  loanAccountId: string;
  bucket: string;
  status: string;
}

export interface CollectionActivity {
  id: string;
  channel: string;
  templateCode: string;
  outcome: string;
  createdAt: string;
}

export interface AdminUserAssignment {
  entityId: string;
  roleCode: string;
  roleName: string;
  employeeNo?: string;
  department?: string;
  jobTitle?: string;
  branchId?: string;
  status: string;
}

export interface AdminUser {
  id: string;
  username?: string;
  email?: string;
  mobile?: string;
  displayName: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  employeeNo?: string;
  kind: 'employee' | 'borrower';
  status: string;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  lastLoginAt?: string;
  lockedAt?: string;
  loginLockedUntil?: string;
  lockReason?: string;
  deactivatedAt?: string;
  createdAt: string;
  updatedAt?: string;
  entityIds: string[];
  roles: string[];
  assignments: AdminUserAssignment[];
}

export interface UserOptions {
  roles: Array<{ code: string; name: string }>;
  entities: Array<{ id: string; name: string; status: string }>;
  departments: string[];
  branches: Array<{ id: string; name: string }>;
}

export interface LoginHistoryRow {
  id: string;
  usernameAttempted: string;
  method: string;
  success: boolean;
  failureReason?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface UserSessionRow {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  absoluteExpiresAt?: string;
  revokedAt?: string;
  revokedReason?: string;
  ipAddress?: string;
  userAgent?: string;
  current: boolean;
}

export interface AuditRow {
  id: string;
  actorLabel: string;
  action: string;
  recordType: string;
  recordId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

// ---- RBAC / access (M2) ----

export interface AccessModuleInfo {
  key: string;
  name: string;
  description: string;
  actions: string[];
}

export interface AccessLevelInfo {
  value: string;
  label: string;
  description: string;
}

export interface AccessScopeInfo {
  value: string;
  label: string;
}

export interface AccessMatrixCell {
  level: string;
  scope: string;
  permissions: string[];
}

export interface AccessMatrixRow {
  roleId: string;
  roleCode: string;
  roleName: string;
  modules: Record<string, AccessMatrixCell>;
}

export interface AccessMatrix {
  modules: AccessModuleInfo[];
  levels: AccessLevelInfo[];
  scopes: AccessScopeInfo[];
  rows: AccessMatrixRow[];
}

export interface RoleRow {
  id: string;
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
  rank: number;
  status: string;
  userCount: number;
}

export interface AccessContext {
  user: {
    id: string;
    displayName: string;
    username?: string;
    email?: string;
    roles: string[];
    permissions: string[];
    entityIds: string[];
  };
  modules: Record<string, { level: string; scope: string; label: string }>;
  assignments: Array<{ roleId: string; roleCode: string; branchId?: string; department?: string }>;
}

export interface DemoUser {
  id: string;
  username: string;
  displayName: string;
  roleCode: string;
  roleName: string;
  department: string;
  jobTitle: string;
  branchId: string;
  demoPassword: string;
  sample: boolean;
}

export interface PolicyRow {
  id: string;
  entityId: string;
  kind: 'cash' | 'item';
  stage: 'manager' | 'final';
  roleCode: string;
  minAmountPeso: string;
  maxAmountPeso: string;
  active: boolean;
  note?: string;
  updatedAt?: string;
}

export interface PolicyList {
  policies: PolicyRow[];
  roles: RoleRow[];
}

// ---- Workflow (M4) ----

export interface WorkflowItem {
  catalogItemId?: string;
  name: string;
  cashPricePeso: string;
  downPaymentPeso: string;
  amountFinancedPeso: string;
}

export interface WorkflowDecision {
  decision: string;
  comments: string;
  riskScore?: string;
  monthlyCapacityPeso?: string;
  byUserId: string;
  byLabel: string;
  at: string;
}

export interface WorkflowApprovalInfo {
  amountPeso: string;
  managerLimitPeso: string;
  finalLimitPeso: string;
  withinManager: boolean;
  withinFinal: boolean;
  requiresFinal: boolean;
}

export interface WorkflowPaymentRow {
  id: string;
  kind: 'down_payment' | 'installment' | 'cash_loan';
  amountPeso: string;
  reference: string;
  method: string;
  recordedByLabel?: string;
  paidAt: string;
}

export interface WorkflowApplication {
  id: string;
  reference: string;
  entityId: string;
  branchId: string;
  kind: 'cash' | 'item';
  borrowerName: string;
  borrowerMobile?: string;
  borrowerEmail?: string;
  productName: string;
  purpose?: string;
  items: WorkflowItem[];
  amountPeso: string;
  months: number;
  status: string;
  statusLabel: string;
  revision: number;
  rejectionReason?: string;
  returnReason?: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  firstDueDate?: string;
  disbursedAt?: string;
  downPaymentConfirmedAt?: string;
  releasedAt?: string;
  investigation?: WorkflowDecision;
  evaluation?: WorkflowDecision;
  managerDecision?: WorkflowDecision;
  finalDecision?: WorkflowDecision;
  payments: WorkflowPaymentRow[];
  monthlyAmortizationPeso: string;
  totalPayablePeso: string;
  paidToDatePeso: string;
  balancePeso: string;
  downPaymentRequiredPeso: string;
  approval: WorkflowApprovalInfo;
}

export interface WorkflowActionRow {
  id: string;
  stage: string;
  action: string;
  actorLabel: string;
  actorRole?: string;
  comments?: string;
  level?: string;
  amountPeso?: string;
  authorityLimitPeso?: string;
  createdAt: string;
}

export interface WorkflowAvailableActions {
  submit: boolean;
  investigate: boolean;
  recommend: boolean;
  managerDecision: boolean;
  managerCanApprove: boolean;
  managerMustEndorse: boolean;
  finalDecision: boolean;
  finalWithinLimit: boolean;
  downPayment: boolean;
  release: boolean;
  disburse: boolean;
  recordPayment: boolean;
  approvalComplete: boolean;
  downPaymentConfirmed: boolean;
}

export interface WorkflowDetail {
  application: WorkflowApplication;
  timeline: WorkflowActionRow[];
  actions: WorkflowAvailableActions;
}

export interface WorkflowQueue {
  key: string;
  label: string;
  items: WorkflowApplication[];
}

export interface WorkflowOverview {
  user: {
    id: string;
    displayName: string;
    roles: string[];
    roleLabel: string;
    branchId: string;
  };
  summary: {
    pendingForMe: number;
    visibleApplications: number;
    activeAccounts: number;
    overdueAccounts: number;
    portfolioPeso: string;
  };
  queues: WorkflowQueue[];
  recent: WorkflowApplication[];
}

export interface WorkflowConfig {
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

export async function api<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    throw new Error(body.message ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export function downloadCsv(filename: string, rows: string[][]): void {
  const text = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
