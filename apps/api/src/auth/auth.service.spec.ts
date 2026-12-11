import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import { AuthService } from './auth.service';
import { totp } from '../common/totp';

function makeAuth() {
  const env = getEnvironment({
    nodeEnv: 'test',
    jwtSecret: 'test-secret',
    otpPepper: 'test-pepper',
    seedAdminPassword: 'Admin123!',
    seedBorrowerPassword: 'Borrower123!',
  });
  const store = new StoreService(env);
  const audit = new AuditService(store);
  return { auth: new AuthService(store, audit, env), store, audit, env };
}

describe('AuthService (sandbox foundation)', () => {
  it('logs in the seeded admin with server-side roles and entity scope', async () => {
    const { auth } = makeAuth();
    const result = await auth.login({ email: 'admin@example.com', password: 'Admin123!' });
    if (!('user' in result)) throw new Error('Expected tokens, got an MFA challenge');
    expect(result.user.roles).toContain('super_admin');
    expect(result.user.permissions).toContain('audit:read');
    expect(result.user.entityIds).toEqual(expect.arrayContaining(['ent_sec_sample', 'ent_coop_sample']));
    expect(auth.authenticateAccessToken(result.accessToken).id).toBe(result.user.id);
  });

  it('ignores any client-supplied role on registration', async () => {
    const { auth } = makeAuth();
    const result = await auth.register({
      email: 'new@example.com',
      displayName: 'New Borrower',
      password: 'Password123!',
      // @ts-expect-error simulates a hostile extra field; ValidationPipe strips it in HTTP layer
      role: 'super_admin',
    });
    expect(result.user.roles).not.toContain('super_admin');
    expect(result.user.permissions).not.toContain('entities:write');
  });

  it('verifies a sandbox OTP and rotates refresh tokens (old token then fails)', async () => {
    const { auth } = makeAuth();
    const otp = await auth.requestOtp('+639170000001');
    expect(otp.sandboxCode).toMatch(/^\d{6}$/);
    const verified = await auth.verifyOtp({ mobile: '+639170000001', code: otp.sandboxCode! });
    expect(verified.user.mobile).toBe('+639170000001');
    const refreshed = await auth.refresh(verified.refreshToken);
    expect(refreshed.accessToken).toBeTruthy();
    await expect(auth.refresh(verified.refreshToken)).rejects.toThrow();
  });

  it('enforces staff MFA: enroll, challenge on login, verify to tokens', async () => {
    const { auth } = makeAuth();
    const first = await auth.login({ email: 'admin@example.com', password: 'Admin123!' });
    if (!('user' in first)) throw new Error('Expected tokens before MFA enrollment');
    const enrolled = auth.enrollMfa(first.user.id);
    expect(enrolled.otpauthUrl).toContain('otpauth://totp/');
    auth.enableMfa(first.user.id, totp(enrolled.secret));

    const challenged = await auth.login({ email: 'admin@example.com', password: 'Admin123!' });
    if (!('requiresMfa' in challenged)) throw new Error('Expected an MFA challenge');
    expect(challenged.requiresMfa).toBe(true);

    const correct = totp(enrolled.secret);
    const wrong = correct === '000000' ? '000001' : '000000';
    await expect(auth.verifyMfa(challenged.mfaToken, wrong)).rejects.toThrow();

    const verified = await auth.verifyMfa(challenged.mfaToken, correct);
    expect(verified.user.id).toBe(first.user.id);
    expect(auth.authenticateAccessToken(verified.accessToken).id).toBe(first.user.id);
  });

  it('throttles OTP requests per mobile number', async () => {
    const { auth } = makeAuth();
    await auth.requestOtp('+639170000777');
    await auth.requestOtp('+639170000777');
    await auth.requestOtp('+639170000777');
    await expect(auth.requestOtp('+639170000777')).rejects.toThrow();
  });

  it('locks the account after repeated failed password attempts', async () => {
    const { auth } = makeAuth();
    for (let i = 0; i < 5; i += 1) {
      await expect(auth.login({ email: 'borrower@example.com', password: 'wrong-password' })).rejects.toThrow();
    }
    await expect(auth.login({ email: 'borrower@example.com', password: 'Borrower123!' })).rejects.toThrow(/locked/);
  });

  it('accepts a username as well as an email and records the last login', async () => {
    const { auth, store } = makeAuth();
    const viaUsername = await auth.login({ usernameOrEmail: 'ADMIN', password: 'Admin123!' });
    expect('user' in viaUsername && viaUsername.user.username).toBe('admin');
    const admin = store.users.find((row) => row.username === 'admin');
    expect(admin?.lastLoginAt).toBeInstanceOf(Date);
    expect(store.loginHistory[0]).toMatchObject({ usernameAttempted: 'ADMIN', success: true });
    expect(store.loginHistory[0]).not.toHaveProperty('password');
  });

  it('completes a single-use password reset and revokes sessions', async () => {
    const { auth } = makeAuth();
    const login = await auth.login({ email: 'borrower@example.com', password: 'Borrower123!' });
    if (!('user' in login)) throw new Error('Expected tokens');

    const forgot = await auth.requestPasswordReset('borrower@example.com');
    expect(forgot.requested).toBe(true);
    expect(typeof forgot.resetToken).toBe('string');

    await auth.resetPassword({ token: forgot.resetToken as string, newPassword: 'FreshBorrower123!' });
    await expect(
      auth.resetPassword({ token: forgot.resetToken as string, newPassword: 'AnotherBorrower123!' }),
    ).rejects.toThrow(/invalid or has expired/i);
    expect(() => auth.authenticateAccessToken(login.accessToken)).toThrow();
    const relogin = await auth.login({ email: 'borrower@example.com', password: 'FreshBorrower123!' });
    expect('user' in relogin).toBe(true);
    await expect(auth.login({ email: 'borrower@example.com', password: 'Borrower123!' })).rejects.toThrow();
  });

  it('returns a generic reset response for unknown accounts', async () => {
    const { auth } = makeAuth();
    const forgot = await auth.requestPasswordReset('nobody@example.com');
    expect(forgot.requested).toBe(true);
    expect(forgot.resetToken).toBeUndefined();
  });

  it('detects refresh-token reuse and ends the session family', async () => {
    const { auth } = makeAuth();
    const login = await auth.login({ email: 'borrower@example.com', password: 'Borrower123!' });
    if (!('user' in login)) throw new Error('Expected tokens');
    const rotated = await auth.refresh(login.refreshToken);
    await expect(auth.refresh(login.refreshToken)).rejects.toThrow();
    // The rotated token is revoked too when reuse of the predecessor is detected.
    await expect(auth.refresh(rotated.refreshToken)).rejects.toThrow();
  });

  it('invalidates access tokens on logout and idle expiry', async () => {
    const { auth, store } = makeAuth();
    const login = await auth.login({ email: 'borrower@example.com', password: 'Borrower123!' });
    if (!('user' in login)) throw new Error('Expected tokens');
    await auth.logout(login.user.id);
    expect(() => auth.authenticateAccessToken(login.accessToken)).toThrow();

    const second = await auth.login({ email: 'borrower@example.com', password: 'Borrower123!' });
    if (!('user' in second)) throw new Error('Expected tokens');
    expect(auth.authenticateAccessToken(second.accessToken).id).toBe(second.user.id);
    const session = store.sessions.find((row) => row.id === second.user.sessionId) ?? store.sessions.at(-1)!;
    session.lastSeenAt = new Date(Date.now() - 31 * 60 * 1000);
    expect(() => auth.authenticateAccessToken(second.accessToken)).toThrow(/expired/i);
  });
});
