export type AccessLevel =
  | 'none'
  | 'view'
  | 'create'
  | 'edit'
  | 'review'
  | 'recommend'
  | 'approve'
  | 'process'
  | 'manage'
  | 'full';

export type AccessScope = 'all' | 'branch' | 'own' | 'assigned' | 'pending';

export interface AccessModule {
  key: string;
  name: string;
  description: string;
  actions: string[];
}

/** Module catalogue used by the permission matrix and the API guards. */
export const ACCESS_MODULES: AccessModule[] = [
  { key: 'dashboard', name: 'Dashboard', description: 'Role-aware landing view', actions: ['view'] },
  { key: 'borrowers', name: 'Borrowers', description: 'Borrower registration and profiles', actions: ['view', 'create', 'edit', 'review'] },
  { key: 'applications', name: 'Loan Applications', description: 'Cash and installment applications', actions: ['view', 'create', 'edit'] },
  { key: 'investigation', name: 'Credit Investigation', description: 'Verification and findings', actions: ['view', 'review'] },
  { key: 'evaluation', name: 'Loan Evaluation', description: 'Affordability and recommendation', actions: ['view', 'recommend'] },
  { key: 'approval', name: 'Loan Approval', description: 'Manager and final approval', actions: ['view', 'approve', 'reject'] },
  { key: 'disbursement', name: 'Disbursement', description: 'Cash release and product release', actions: ['view', 'process'] },
  { key: 'payments', name: 'Payments', description: 'Down payments and installments', actions: ['view', 'process'] },
  { key: 'collections', name: 'Collections', description: 'Upcoming and overdue accounts', actions: ['view', 'manage'] },
  { key: 'reports', name: 'Reports', description: 'Operational and portfolio reports', actions: ['view', 'export'] },
  { key: 'users', name: 'User Management', description: 'Employee accounts and roles', actions: ['view', 'manage'] },
  { key: 'settings', name: 'System Settings', description: 'Approval policy and configuration', actions: ['view', 'manage'] },
  { key: 'audit', name: 'Audit Trail', description: 'Approval and user activity records', actions: ['view', 'export'] },
];

export const ACCESS_LEVELS: Array<{ value: AccessLevel; label: string; description: string }> = [
  { value: 'none', label: 'No access', description: 'No module access' },
  { value: 'view', label: 'View', description: 'Read records in scope' },
  { value: 'create', label: 'Create', description: 'View and create' },
  { value: 'edit', label: 'Create/Edit', description: 'View, create and edit' },
  { value: 'review', label: 'Review/Verify', description: 'View and record review findings' },
  { value: 'recommend', label: 'Recommend', description: 'View and recommend a decision' },
  { value: 'approve', label: 'Approve', description: 'View, approve and reject' },
  { value: 'process', label: 'Process', description: 'View and process transactions' },
  { value: 'manage', label: 'Manage', description: 'View, create, edit, process, manage and export' },
  { value: 'full', label: 'Full access', description: 'Every action in the module' },
];

const LEVEL_ACTIONS: Record<AccessLevel, string[]> = {
  none: [],
  view: ['view'],
  create: ['view', 'create'],
  edit: ['view', 'create', 'edit'],
  review: ['view', 'review'],
  recommend: ['view', 'recommend'],
  approve: ['view', 'approve', 'reject'],
  process: ['view', 'process'],
  manage: ['view', 'create', 'edit', 'process', 'manage', 'export'],
  full: ['view', 'create', 'edit', 'review', 'recommend', 'approve', 'reject', 'process', 'manage', 'export'],
};

export function levelActions(level: AccessLevel): string[] {
  return LEVEL_ACTIONS[level] ?? [];
}

export function permissionCodesForLevel(moduleKey: string, level: AccessLevel): string[] {
  const module = ACCESS_MODULES.find((row) => row.key === moduleKey);
  if (!module) return [];
  return levelActions(level)
    .filter((action) => module.actions.includes(action))
    .map((action) => `${moduleKey}:${action}`);
}

export function scopeLabel(scope: AccessScope): string {
  if (scope === 'branch') return 'Branch';
  if (scope === 'own') return 'Own';
  if (scope === 'assigned') return 'Assigned';
  if (scope === 'pending') return 'Pending';
  return 'All';
}
