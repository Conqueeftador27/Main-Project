import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  api, AdminUser, AdminUserAssignment, ApprovalCheck, BreachIncident, Complaint, Disclosure, downloadCsv, Entity,
  CollectionActivity, CollectionCase, Disbursement, KycDocument, LicenseDisplay, LoanAccount, LoanApplication, LoginHistoryRow, Me, Payment, PrivacyRequest, Product, TermsVersion, UserOptions, UserSessionRow, AuditRow,
} from './api';
import AccessScreens from './access-screens';
import WorkflowScreens from './workflow-screens';
import { CollectionsScreen, DashboardScreen, DemoSettingsScreen, KycScreen, LoansScreen, PaymentsScreen, ReportsScreen } from './demo-screens';
import { NavIcon } from './icons';

interface LoginResponse {
  accessToken?: string;
  requiresMfa?: boolean;
  mfaToken?: string;
  user?: Me;
}

type Section = 'dashboard' | 'applications' | 'kyc' | 'loans' | 'payments' | 'collections' | 'complaints' | 'privacy' | 'reports' | 'users' | 'settings' | 'access' | 'workflow' | 'audit';

const peso = (v: string | number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 }).format(Number(v));
const when = (value?: string) =>
  value ? new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const compact = (value: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== '' && entry !== null && entry !== undefined));

