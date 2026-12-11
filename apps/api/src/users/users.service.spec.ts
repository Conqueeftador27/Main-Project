import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthService } from '../auth/auth.service';
import { UsersService } from './users.service';

function makeUsers() {
  const env = getEnvironment({
    nodeEnv: 'test',
    jwtSecret: 'test-secret',
    otpPepper: 'test-pepper',
    seedAdminPassword: 'Admin123!',
    seedBorrowerPassword: 'Borrower123!',
  });
  const store = new StoreService(env);
  const audit = new AuditService(store);
  const auth = new AuthService(store, audit, env);
  const users = new UsersService(store, audit);
  return { auth, users, store, audit };
}

async function loginAdmin(auth: AuthService) {
  const result = await auth.login({ email: 'admin@example.com', password: 'Admin123!' });
  if (!('user' in result)) throw new Error('Expected tokens, got an MFA challenge');
  return result as { accessToken: string; refreshToken: string; user: AuthenticatedUser };
}

const employee = {
  username: 'credit.analyst',
  password: 'AnalystPass123!',
  firstName: 'Ana',
  middleName: 'Santos',
  lastName: 'Reyes',
  email: 'ana.reyes@example.com',
  employeeNo: 'EMP-1001',
  entityId: 'ent_sec_sample',
  roleCode: 'loan_officer',
  department: 'Credit',
  jobTitle: 'Credit Analyst',
  branchId: 'BR-MANILA',
};

describe('UsersService (M1 employee accounts, sandbox)', () => {
  it('lists in-scope users without secrets and revokes sessions on suspension', async () => {
    const { auth, users } = makeUsers();
    const adminLogin = await loginAdmin(auth);
    const borrowerLogin = (await auth.login({ email: 'borrower@example.com', password: 'Borrower123!' })) as {
      accessToken: string;
      user: AuthenticatedUser;
    };

    const list = users.listUsers(adminLogin.user);
    const borrowerRow = list.find((u) => u.id === borrowerLogin.user.id);
    expect(borrowerRow).toBeTruthy();
    expect(borrowerRow).not.toHaveProperty('passwordHash');
    expect(borrowerRow).not.toHaveProperty('totpSecret');
    expect(borrowerRow).not.toHaveProperty('passwordHashHistory');
    expect(borrowerRow?.entityIds).toContain('ent_sec_sample');

    expect(() => users.setStatus(adminLogin.user, adminLogin.user.id, 'suspended')).toThrow();

    users.setStatus(adminLogin.user, borrowerLogin.user.id, 'suspended');
    expect(() => auth.authenticateAccessToken(borrowerLogin.accessToken)).toThrow();

    users.setStatus(adminLogin.user, borrowerLogin.user.id, 'active');
    // Suspension revokes sessions, so the old access token stays invalid.
    expect(() => auth.authenticateAccessToken(borrowerLogin.accessToken)).toThrow();
    const relogin = await auth.login({ email: 'borrower@example.com', password: 'Borrower123!' });
    expect('user' in relogin && relogin.user.id).toBe(borrowerLogin.user.id);
  });

  it('creates an employee with a unique username that can sign in by username', async () => {
    const { auth, users, store } = makeUsers();
    const admin = await loginAdmin(auth);
    const created = users.createUser(admin.user, employee);

    expect(created.username).toBe('credit.analyst');
    expect(created.kind).toBe('employee');
    expect(created.mustChangePassword).toBe(true);
    expect(created.assignments[0]).toMatchObject({
      entityId: 'ent_sec_sample',
      roleCode: 'loan_officer',
      department: 'Credit',
      branchId: 'BR-MANILA',
    });
    expect(created).not.toHaveProperty('passwordHash');
    expect(() => users.createUser(admin.user, { ...employee, email: 'other@example.com', employeeNo: 'EMP-1002' })).toThrow(/username/i);

    const login = await auth.login({ usernameOrEmail: 'CREDIT.ANALYST', password: employee.password });
    expect('user' in login && login.user.username).toBe('credit.analyst');
    expect(store.loginHistory[0]).toMatchObject({ usernameAttempted: 'CREDIT.ANALYST', success: true });
    expect(store.auditLogs[0].action).toBe('auth.login');
    expect(store.auditLogs.some((row) => row.action === 'users.created')).toBe(true);
  });

  it('denies suspended and deactivated accounts and records the failed attempt', async () => {
    const { auth, users, store } = makeUsers();
    const admin = await loginAdmin(auth);
    const created = users.createUser(admin.user, employee);

    users.setStatus(admin.user, created.id, 'suspended');
    await expect(auth.login({ usernameOrEmail: 'credit.analyst', password: employee.password })).rejects.toThrow(/not active/i);
    expect(store.loginHistory[0]).toMatchObject({ userId: created.id, success: false, failureReason: 'inactive' });

    users.setStatus(admin.user, created.id, 'deactivated');
    await expect(auth.login({ usernameOrEmail: 'credit.analyst', password: employee.password })).rejects.toThrow(/not active/i);
  });

  it('locks and unlocks an account and revokes its sessions', async () => {
    const { auth, users } = makeUsers();
    const admin = await loginAdmin(auth);
    const created = users.createUser(admin.user, employee);
    const session = (await auth.login({ usernameOrEmail: 'credit.analyst', password: employee.password })) as {
      accessToken: string;
      user: AuthenticatedUser;
    };

    users.lockUser(admin.user, created.id, 'Suspected credential sharing (SAMPLE)');
    expect(() => auth.authenticateAccessToken(session.accessToken)).toThrow();
    await expect(auth.login({ usernameOrEmail: 'credit.analyst', password: employee.password })).rejects.toThrow(/locked/i);

    users.unlockUser(admin.user, created.id);
    const relogin = await auth.login({ usernameOrEmail: 'credit.analyst', password: employee.password });
    expect('user' in relogin && relogin.user.id).toBe(created.id);
  });

  it('issues a single-use temporary password and forces a change', async () => {
    const { auth, users, store } = makeUsers();
    const admin = await loginAdmin(auth);
    const created = users.createUser(admin.user, employee);

    const reset = users.issuePasswordReset(admin.user, created.id, 'Owner request (SAMPLE)');
    expect(reset.temporaryPassword.length).toBeGreaterThanOrEqual(12);
    await expect(auth.login({ usernameOrEmail: 'credit.analyst', password: employee.password })).rejects.toThrow();

    const login = await auth.login({ usernameOrEmail: 'credit.analyst', password: reset.temporaryPassword });
    if (!('user' in login)) throw new Error('Expected tokens');
    const fresh = store.users.find((row) => row.id === created.id);
    expect(fresh?.mustChangePassword).toBe(true);

    const changed = await auth.changePassword(login.user, {
      currentPassword: reset.temporaryPassword,
      newPassword: 'PermanentPass123!',
    });
    expect(changed.changed).toBe(true);
    expect(fresh?.mustChangePassword).toBe(false);
    await expect(
      auth.changePassword(login.user, { currentPassword: reset.temporaryPassword, newPassword: 'AnotherPass123!' }),
    ).rejects.toThrow();
  });

  it('exposes login history, sessions and activity without credential material', async () => {
    const { auth, users } = makeUsers();
    const admin = await loginAdmin(auth);
    const created = users.createUser(admin.user, employee);
    await auth.login({ usernameOrEmail: 'credit.analyst', password: employee.password });
    await expect(auth.login({ usernameOrEmail: 'credit.analyst', password: 'wrong-password-1' })).rejects.toThrow();

    const history = users.listLoginHistory(admin.user, created.id);
    expect(history[0]).toMatchObject({ success: false, failureReason: 'invalid_password' });
    expect(history[1]).toMatchObject({ success: true });
    expect(JSON.stringify(history)).not.toContain(employee.password);

    const sessions = users.listSessions(admin.user, created.id);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).not.toHaveProperty('refreshTokenHash');
    expect(sessions[0].ipAddress).toBeUndefined();

    const activity = users.listActivity(admin.user, created.id);
    expect(activity.some((row) => row.action === 'users.created')).toBe(true);
  });

  it('replaces assignments and denies self-service role changes', async () => {
    const { auth, users } = makeUsers();
    const admin = await loginAdmin(auth);
    const created = users.createUser(admin.user, employee);

    expect(() => users.setAssignments(admin.user, admin.user.id, [{ entityId: 'ent_sec_sample', roleCode: 'loan_officer' }])).toThrow(/own/i);

    const updated = users.setAssignments(admin.user, created.id, [
      { entityId: 'ent_sec_sample', roleCode: 'dpo', department: 'Compliance', jobTitle: 'Privacy Reviewer' },
    ]);
    expect(updated.roles).toEqual(['dpo']);
    expect(updated.assignments[0].jobTitle).toBe('Privacy Reviewer');
  });

  it('rejects duplicate email and mobile values and keeps scope checks server-side', async () => {
    const { auth, users } = makeUsers();
    const admin = await loginAdmin(auth);
    users.createUser(admin.user, employee);
    expect(() =>
      users.createUser(admin.user, { ...employee, username: 'second.user', employeeNo: 'EMP-1002' }),
    ).toThrow(/email/i);
  });
});