export default function App() {
  const [email, setEmail] = useState('admin@example.com');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [token, setToken] = useState('');
  const [me, setMe] = useState<Me | null>(null);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [display, setDisplay] = useState<LicenseDisplay | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<Section>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return window.localStorage.getItem('sidebar-collapsed') === '1'; } catch { return false; }
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try { window.localStorage.setItem('sidebar-collapsed', next ? '1' : '0'); } catch { /* storage unavailable */ }
      return next;
    });
  };

  const [apps, setApps] = useState<LoanApplication[]>([]);
  const [selectedApp, setSelectedApp] = useState<LoanApplication | null>(null);
  const [disclosure, setDisclosure] = useState<Disclosure | null>(null);
  const [coApprover, setCoApprover] = useState('');
  const [rejectReason, setRejectReason] = useState('Insufficient capacity (SAMPLE)');
  const [docs, setDocs] = useState<KycDocument[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [privacyReqs, setPrivacyReqs] = useState<PrivacyRequest[]>([]);
  const [breaches, setBreaches] = useState<BreachIncident[]>([]);
  const [stats, setStats] = useState<{ totalReceived: number; overdueAcknowledgement: number; overdueResolution: number; byCategory: Array<{ category: string; received: number; resolved: number }> } | null>(null);
  const [aging, setAging] = useState<Array<{ bucket: string; amountPeso: string }>>([]);
  const [amount, setAmount] = useState('200000');
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [userOptions, setUserOptions] = useState<UserOptions | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [userKindFilter, setUserKindFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [userTab, setUserTab] = useState<'profile' | 'roles' | 'sessions' | 'logins' | 'activity'>('profile');
  const [loginHistory, setLoginHistory] = useState<LoginHistoryRow[]>([]);
  const [userSessions, setUserSessions] = useState<UserSessionRow[]>([]);
  const [userActivity, setUserActivity] = useState<AuditRow[]>([]);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [tempPassword, setTempPassword] = useState('');
  const [lockReason, setLockReason] = useState('Security review (SAMPLE)');
  const [newUser, setNewUser] = useState({
    username: '', password: '', firstName: '', middleName: '', lastName: '', email: '', mobile: '',
    employeeNo: '', roleCode: '', entityId: '', department: '', jobTitle: '', branchId: '',
  });
  const [editUser, setEditUser] = useState({
    firstName: '', middleName: '', lastName: '', email: '', mobile: '', employeeNo: '',
    department: '', jobTitle: '', branchId: '',
  });
  const [assignments, setAssignments] = useState<AdminUserAssignment[]>([]);
  const [check, setCheck] = useState<ApprovalCheck | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [versions, setVersions] = useState<TermsVersion[]>([]);
  const [pricingProductId, setPricingProductId] = useState('');
  const [newProductCode, setNewProductCode] = useState('new_product_sample');
  const [newProductName, setNewProductName] = useState('New Product (SAMPLE)');
  const [newProductKind, setNewProductKind] = useState('cash');
  const [verLabel, setVerLabel] = useState('SAMPLE v2');
  const [verMin, setVerMin] = useState('5000');
  const [verMax, setVerMax] = useState('50000');
  const [verTerms, setVerTerms] = useState('3,6,9,12');
  const [verMethod, setVerMethod] = useState('outstanding_balance');
  const [verRate, setVerRate] = useState('2.00');
  const [verFee, setVerFee] = useState('1.00');
  const [verLate, setVerLate] = useState('5.00');
  const [loans, setLoans] = useState<LoanAccount[]>([]);
  const [disbursements, setDisbursements] = useState<Disbursement[]>([]);
  const [bookAppId, setBookAppId] = useState('');
  const [bookMethod, setBookMethod] = useState('gcash');
  const [bookDest, setBookDest] = useState('GCash ···0142');
  const [cases, setCases] = useState<CollectionCase[]>([]);
  const [caseLoanId, setCaseLoanId] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [activities, setActivities] = useState<CollectionActivity[]>([]);
  const [actChannel, setActChannel] = useState('sms');
  const [actTemplate, setActTemplate] = useState('payment_reminder');
  const [actOutcome, setActOutcome] = useState('Borrower confirmed payment date (SAMPLE)');
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [auditQuery, setAuditQuery] = useState('');

  const fail = (err: unknown) => setError(err instanceof Error ? err.message : 'Request failed');

  const refreshSection = useCallback(async (sec: Section, tk: string) => {
    try {
      if (sec === 'dashboard' || sec === 'applications') {
        setApps(await api<LoanApplication[]>('/api/v1/applications', undefined, tk));
      }
      if (sec === 'dashboard' || sec === 'kyc') {
        setDocs(await api<KycDocument[]>('/api/v1/identity/documents/queue', undefined, tk));
      }
      if (sec === 'dashboard' || sec === 'payments') {
        setPayments(await api<Payment[]>('/api/v1/payments', undefined, tk));
      }
      if (sec === 'dashboard' || sec === 'complaints') {
        setComplaints(await api<Complaint[]>('/api/v1/complaints', undefined, tk));
      }
      if (sec === 'loans') {
        setLoans(await api<LoanAccount[]>('/api/v1/loans', undefined, tk));
        setDisbursements(await api<Disbursement[]>('/api/v1/loans/disbursements', undefined, tk));
      }
      if (sec === 'collections') {
        setCases(await api<CollectionCase[]>('/api/v1/collections/cases', undefined, tk));
      }
      if (sec === 'privacy') {
        setPrivacyReqs(await api<PrivacyRequest[]>('/api/v1/admin/privacy-requests', undefined, tk));
        setBreaches(await api<BreachIncident[]>('/api/v1/admin/breach-incidents', undefined, tk));
      }
      if (sec === 'users') {
        const [users, options] = await Promise.all([
          api<AdminUser[]>('/api/v1/admin/users', undefined, tk),
          api<UserOptions>('/api/v1/admin/users/options', undefined, tk),
        ]);
        setAdminUsers(users);
        setUserOptions(options);
        setNewUser((prev) => ({
          ...prev,
          roleCode: prev.roleCode || options.roles.find((role) => role.code === 'loan_officer')?.code || options.roles[0]?.code || '',
          entityId: prev.entityId || options.entities[0]?.id || '',
          department: prev.department || options.departments[0] || '',
        }));
      }
      if (sec === 'settings') {
        const prods = await api<Product[]>('/api/v1/pricing/products', undefined, tk);
        setProducts(prods);
        setPricingProductId((prev) => prev || prods[0]?.id || '');
      }
      if (sec === 'reports') {
        const s = await api<typeof stats>('/api/v1/reports/complaint-statistics', undefined, tk);
        setStats(s);
        const a = await api<{ rows: Array<{ bucket: string; amountPeso: string }> }>('/api/v1/reports/aging', undefined, tk);
        setAging(a.rows);
      }
      if (sec === 'audit') {
        setAuditRows(await api<AuditRow[]>('/api/v1/audit-logs?limit=200', undefined, tk));
      }
    } catch (err) {
      fail(err);
    }
  }, []);

  useEffect(() => {
    if (token) void refreshSection(section, token);
  }, [section, token, refreshSection]);

  useEffect(() => {
    if (!token || section !== 'settings' || !pricingProductId) return;
    void api<TermsVersion[]>(`/api/v1/pricing/products/${pricingProductId}/versions`, undefined, token)
      .then(setVersions)
      .catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, token, pricingProductId]);

  async function reloadPricing() {
    const prods = await api<Product[]>('/api/v1/pricing/products', undefined, token);
    setProducts(prods);
    if (pricingProductId) {
      setVersions(await api<TermsVersion[]>(`/api/v1/pricing/products/${pricingProductId}/versions`, undefined, token));
    }
  }

  async function onCreateProduct() {
    setError('');
    try {
      const entityId = entities[0]?.id;
      if (!entityId) throw new Error('No entity in scope.');
      const created = await api<Product>('/api/v1/pricing/products', {
        method: 'POST',
        body: JSON.stringify({ entityId, code: newProductCode, name: newProductName, kind: newProductKind }),
      }, token);
      setPricingProductId(created.id);
      await reloadPricing();
    } catch (err) {
      fail(err);
    }
  }

  async function onCreateVersion() {
    setError('');
    try {
      await api(`/api/v1/pricing/products/${pricingProductId}/versions`, {
        method: 'POST',
        body: JSON.stringify({
          versionLabel: verLabel,
          minAmountPeso: Number(verMin),
          maxAmountPeso: Number(verMax),
          allowedTermsMonths: verTerms.split(',').map((t) => Number(t.trim())).filter((t) => Number.isInteger(t) && t > 0),
          interestMethod: verMethod,
          nominalMonthlyRatePercent: Number(verRate),
          feePercent: Number(verFee),
          latePenaltyMonthlyPercent: Number(verLate),
        }),
      }, token);
      await reloadPricing();
    } catch (err) {
      fail(err);
    }
  }

  async function onActivateVersion(versionId: string) {
    setError('');
    try {
      await api(`/api/v1/pricing/products/${pricingProductId}/versions/${versionId}/activate`, { method: 'POST', body: '{}' }, token);
      await reloadPricing();
    } catch (err) {
      fail(err);
    }
  }

  useEffect(() => {
    if (!token || section !== 'collections' || !selectedCaseId) return;
    void api<CollectionActivity[]>(`/api/v1/collections/cases/${selectedCaseId}/activities`, undefined, token)
      .then(setActivities)
      .catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, token, selectedCaseId]);

  async function onBookLoan() {
    setError('');
    try {
      await api('/api/v1/loans/book', {
        method: 'POST',
        body: JSON.stringify({ applicationId: bookAppId, method: bookMethod, destinationMasked: bookDest }),
      }, token);
      await refreshSection('loans', token);
    } catch (err) {
      fail(err);
    }
  }

  async function onConfirmDisbursement(id: string) {
    setError('');
    try {
      await api(`/api/v1/loans/disbursements/${id}/confirm`, { method: 'POST', body: '{}' }, token);
      await refreshSection('loans', token);
    } catch (err) {
      fail(err);
    }
  }

  async function onCreateCase() {
    setError('');
    try {
      const created = await api<CollectionCase>('/api/v1/collections/cases', {
        method: 'POST',
        body: JSON.stringify({ loanAccountId: caseLoanId }),
      }, token);
      setSelectedCaseId(created.id);
      await refreshSection('collections', token);
    } catch (err) {
      fail(err);
    }
  }

  async function onLogActivity() {
    setError('');
    try {
      await api(`/api/v1/collections/cases/${selectedCaseId}/activities`, {
        method: 'POST',
        body: JSON.stringify({ channel: actChannel, templateCode: actTemplate, outcome: actOutcome }),
      }, token);
      setActivities(await api<CollectionActivity[]>(`/api/v1/collections/cases/${selectedCaseId}/activities`, undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function loadAll(accessToken: string) {
    const meRes = await api<Me>('/api/v1/auth/me', undefined, accessToken);
    setMe(meRes);
    const ents = await api<Entity[]>('/api/v1/entities', undefined, accessToken);
    setEntities(ents);
    if (ents[0]) {
      setDisplay(await api<LicenseDisplay>(`/api/v1/entities/${ents[0].id}/license-display`, undefined, accessToken));
    }
  }

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api<LoginResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ usernameOrEmail: email, password }),
      });
      if (res.requiresMfa && res.mfaToken) {
        setMfaToken(res.mfaToken);
        return;
      }
      if (!res.accessToken) throw new Error('Login did not return a token.');
      setToken(res.accessToken);
      await loadAll(res.accessToken);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function onMfa(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api<LoginResponse>('/api/v1/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({ mfaToken, code: mfaCode }),
      });
      if (!res.accessToken) throw new Error('MFA verification did not return a token.');
      setToken(res.accessToken);
      setMfaToken('');
      await loadAll(res.accessToken);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function onDemoAuthed(t: string) {
    setToken(t);
    await loadAll(t);
  }

  async function onLogout() {
    try {
      await api('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({}) }, token);
    } catch { /* session may already be expired */ }
    setToken('');
    setMe(null);
    setEntities([]);
    setDisplay(null);
    setSelectedApp(null);
    setDisclosure(null);
  }

  async function openApplication(app: LoanApplication) {
    setError('');
    try {
      const full = await api<LoanApplication>(`/api/v1/applications/${app.id}`, undefined, token);
      setSelectedApp(full);
      setDisclosure(full.disclosureId ? await api<Disclosure>(`/api/v1/pricing/disclosures/${full.disclosureId}`, undefined, token) : null);
    } catch (err) {
      fail(err);
    }
  }

  async function actOnApplication(path: string, body?: unknown) {
    if (!selectedApp) return;
    setError('');
    try {
      const updated = await api<LoanApplication>(`/api/v1/applications/${selectedApp.id}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body ?? {}),
      }, token);
      setSelectedApp(updated);
      await refreshSection('applications', token);
    } catch (err) {
      fail(err);
    }
  }

  async function onCheck() {
    if (!entities[0]) return;
    setError('');
    try {
      setCheck(await api<ApprovalCheck>(`/api/v1/entities/${entities[0].id}/approval-check`, {
        method: 'POST',
        body: JSON.stringify({ amountPeso: Number(amount) }),
      }, token));
    } catch (err) {
      fail(err);
    }
  }

  async function loadUserDetail(id: string) {
    const [history, sessions, activity] = await Promise.all([
      api<LoginHistoryRow[]>(`/api/v1/admin/users/${id}/login-history`, undefined, token),
      api<UserSessionRow[]>(`/api/v1/admin/users/${id}/sessions`, undefined, token),
      api<AuditRow[]>(`/api/v1/admin/users/${id}/activity`, undefined, token),
    ]);
    setLoginHistory(history);
    setUserSessions(sessions);
    setUserActivity(activity);
  }

  async function openUser(user: AdminUser) {
    setError('');
    setSelectedUser(user);
    setUserTab('profile');
    setTempPassword('');
    setEditUser({
      firstName: user.firstName ?? '',
      middleName: user.middleName ?? '',
      lastName: user.lastName ?? '',
      email: user.email ?? '',
      mobile: user.mobile ?? '',
      employeeNo: user.employeeNo ?? '',
      department: user.assignments[0]?.department ?? '',
      jobTitle: user.assignments[0]?.jobTitle ?? '',
      branchId: user.assignments[0]?.branchId ?? '',
    });
    setAssignments(user.assignments.map((row) => ({ ...row })));
    try {
      await loadUserDetail(user.id);
    } catch (err) {
      fail(err);
    }
  }

  async function reloadUser(id: string) {
    const fresh = await api<AdminUser>(`/api/v1/admin/users/${id}`, undefined, token);
    setSelectedUser(fresh);
    setAssignments(fresh.assignments.map((row) => ({ ...row })));
    await loadUserDetail(id);
  }

  async function onCreateUser(e: FormEvent) {
    e.preventDefault();
    setError('');
    setCreateBusy(true);
    try {
      const created = await api<AdminUser>('/api/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify(compact(newUser)),
      }, token);
      setShowCreateUser(false);
      setNewUser((prev) => ({
        ...prev, username: '', password: '', firstName: '', middleName: '', lastName: '', email: '', mobile: '', employeeNo: '',
        jobTitle: '', branchId: '',
      }));
      await refreshSection('users', token);
      await openUser(created);
    } catch (err) {
      fail(err);
    } finally {
      setCreateBusy(false);
    }
  }

  async function onSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    setError('');
    try {
      const updated = await api<AdminUser>(`/api/v1/admin/users/${selectedUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify(compact(editUser)),
      }, token);
      setSelectedUser(updated);
      await refreshSection('users', token);
    } catch (err) {
      fail(err);
    }
  }

  async function onSaveAssignments(e: FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    setError('');
    try {
      await api<AdminUser>(`/api/v1/admin/users/${selectedUser.id}/assignments`, {
        method: 'PUT',
        body: JSON.stringify({
          assignments: assignments.map((row) => ({
            entityId: row.entityId,
            roleCode: row.roleCode,
            employeeNo: row.employeeNo,
            department: row.department,
            jobTitle: row.jobTitle,
            branchId: row.branchId,
          })),
        }),
      }, token);
      await refreshSection('users', token);
      await reloadUser(selectedUser.id);
    } catch (err) {
      fail(err);
    }
  }

  async function onUserStatus(status: 'active' | 'suspended' | 'deactivated') {
    if (!selectedUser) return;
    setError('');
    try {
      await api<AdminUser>(`/api/v1/admin/users/${selectedUser.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, reason: 'Changed from admin portal (SAMPLE)' }),
      }, token);
      await refreshSection('users', token);
      await reloadUser(selectedUser.id);
    } catch (err) {
      fail(err);
    }
  }

  async function onLockUser(lock: boolean) {
    if (!selectedUser) return;
    setError('');
    try {
      await api<AdminUser>(`/api/v1/admin/users/${selectedUser.id}/${lock ? 'lock' : 'unlock'}`, {
        method: 'POST',
        body: JSON.stringify(lock ? { reason: lockReason } : {}),
      }, token);
      await refreshSection('users', token);
      await reloadUser(selectedUser.id);
    } catch (err) {
      fail(err);
    }
  }

  async function onResetUserPassword() {
    if (!selectedUser) return;
    setError('');
    setTempPassword('');
    try {
      const result = await api<{ temporaryPassword: string }>(`/api/v1/admin/users/${selectedUser.id}/password-reset`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Admin portal reset (SAMPLE)' }),
      }, token);
      setTempPassword(result.temporaryPassword);
      await reloadUser(selectedUser.id);
    } catch (err) {
      fail(err);
    }
  }

  async function onRevokeSession(sessionId: string) {
    if (!selectedUser) return;
    setError('');
    try {
      await api(`/api/v1/admin/users/${selectedUser.id}/sessions/${sessionId}`, { method: 'DELETE' }, token);
      await reloadUser(selectedUser.id);
    } catch (err) {
      fail(err);
    }
  }

  const entityName = (id: string) => userOptions?.entities.find((entity) => entity.id === id)?.name ?? id;
  const visibleUsers = adminUsers.filter((user) => {
    if (userKindFilter && user.kind !== userKindFilter) return false;
    if (userStatusFilter && user.status !== userStatusFilter) return false;
    const q = userQuery.trim().toLowerCase();
    if (!q) return true;
    return [user.displayName, user.username, user.email, user.employeeNo, user.mobile]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLowerCase().includes(q));
  });

  const nav: Array<[Section, string]> = [
    ['dashboard', 'Dashboard'],
    ['applications', 'Applications'],
    ['kyc', 'KYC Documents'],
    ['loans', 'Loans'],
    ['payments', 'Payments'],
    ['collections', 'Collections'],
    ['complaints', 'Complaints'],
    ['privacy', 'Privacy'],
    ['reports', 'Reports'],
    ['users', 'Users'],
    ['settings', 'Settings'],
    ['access', 'Access Control'],
    ['workflow', 'Workflow'],
    ['audit', 'Audit Trail'],
  ];

  if (!token) {
    return (
      <div className="wrap">
        <header className="topbar">
          <span className="brand"><span className="mark">M</span> Marketplace Lending — Admin</span>
          <span className="tag">SAMPLE portal · sandbox API</span>
        </header>

        {error ? <p className="error" role="alert">{error}</p> : null}

        <section className="card" style={{ maxWidth: 460 }}>
          <h2>Staff sign-in (sandbox)</h2>
          <p className="small">Seed admin: username <strong>admin</strong> or admin@example.com — password from SEED_ADMIN_PASSWORD (default Admin123!). Staff MFA challenges appear here once enabled via the API.</p>
          <form onSubmit={onLogin}>
            <label>Username or email <input type="text" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
            <label>Password <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
          {mfaToken ? (
            <form onSubmit={onMfa} style={{ marginTop: '1rem' }}>
              <label>MFA code (6 digits) <input inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} required /></label>
              <button className="btn btn-primary" type="submit" disabled={busy}>Verify MFA</button>
            </form>
          ) : null}
        </section>
      </div>
    );
  }

  const currentSectionLabel = nav.find(([id]) => id === section)?.[1] ?? 'Dashboard';

  return (
    <div className={sidebarCollapsed ? 'app-shell is-collapsed' : 'app-shell'}>
      <aside className={mobileNavOpen ? 'sidebar is-open' : 'sidebar'} aria-label="Primary navigation">
        <div className="sidebar-head">
          <span className="mark" aria-hidden="true">M</span>
          <span className="sidebar-brand">
            <strong>Marketplace Lending</strong>
            <span className="small">Admin Portal · SAMPLE</span>
          </span>
          <button className="icon-btn sidebar-close" type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}>×</button>
        </div>
        <nav className="sidebar-nav" aria-label="Admin sections">
          {nav.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={section === id ? 'side-link is-active' : 'side-link'}
              aria-current={section === id ? 'page' : undefined}
              title={label}
              onClick={() => { setSection(id); setMobileNavOpen(false); }}
            >
              <span className="side-icon"><NavIcon name={id} /></span>
              <span className="side-label">{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="side-user">
            <span className="avatar" aria-hidden="true">{me?.displayName?.slice(0, 1) ?? 'U'}</span>
            <span className="side-user-text">
              <strong>{me?.displayName}</strong>
              <span className="small">{me?.roles.join(', ')}</span>
            </span>
          </div>
          <button className="side-link" type="button" onClick={onLogout}>
            <span className="side-icon"><NavIcon name="logout" /></span>
            <span className="side-label">Sign out</span>
          </button>
        </div>
      </aside>
      {mobileNavOpen ? <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} /> : null}
      <main className="content">
        <header className="content-topbar">
          <button className="icon-btn hamburger" type="button" aria-label="Open navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)}>☰</button>
          <button className="icon-btn collapse-btn" type="button" aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!sidebarCollapsed} onClick={toggleSidebar}>{sidebarCollapsed ? '»' : '«'}</button>
          <div className="content-title">
            <h1>{currentSectionLabel}</h1>
            <p className="small">{me?.displayName} · {me?.roles.join(', ')} · Entities: {me?.entityIds.join(', ')}</p>
          </div>
          <span className="tag">SAMPLE portal · sandbox API</span>
        </header>
        {error ? <p className="error" role="alert" style={{ margin: '.5rem 1.1rem 0' }}>{error}</p> : null}
        <div className="content-body">
          {section === 'access' && <AccessScreens token={token} onAuthed={onDemoAuthed} />}

          {section === 'workflow' && <WorkflowScreens token={token} onAuthed={onDemoAuthed} />}

          {section === 'audit' && (
            <section className="card">
              <h2>Audit Trail (append-only, SAMPLE)</h2>
              <p className="small">Every approval, disbursement, payment and access change is recorded with actor, action, record and request metadata. Entries cannot be edited or deleted through the API.</p>
              <label>Filter <input value={auditQuery} onChange={(e) => setAuditQuery(e.target.value)} placeholder="action, actor, record type or id" /></label>
              {auditRows.length === 0 ? <p className="small">No audit entries visible for your role (requires audit:read).</p> : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>When</th><th>Actor</th><th>Action</th><th>Record</th><th>Details</th></tr>
                    </thead>
                    <tbody>
                      {auditRows
                        .filter((row) => {
                          const q = auditQuery.trim().toLowerCase();
                          if (!q) return true;
                          return [row.action, row.actorLabel, row.recordType, row.recordId ?? '', JSON.stringify(row.metadata ?? {})]
                            .some((value) => value.toLowerCase().includes(q));
                        })
                        .map((row) => (
                          <tr key={row.id}>
                            <td>{when(row.createdAt)}</td>
                            <td>{row.actorLabel}</td>
                            <td><strong>{row.action}</strong></td>
                            <td>{row.recordType}{row.recordId ? ` · ${row.recordId}` : ''}</td>
                            <td className="small">{row.metadata ? JSON.stringify(row.metadata) : '—'}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
              <button className="btn btn-ghost" type="button" onClick={() => downloadCsv('audit-trail-sample.csv', [['When', 'Actor', 'Action', 'Record type', 'Record id'], ...auditRows.map((row) => [row.createdAt, row.actorLabel, row.action, row.recordType, row.recordId ?? ''])])}>Download CSV</button>
            </section>
          )}

          {section === 'dashboard' && (
            <DashboardScreen token={token} />
          )}

          {section === 'applications' && (
            <div className="grid">
              <section className="card">
                <h2>Applications queue</h2>
                {apps.length === 0 ? <p className="small">No applications visible for your scope.</p> : (
                  <div className="stack">
                    {apps.map((a) => (
                      <button key={a.id} type="button" className="btn btn-ghost" style={{ textAlign: 'left' }} onClick={() => void openApplication(a)}>
                        {a.id} · {peso(a.amountPeso)} · {a.months} mo · <strong>{a.status}</strong>
                      </button>
                    ))}
                  </div>
                )}
              </section>
              <section className="card">
                <h2>Application detail</h2>
                {!selectedApp ? <p className="small">Select an application to review its frozen disclosure and decide.</p> : (
                  <>
                    <dl className="kv">
                      <div className="row"><dt>Reference</dt><dd>{selectedApp.id}</dd></div>
                      <div className="row"><dt>Status</dt><dd>{selectedApp.status}</dd></div>
                      <div className="row"><dt>Amount</dt><dd>{peso(selectedApp.amountPeso)}</dd></div>
                      <div className="row"><dt>Term</dt><dd>{selectedApp.months} months</dd></div>
                      {disclosure ? <>
                        <div className="row"><dt>Total payable (frozen)</dt><dd>{peso(disclosure.totalPayablePeso)}</dd></div>
                        <div className="row"><dt>Finance charge</dt><dd>{peso(disclosure.financeChargePeso)}</dd></div>
                        <div className="row"><dt>EIR (monthly)</dt><dd>{disclosure.eirMonthlyPercent}%</dd></div>
                        <div className="row"><dt>Disclosure acknowledged</dt><dd>{disclosure.acknowledgedAt ? 'Yes' : 'Not yet'}</dd></div>
                      </> : null}
                      {selectedApp.rejectionReason ? <div className="row"><dt>Rejection reason</dt><dd>{selectedApp.rejectionReason}</dd></div> : null}
                    </dl>
                    <div className="stack" style={{ marginTop: '.8rem' }}>
                      <button className="btn btn-ghost" type="button" onClick={() => void actOnApplication('offer')}>Mark offer ready</button>
                      <label>Co-approver user ID (if required) <input value={coApprover} onChange={(e) => setCoApprover(e.target.value)} placeholder="user_admin_sample" /></label>
                      <button className="btn btn-primary" type="button" onClick={() => void actOnApplication('approve', coApprover ? { coApproverUserId: coApprover } : {})}>Approve</button>
                      <label>Rejection reason <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} /></label>
                      <button className="btn btn-ghost" type="button" onClick={() => void actOnApplication('reject', { reason: rejectReason })}>Reject</button>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {section === 'kyc' && (
            <KycScreen token={token} />
          )}

          {section === 'loans' && (
            <div className="grid">
              <LoansScreen token={token} />
              <section className="card">
                <h2>Book from approved application</h2>
                <p className="small">Creates the loan from the application's frozen disclosure schedule and initiates disbursement via the configured provider (sandbox default). A different user must confirm.</p>
                <label>Application ID <input value={bookAppId} onChange={(e) => setBookAppId(e.target.value)} placeholder="app_…" /></label>
                <label>Method
                  <select value={bookMethod} onChange={(e) => setBookMethod(e.target.value)}>
                    <option value="gcash">GCash</option>
                    <option value="maya">Maya</option>
                    <option value="bank">Bank</option>
                  </select>
                </label>
                <label>Destination (masked in sandbox) <input value={bookDest} onChange={(e) => setBookDest(e.target.value)} /></label>
                <button className="btn btn-primary" type="button" onClick={onBookLoan}>Book loan &amp; initiate disbursement</button>
                <h2 style={{ marginTop: '1rem' }}>Loans</h2>
                {loans.length === 0 ? <p className="small">No loans booked yet.</p> : (
                  <div className="stack">
                    {loans.map((l) => (
                      <p className="small" key={l.id}><strong>{l.id}</strong> · {peso(l.principalPeso)} · {l.months} mo · {l.status}</p>
                    ))}
                  </div>
                )}
              </section>
              <section className="card">
                <h2>Disbursements</h2>
                {disbursements.length === 0 ? <p className="small">No disbursements yet.</p> : (
                  <div className="stack">
                    {disbursements.map((d) => (
                      <div className="topbar" key={d.id}>
                        <span><strong>{d.providerRef || d.id}</strong> · {peso(d.amountPeso)} via {d.method}<br /><span className="small">{d.kind} · {d.status}</span></span>
                        {d.status === 'pending' ? (
                          <button className="btn btn-primary" type="button" onClick={() => void onConfirmDisbursement(d.id)}>Confirm (checker)</button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
                <p className="small">Maker≠checker: the initiator cannot confirm. A signature-verified provider webhook can also confirm in production wiring.</p>
              </section>
            </div>
          )}

          {section === 'payments' && (
            <div className="stack">
              <PaymentsScreen token={token} />
              <section className="card">
                <h2>Payments (simulated provider)</h2>
              {payments.length === 0 ? <p className="small">No payments yet — borrowers create intents from the borrower app/API.</p> : (
                <div className="stack">
                  {payments.map((p) => (
                    <div className="topbar" key={p.id}>
                      <span><strong>{p.providerRef}</strong> · {peso(p.amountPeso)} via {p.channel}<br /><span className="small">Status: {p.status}</span></span>
                      {p.status === 'pending' ? (
                        <button className="btn btn-primary" type="button" onClick={() => void api('/api/v1/payments/webhooks/simulated', { method: 'POST', body: JSON.stringify({ providerRef: p.providerRef, providerStatus: 'success', amountPeso: Number(p.amountPeso) }) }, token).then(() => refreshSection('payments', token)).catch(fail)}>
                          Verify (simulated)
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
              <p className="small">Screenshots are never proof of payment — only verified provider results allocate.</p>
              </section>
            </div>
          )}

          {section === 'collections' && (
            <div className="grid">
              <CollectionsScreen token={token} />
              <section className="card">
                <h2>Collection cases</h2>
                <label>Loan account ID <input value={caseLoanId} onChange={(e) => setCaseLoanId(e.target.value)} placeholder="loan_…" /></label>
                <button className="btn btn-primary" type="button" onClick={onCreateCase}>Open case (bucket auto-computed)</button>
                <div className="stack" style={{ marginTop: '.8rem' }}>
                  {cases.map((c) => (
                    <div className="topbar" key={c.id}>
                      <span><strong>{c.id}</strong> · bucket {c.bucket}<br /><span className="small">{c.loanAccountId} · {c.status}</span></span>
                      <button className="btn btn-ghost" type="button" onClick={() => setSelectedCaseId(c.id)}>View activities</button>
                    </div>
                  ))}
                  {cases.length === 0 ? <p className="small">No cases yet.</p> : null}
                </div>
              </section>
              <section className="card">
                <h2>Activities (borrower-only, templated)</h2>
                {!selectedCaseId ? <p className="small">Select a case to log and view activities. There are deliberately no contact/employer fields — reminders go only to the borrower via approved templates.</p> : (
                  <>
                    <div className="stack">
                      {activities.map((a) => (
                        <p className="small" key={a.id}><strong>{a.templateCode}</strong> via {a.channel} · {a.outcome}</p>
                      ))}
                      {activities.length === 0 ? <p className="small">No activities logged yet.</p> : null}
                    </div>
                    <label style={{ marginTop: '.8rem' }}>Channel
                      <select value={actChannel} onChange={(e) => setActChannel(e.target.value)}>
                        <option value="sms">SMS</option>
                        <option value="email">Email</option>
                        <option value="push">Push</option>
                        <option value="call">Call</option>
                      </select>
                    </label>
                    <label>Template
                      <select value={actTemplate} onChange={(e) => setActTemplate(e.target.value)}>
                        <option value="payment_reminder">payment_reminder</option>
                        <option value="due_today">due_today</option>
                        <option value="overdue_notice">overdue_notice</option>
                      </select>
                    </label>
                    <label>Outcome <input value={actOutcome} onChange={(e) => setActOutcome(e.target.value)} /></label>
                    <button className="btn btn-primary" type="button" onClick={onLogActivity}>Log activity</button>
                  </>
                )}
              </section>
            </div>
          )}

          {section === 'complaints' && (
            <section className="card">
              <h2>Complaints (FCPAM)</h2>
              {complaints.length === 0 ? <p className="small">No complaints in scope.</p> : (
                <div className="stack">
                  {complaints.map((c) => (
                    <div className="topbar" key={c.id}>
                      <span><strong>{c.category}</strong> · {c.status}{c.suspendedCharges ? ' · charges suspended' : ''}<br /><span className="small">{c.message}</span></span>
                      <span style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
                        {c.status === 'received' ? <button className="btn btn-primary" type="button" onClick={() => void api(`/api/v1/complaints/${c.id}/acknowledge`, { method: 'POST', body: '{}' }, token).then(() => refreshSection('complaints', token)).catch(fail)}>Acknowledge</button> : null}
                        <button className="btn btn-ghost" type="button" onClick={() => void api(`/api/v1/complaints/${c.id}/suspend-charges`, { method: 'POST', body: JSON.stringify({ suspended: !c.suspendedCharges }) }, token).then(() => refreshSection('complaints', token)).catch(fail)}>{c.suspendedCharges ? 'Resume charges' : 'Suspend charges'}</button>
                        {c.status !== 'resolved' ? <button className="btn btn-ghost" type="button" onClick={() => void api(`/api/v1/complaints/${c.id}/resolve`, { method: 'POST', body: JSON.stringify({ resolutionNote: 'Resolved in portal (SAMPLE)' }) }, token).then(() => refreshSection('complaints', token)).catch(fail)}>Resolve</button> : null}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'privacy' && (
            <div className="grid">
              <section className="card">
                <h2>Data-subject requests</h2>
                {privacyReqs.length === 0 ? <p className="small">None in scope.</p> : (
                  <div className="stack">
                    {privacyReqs.map((r) => (
                      <div className="topbar" key={r.id}>
                        <span><strong>{r.type}</strong> · {r.status}<br /><span className="small">Due {new Date(r.dueAt).toLocaleDateString('en-PH', { day: '2-digit', month: 'short', year: 'numeric' })}</span></span>
                        {r.status === 'received' ? <button className="btn btn-primary" type="button" onClick={() => void api(`/api/v1/admin/privacy-requests/${r.id}/acknowledge`, { method: 'POST', body: '{}' }, token).then(() => refreshSection('privacy', token)).catch(fail)}>Acknowledge</button> : null}
                        {r.status !== 'completed' && r.status !== 'refused' ? <button className="btn btn-ghost" type="button" onClick={() => void api(`/api/v1/admin/privacy-requests/${r.id}/complete`, { method: 'POST', body: JSON.stringify({ outcomeNote: 'Completed in portal (SAMPLE)' }) }, token).then(() => refreshSection('privacy', token)).catch(fail)}>Complete</button> : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
              <section className="card">
                <h2>Breach incidents</h2>
                {breaches.length === 0 ? <p className="small">No incidents in scope.</p> : (
                  <div className="stack">
                    {breaches.map((b) => (
                      <div key={b.id}>
                        <strong>{b.title}</strong> <span className="small">· {b.subjectsAffected} subjects · {b.elapsedHours}h elapsed{b.notificationOverdue ? ' · 72h OVERDUE' : ''}</span>
                        <ul className="small" style={{ margin: '.3rem 0 .5rem', paddingLeft: '1.1rem' }}>
                          {b.steps.map((s) => <li key={s.key}>{s.completedAt ? '✓' : '○'} {s.label}</li>)}
                        </ul>
                        <button className="btn btn-ghost" type="button" onClick={() => {
                          const next = b.steps.find((s) => !s.completedAt);
                          if (next) void api(`/api/v1/admin/breach-incidents/${b.id}/steps/${next.key}/complete`, { method: 'POST', body: '{}' }, token).then(() => refreshSection('privacy', token)).catch(fail);
                        }}>Complete next step</button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {section === 'reports' && (
            <div className="grid">
              <ReportsScreen token={token} />
              <section className="card">
                <h2>Complaint statistics</h2>
                {stats ? (
                  <>
                    <p className="small">Received {stats.totalReceived} · ack overdue {stats.overdueAcknowledgement} · resolve overdue {stats.overdueResolution}</p>
                    <dl className="kv">
                      {stats.byCategory.map((r) => (
                        <div className="row" key={r.category}><dt>{r.category}</dt><dd>{r.resolved}/{r.received} resolved</dd></div>
                      ))}
                    </dl>
                    <button className="btn btn-ghost" type="button" style={{ marginTop: '.6rem' }} onClick={() => downloadCsv('complaint-statistics-sample.csv', [['Category', 'Received (SAMPLE)', 'Resolved (SAMPLE)'], ...stats.byCategory.map((r) => [r.category, String(r.received), String(r.resolved)])])}>Download CSV</button>
                  </>
                ) : <p className="small">Loading…</p>}
              </section>
              <section className="card">
                <h2>Aging of receivables</h2>
                <dl className="kv">
                  {aging.map((r) => <div className="row" key={r.bucket}><dt>{r.bucket}</dt><dd>{peso(r.amountPeso)}</dd></div>)}
                </dl>
                <button className="btn btn-ghost" type="button" style={{ marginTop: '.6rem' }} onClick={() => downloadCsv('aging-sample.csv', [['Bucket', 'Amount (SAMPLE)'], ...aging.map((r) => [r.bucket, r.amountPeso])])}>Download CSV</button>
              </section>
            </div>
          )}

          {section === 'users' && (
            <div className="grid">
              <section className="card" style={{ gridColumn: '1 / -1' }}>
                <div className="topbar">
                  <div>
                    <h2 style={{ margin: 0 }}>Employees and accounts</h2>
                    <p className="small">Server-side controls: suspend, lock, reset and role changes revoke active sessions. You cannot change your own status, lock or roles.</p>
                  </div>
                  <button className="btn btn-primary" type="button" onClick={() => { setShowCreateUser((prev) => !prev); setError(''); }}>
                    {showCreateUser ? 'Close form' : 'Create employee'}
                  </button>
                </div>
                <div className="topbar" style={{ marginTop: '.8rem' }}>
                  <label>Search <input value={userQuery} onChange={(e) => setUserQuery(e.target.value)} placeholder="Name, username, email or employee no." /></label>
                  <label>Type
                    <select value={userKindFilter} onChange={(e) => setUserKindFilter(e.target.value)}>
                      <option value="">All</option>
                      <option value="employee">Employees</option>
                      <option value="borrower">Borrowers</option>
                    </select>
                  </label>
                  <label>Status
                    <select value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)}>
                      <option value="">All</option>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="deactivated">Deactivated</option>
                    </select>
                  </label>
                </div>
                <div className="stack" style={{ marginTop: '.7rem' }}>
                  {visibleUsers.map((user) => (
                    <div className="topbar" key={user.id} style={{ borderBottom: '1px dotted var(--line-strong)', paddingBottom: '.55rem' }}>
                      <span>
                        <strong>{user.displayName}</strong>{' '}
                        <span className="pill">{user.kind === 'employee' ? 'employee' : 'borrower'}</span>{' '}
                        <span className="pill">{user.status}</span>{' '}
                        {user.mustChangePassword ? <span className="pill">password change due</span> : null}{' '}
                        {user.lockedAt || user.loginLockedUntil ? <span className="pill">locked</span> : null}
                        <br />
                        <span className="small">
                          @{user.username ?? '—'} · {user.email ?? user.mobile ?? user.id} ·{' '}
                          {user.assignments.length
                            ? user.assignments.map((row) => `${row.roleName} at ${entityName(row.entityId)}`).join(' · ')
                            : 'no assignment'}
                        </span>
                        <br />
                        <span className="small">Last sign-in: {when(user.lastLoginAt)}</span>
                      </span>
                      <span style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
                        {me && user.id === me.id ? <span className="small">(you)</span> : null}
                        <button className="btn btn-ghost" type="button" onClick={() => void openUser(user)}>View</button>
                      </span>
                    </div>
                  ))}
                  {visibleUsers.length === 0 ? <p className="small">No accounts match these filters.</p> : null}
                </div>
              </section>

              {showCreateUser && userOptions ? (
                <section className="card" style={{ gridColumn: '1 / -1' }}>
                  <h2>Create employee account</h2>
                  <p className="small">The initial password is shown only here. The employee must change it at first sign-in. Usernames are unique and case-insensitive.</p>
                  <form onSubmit={onCreateUser}>
                    <div style={{ display: 'grid', gap: '.6rem', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                      <label>First name <input value={newUser.firstName} onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })} required /></label>
                      <label>Middle name <input value={newUser.middleName} onChange={(e) => setNewUser({ ...newUser, middleName: e.target.value })} /></label>
                      <label>Last name <input value={newUser.lastName} onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })} required /></label>
                      <label>Username <input value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} required autoComplete="off" placeholder="e.g. juan.dela.cruz" /></label>
                      <label>Initial password <input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} required minLength={12} autoComplete="new-password" /></label>
                      <label>Email <input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} /></label>
                      <label>Mobile <input value={newUser.mobile} onChange={(e) => setNewUser({ ...newUser, mobile: e.target.value })} placeholder="+639..." /></label>
                      <label>Employee no. <input value={newUser.employeeNo} onChange={(e) => setNewUser({ ...newUser, employeeNo: e.target.value })} /></label>
                      <label>Entity
                        <select value={newUser.entityId} onChange={(e) => setNewUser({ ...newUser, entityId: e.target.value })} required>
                          {userOptions.entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.name}</option>)}
                        </select>
                      </label>
                      <label>Role
                        <select value={newUser.roleCode} onChange={(e) => setNewUser({ ...newUser, roleCode: e.target.value })} required>
                          {userOptions.roles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
                        </select>
                      </label>
                      <label>Department
                        <select value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value })}>
                          <option value="">—</option>
                          {userOptions.departments.map((department) => <option key={department} value={department}>{department}</option>)}
                        </select>
                      </label>
                      <label>Job title <input value={newUser.jobTitle} onChange={(e) => setNewUser({ ...newUser, jobTitle: e.target.value })} /></label>
                      <label>Branch ID <input value={newUser.branchId} onChange={(e) => setNewUser({ ...newUser, branchId: e.target.value })} placeholder="If branch-scoped" /></label>
                    </div>
                    <button className="btn btn-primary" type="submit" style={{ marginTop: '.8rem' }} disabled={createBusy}>
                      {createBusy ? 'Creating…' : 'Create account'}
                    </button>
                  </form>
                </section>
              ) : null}

              {selectedUser ? (
                <section className="card" style={{ gridColumn: '1 / -1' }}>
                  <div className="topbar">
                    <div>
                      <h2 style={{ margin: 0 }}>{selectedUser.displayName}</h2>
                      <p className="small">
                        @{selectedUser.username ?? '—'} · {selectedUser.kind} · created {when(selectedUser.createdAt)} · last sign-in {when(selectedUser.lastLoginAt)}
                      </p>
                    </div>
                    <button className="btn btn-ghost" type="button" onClick={() => { setSelectedUser(null); setTempPassword(''); }}>Close</button>
                  </div>

                  <div className="topbar" style={{ marginTop: '.6rem' }}>
                    <span style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className="pill">{selectedUser.status}</span>
                      {selectedUser.lockedAt || selectedUser.loginLockedUntil ? <span className="pill">locked</span> : null}
                      {selectedUser.mustChangePassword ? <span className="pill">password change due</span> : null}
                      {selectedUser.mfaEnabled ? <span className="pill">MFA on</span> : null}
                    </span>
                    {me && selectedUser.id !== me.id ? (
                      <span style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <input value={lockReason} onChange={(e) => setLockReason(e.target.value)} aria-label="Lock reason" style={{ minWidth: 220 }} />
                        <button className="btn btn-ghost" type="button" onClick={() => void onLockUser(!(selectedUser.lockedAt || selectedUser.loginLockedUntil))}>
                          {selectedUser.lockedAt || selectedUser.loginLockedUntil ? 'Unlock' : 'Lock'}
                        </button>
                        <button className="btn btn-ghost" type="button" onClick={() => void onResetUserPassword()}>Reset password</button>
                        {selectedUser.status === 'active'
                          ? <button className="btn btn-ghost" type="button" onClick={() => void onUserStatus('suspended')}>Suspend</button>
                          : <button className="btn btn-ghost" type="button" onClick={() => void onUserStatus('active')}>Reactivate</button>}
                        {selectedUser.status !== 'deactivated'
                          ? <button className="btn btn-ghost" type="button" onClick={() => void onUserStatus('deactivated')}>Deactivate</button>
                          : null}
                      </span>
                    ) : <span className="small">You cannot perform self-service status, lock or role changes here.</span>}
                  </div>

                  {tempPassword ? (
                    <p className="small" style={{ marginTop: '.7rem', padding: '.7rem', border: '1px solid var(--line-strong)', borderRadius: 12 }}>
                      Temporary password (shown once): <strong style={{ fontFamily: 'monospace', color: 'var(--ink)' }}>{tempPassword}</strong><br />
                      Share it through an approved channel. All of the user's sessions were revoked and a password change is required.
                    </p>
                  ) : null}

                  <nav style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', marginTop: '.8rem' }} aria-label="User detail tabs">
                    {([
                      ['profile', 'Profile'],
                      ['roles', 'Roles & scope'],
                      ['sessions', 'Sessions'],
                      ['logins', 'Login history'],
                      ['activity', 'Activity'],
                    ] as const).map(([id, label]) => (
                      <button key={id} type="button" className={userTab === id ? 'btn btn-primary' : 'btn btn-ghost'} onClick={() => setUserTab(id)}>{label}</button>
                    ))}
                  </nav>

                  {userTab === 'profile' ? (
                    <form onSubmit={onSaveProfile} style={{ marginTop: '.8rem' }}>
                      <div style={{ display: 'grid', gap: '.6rem', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                        <label>First name <input value={editUser.firstName} onChange={(e) => setEditUser({ ...editUser, firstName: e.target.value })} required /></label>
                        <label>Middle name <input value={editUser.middleName} onChange={(e) => setEditUser({ ...editUser, middleName: e.target.value })} /></label>
                        <label>Last name <input value={editUser.lastName} onChange={(e) => setEditUser({ ...editUser, lastName: e.target.value })} required /></label>
                        <label>Email <input type="email" value={editUser.email} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })} /></label>
                        <label>Mobile <input value={editUser.mobile} onChange={(e) => setEditUser({ ...editUser, mobile: e.target.value })} /></label>
                        <label>Employee no. <input value={editUser.employeeNo} onChange={(e) => setEditUser({ ...editUser, employeeNo: e.target.value })} /></label>
                        <label>Department <input value={editUser.department} onChange={(e) => setEditUser({ ...editUser, department: e.target.value })} /></label>
                        <label>Job title <input value={editUser.jobTitle} onChange={(e) => setEditUser({ ...editUser, jobTitle: e.target.value })} /></label>
                        <label>Branch ID <input value={editUser.branchId} onChange={(e) => setEditUser({ ...editUser, branchId: e.target.value })} /></label>
                      </div>
                      <button className="btn btn-primary" type="submit" style={{ marginTop: '.8rem' }}>Save profile</button>
                    </form>
                  ) : null}

                  {userTab === 'roles' ? (
                    <form onSubmit={onSaveAssignments} style={{ marginTop: '.8rem' }}>
                      <p className="small">Saving assignments revokes the user's sessions. At least one active Super Administrator must remain.</p>
                      <div className="stack">
                        {assignments.map((assignment, index) => (
                          <div key={`${assignment.entityId}-${index}`} className="card" style={{ borderStyle: 'dashed' }}>
                            <div style={{ display: 'grid', gap: '.6rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                              <label>Entity
                                <select value={assignment.entityId} onChange={(e) => setAssignments(assignments.map((row, i) => i === index ? { ...row, entityId: e.target.value } : row))}>
                                  {(userOptions?.entities ?? []).map((entity) => <option key={entity.id} value={entity.id}>{entity.name}</option>)}
                                </select>
                              </label>
                              <label>Role
                                <select value={assignment.roleCode} onChange={(e) => setAssignments(assignments.map((row, i) => i === index ? { ...row, roleCode: e.target.value } : row))}>
                                  {(userOptions?.roles ?? []).map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
                                </select>
                              </label>
                              <label>Department <input value={assignment.department ?? ''} onChange={(e) => setAssignments(assignments.map((row, i) => i === index ? { ...row, department: e.target.value } : row))} /></label>
                              <label>Job title <input value={assignment.jobTitle ?? ''} onChange={(e) => setAssignments(assignments.map((row, i) => i === index ? { ...row, jobTitle: e.target.value } : row))} /></label>
                              <label>Branch ID <input value={assignment.branchId ?? ''} onChange={(e) => setAssignments(assignments.map((row, i) => i === index ? { ...row, branchId: e.target.value } : row))} /></label>
                            </div>
                            <button className="btn btn-ghost" type="button" style={{ marginTop: '.6rem' }} disabled={assignments.length === 1}
                              onClick={() => setAssignments(assignments.filter((_, i) => i !== index))}>Remove assignment</button>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', marginTop: '.7rem' }}>
                        <button className="btn btn-ghost" type="button" onClick={() => setAssignments([...assignments, {
                          entityId: userOptions?.entities[0]?.id ?? '',
                          roleCode: userOptions?.roles[0]?.code ?? '',
                          roleName: '',
                          status: 'active',
                        }])}>Add assignment</button>
                        <button className="btn btn-primary" type="submit">Save assignments</button>
                      </div>
                    </form>
                  ) : null}

                  {userTab === 'sessions' ? (
                    <div className="stack" style={{ marginTop: '.8rem' }}>
                      {userSessions.map((session) => (
                        <div className="topbar" key={session.id} style={{ borderBottom: '1px dotted var(--line-strong)', paddingBottom: '.5rem' }}>
                          <span>
                            <strong>{session.current ? 'This session' : session.id}</strong> <span className="pill">{session.revokedAt ? 'ended' : 'active'}</span>
                            <br /><span className="small">Started {when(session.createdAt)} · last seen {when(session.lastSeenAt)} · expires {when(session.expiresAt)}</span>
                            <br /><span className="small">{session.ipAddress ?? 'IP not captured (sandbox/test)'} · {session.userAgent ?? 'unknown device'}{session.revokedReason ? ` · ${session.revokedReason}` : ''}</span>
                          </span>
                          {!session.revokedAt && !session.current ? (
                            <button className="btn btn-ghost" type="button" onClick={() => void onRevokeSession(session.id)}>Revoke</button>
                          ) : null}
                        </div>
                      ))}
                      {userSessions.length === 0 ? <p className="small">No sessions recorded.</p> : null}
                    </div>
                  ) : null}

                  {userTab === 'logins' ? (
                    <div className="stack" style={{ marginTop: '.8rem' }}>
                      {loginHistory.map((row) => (
                        <div className="topbar" key={row.id} style={{ borderBottom: '1px dotted var(--line-strong)', paddingBottom: '.5rem' }}>
                          <span>
                            <strong>{row.success ? 'Signed in' : 'Failed sign-in'}</strong> <span className="pill">{row.method}</span>
                            <br /><span className="small">{row.usernameAttempted} · {when(row.createdAt)}{row.failureReason ? ` · ${row.failureReason}` : ''}</span>
                            <br /><span className="small">{row.ipAddress ?? 'IP not captured'} · {row.userAgent ?? 'unknown device'}</span>
                          </span>
                        </div>
                      ))}
                      {loginHistory.length === 0 ? <p className="small">No sign-in attempts recorded.</p> : null}
                    </div>
                  ) : null}

                  {userTab === 'activity' ? (
                    <div className="stack" style={{ marginTop: '.8rem' }}>
                      {userActivity.map((row) => (
                        <div className="topbar" key={row.id} style={{ borderBottom: '1px dotted var(--line-strong)', paddingBottom: '.5rem' }}>
                          <span>
                            <strong>{row.action}</strong>
                            <br /><span className="small">{row.actorLabel} · {when(row.createdAt)} · {row.ipAddress ?? 'IP not captured'}</span>
                          </span>
                        </div>
                      ))}
                      {userActivity.length === 0 ? <p className="small">No activity recorded.</p> : null}
                    </div>
                  ) : null}
                </section>
              ) : null}
            </div>
          )}

          {section === 'settings' && (
            <div className="grid">
              <DemoSettingsScreen token={token} />
              <section className="card">
                <h2>Entities (scoped)</h2>
                <div className="stack">
                  {entities.map((ent) => (
                    <div className="topbar" key={ent.id}>
                      <span><strong>{ent.legalName}</strong><br /><span className="small">{ent.type} · {ent.status}</span></span>
                      <span className="pill">{ent.status}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="card">
                <h2>License display (SEC MC 20)</h2>
                {display ? (
                  <dl className="kv">
                    <div className="row"><dt>Corporate name</dt><dd>{display.corporateName}</dd></div>
                    <div className="row"><dt>SEC registration</dt><dd>{display.secRegistrationNumber ?? '—'}</dd></div>
                    <div className="row"><dt>CDA registration</dt><dd>{display.cdaRegistrationNumber ?? '—'}</dd></div>
                    <div className="row"><dt>Certificate of Authority</dt><dd>{display.certificateAuthorityNumber ?? '—'}</dd></div>
                    <div className="row"><dt>License status</dt><dd>{display.licenseStatus}</dd></div>
                    <div className="row"><dt>OLP brands</dt><dd>{display.olpBrandNames.join(', ') || '—'}</dd></div>
                    <div className="row"><dt>Complaints email</dt><dd>{display.complaintsEmail ?? '—'}</dd></div>
                  </dl>
                ) : <p className="small">No entities in scope.</p>}
              </section>
              <section className="card">
                <h2>Approval-limit check (SAMPLE seeds)</h2>
                <label>Amount (PHP) <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
                <button className="btn btn-primary" type="button" onClick={onCheck}>Check my limit</button>
                {check ? (
                  <dl className="kv" style={{ marginTop: '1rem' }}>
                    <div className="row"><dt>Allowed</dt><dd>{check.allowed ? 'Yes' : 'No'}</dd></div>
                    <div className="row"><dt>Your limit</dt><dd>{check.limitPeso === null ? '—' : peso(check.limitPeso)}</dd></div>
                    <div className="row"><dt>Co-approval required</dt><dd>{check.requiresCoApproval ? 'Yes' : 'No'}</dd></div>
                    <div className="row"><dt>Reason</dt><dd>{check.reason}</dd></div>
                  </dl>
                ) : null}
              </section>
              <section className="card">
                <h2>Pricing versions (SAMPLE terms)</h2>
                <label>Product
                  <select value={pricingProductId} onChange={(e) => setPricingProductId(e.target.value)}>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
                  </select>
                </label>
                <div className="stack">
                  {versions.map((v) => (
                    <div className="topbar" key={v.id}>
                      <span><strong>{v.versionLabel}</strong> · {v.interestMethod} · {v.nominalMonthlyRatePercent}%/mo + {v.feePercent}% fee<br /><span className="small">{peso(v.minAmountPeso)}–{peso(v.maxAmountPeso)} · terms {v.allowedTermsMonths.join(', ')} mo · late {v.latePenaltyMonthlyPercent}%</span></span>
                      <span style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
                        <span className="pill">{v.status}</span>
                        {v.status === 'draft' ? <button className="btn btn-primary" type="button" onClick={() => void onActivateVersion(v.id)}>Activate</button> : null}
                      </span>
                    </div>
                  ))}
                  {versions.length === 0 ? <p className="small">No versions for this product.</p> : null}
                </div>
                <div className="stack" style={{ marginTop: '.9rem' }}>
                  <strong>New draft version</strong>
                  <label>Label <input value={verLabel} onChange={(e) => setVerLabel(e.target.value)} /></label>
                  <label>Min amount (PHP) <input inputMode="decimal" value={verMin} onChange={(e) => setVerMin(e.target.value)} /></label>
                  <label>Max amount (PHP) <input inputMode="decimal" value={verMax} onChange={(e) => setVerMax(e.target.value)} /></label>
                  <label>Terms (months, comma-separated) <input value={verTerms} onChange={(e) => setVerTerms(e.target.value)} /></label>
                  <label>Interest method
                    <select value={verMethod} onChange={(e) => setVerMethod(e.target.value)}>
                      <option value="outstanding_balance">Outstanding balance</option>
                      <option value="flat">Flat</option>
                    </select>
                  </label>
                  <label>Nominal rate (%/mo) <input inputMode="decimal" value={verRate} onChange={(e) => setVerRate(e.target.value)} /></label>
                  <label>Fee (%) <input inputMode="decimal" value={verFee} onChange={(e) => setVerFee(e.target.value)} /></label>
                  <label>Late penalty (%/mo) <input inputMode="decimal" value={verLate} onChange={(e) => setVerLate(e.target.value)} /></label>
                  <button className="btn btn-ghost" type="button" onClick={onCreateVersion}>Create draft version</button>
                </div>
                <div className="stack" style={{ marginTop: '.9rem' }}>
                  <strong>New product</strong>
                  <label>Code <input value={newProductCode} onChange={(e) => setNewProductCode(e.target.value)} /></label>
                  <label>Name <input value={newProductName} onChange={(e) => setNewProductName(e.target.value)} /></label>
                  <label>Kind
                    <select value={newProductKind} onChange={(e) => setNewProductKind(e.target.value)}>
                      <option value="cash">Cash</option>
                      <option value="item">Item</option>
                    </select>
                  </label>
                  <button className="btn btn-ghost" type="button" onClick={onCreateProduct}>Create product</button>
                </div>
                <p className="small">Seed terms are SAMPLE until Decision D-06/REG-D03 are signed; MC 14 ceilings still hard-block covered offers at quote/disclosure time.</p>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
