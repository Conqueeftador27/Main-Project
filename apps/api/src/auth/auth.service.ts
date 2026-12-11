import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { assertStrongPassword } from '../common/password-policy';
import { getRequestContext } from '../common/request-context';
import { hashOtpCode, hashPassword, randomOpaqueToken, randomOtpCode, sha256, signAccessToken, signMfaToken, verifyAccessToken, verifyMfaToken, verifyPassword } from '../common/security';
import type { AccessTokenPayload } from '../common/security';
import { generateTotpSecret, otpauthUrl, verifyTotp } from '../common/totp';
import { SessionRecord, StoreService, UserRecord } from '../store/store.service';
import { AuditService } from '../audit/audit.service';
import { ChangePasswordDto, LoginDto, RegisterDto, ResetPasswordDto, VerifyOtpDto } from './dto';

const MAX_LOGIN_HISTORY = 5000;

@Injectable()
export class AuthService {
  private readonly otpRequestLog = new Map<string, number[]>();
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    @Inject(ENVIRONMENT) private readonly env: EnvironmentConfig,
  ) {}

  buildContext(user: UserRecord): AuthenticatedUser {
    const assignments = this.store.userEntityRoles.filter((row) => row.userId === user.id);
    const roleIds = [...new Set(assignments.map((row) => row.roleId))];
    const permissionIds = new Set(
      this.store.rolePermissions.filter((row) => roleIds.includes(row.roleId)).map((row) => row.permissionId),
    );
    const permissionById = new Map(this.store.permissions.map((p) => [p.id, p.code]));
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      displayName: user.displayName,
      roles: this.store.roles.filter((r) => roleIds.includes(r.id)).map((r) => r.code),
      permissions: [...permissionIds].map((id) => permissionById.get(id)).filter((code): code is string => Boolean(code)),
      entityIds: [...new Set(assignments.map((row) => row.entityId))],
    };
  }

  private findByIdentifier(identifier: string): UserRecord | undefined {
    const value = identifier.trim().toLowerCase();
    if (!value) return undefined;
    return this.store.users.find(
      (row) => row.username?.toLowerCase() === value || row.email?.toLowerCase() === value,
    );
  }

  private recordLogin(input: {
    userId?: string;
    usernameAttempted: string;
    method: 'password' | 'otp' | 'mfa' | 'refresh';
    success: boolean;
    failureReason?: string;
  }): void {
    const request = getRequestContext();
    this.store.loginHistory.unshift({
      id: this.store.nextId('login'),
      userId: input.userId,
      usernameAttempted: input.usernameAttempted.trim().slice(0, 254),
      method: input.method,
      success: input.success,
      failureReason: input.failureReason,
      ipAddress: request?.ipAddress,
      userAgent: request?.userAgent,
      createdAt: new Date(),
    });
    if (this.store.loginHistory.length > MAX_LOGIN_HISTORY) {
      this.store.loginHistory.length = MAX_LOGIN_HISTORY;
    }
  }

  private idleExpired(session: SessionRecord, now: Date): boolean {
    return now.getTime() - session.lastSeenAt.getTime() > this.env.sessionIdleMinutes * 60_000;
  }

  private absoluteExpired(session: SessionRecord, now: Date): boolean {
    return (session.absoluteExpiresAt ?? session.expiresAt) <= now;
  }

  private isLocked(user: UserRecord, now = new Date()): boolean {
    return Boolean(user.lockedAt) || Boolean(user.loginLockedUntil && user.loginLockedUntil > now);
  }

  private revokeSessions(userId: string, reason: string, exceptSessionId?: string): void {
    const now = new Date();
    for (const session of this.store.sessions) {
      if (session.userId === userId && !session.revokedAt && session.id !== exceptSessionId) {
        session.revokedAt = now;
        session.revokedReason = reason;
      }
    }
  }

  private issueTokens(
    user: UserRecord,
    options: { rotatedFromId?: string; familyId?: string } = {},
  ) {
    const context = this.buildContext(user);
    const now = new Date();
    const sessionId = this.store.nextId('sess');
    const request = getRequestContext();
    const refreshToken = randomOpaqueToken(48);
    const absoluteExpiresAt = new Date(now.getTime() + this.env.sessionAbsoluteHours * 60 * 60 * 1000);
    const accessToken = signAccessToken(
      { sub: user.id, email: user.email, mobile: user.mobile, sid: sessionId },
      this.env.jwtSecret,
      this.env.accessTtlSeconds,
    );
    this.store.sessions.push({
      id: sessionId,
      userId: user.id,
      familyId: options.familyId ?? sessionId,
      refreshTokenHash: sha256(refreshToken),
      expiresAt: this.store.refreshExpiry(this.env.refreshTtlDays),
      absoluteExpiresAt,
      lastSeenAt: now,
      rotatedFromId: options.rotatedFromId,
      ipAddress: request?.ipAddress,
      userAgent: request?.userAgent,
      createdAt: now,
    });
    user.lastLoginAt = now;
    user.updatedAt = now;
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer' as const,
      expiresIn: this.env.accessTtlSeconds,
      user: context,
    };
  }

  async requestOtp(mobile: string, purpose = 'login') {
    const now = new Date();
    const windowStart = now.getTime() - 10 * 60 * 1000;
    const recent = (this.otpRequestLog.get(mobile) ?? []).filter((t) => t > windowStart);
    if (recent.length >= 3) {
      throw new HttpException('Too many code requests for this number. Please wait a few minutes and try again.', HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now.getTime());
    this.otpRequestLog.set(mobile, recent);
    const code = randomOtpCode();
    for (const challenge of this.store.otpChallenges) {
      if (challenge.mobile === mobile && challenge.purpose === purpose && !challenge.consumedAt) {
        challenge.consumedAt = now;
      }
    }
    const record = {
      id: this.store.nextId('otp'),
      mobile,
      codeHash: hashOtpCode(code, this.env.otpPepper),
      purpose,
      attempts: 0,
      expiresAt: new Date(now.getTime() + this.env.otpTtlSeconds * 1000),
      createdAt: now,
    };
    this.store.otpChallenges.push(record);
    this.audit.record({
      actorLabel: 'Anonymous',
      action: 'auth.otp.requested',
      recordType: 'otp_challenge',
      recordId: record.id,
      metadata: { mobileLast4: mobile.slice(-4), purpose, mode: this.env.isSandbox ? 'sandbox' : 'provider' },
    });
    return {
      mobile,
      purpose,
      expiresAt: record.expiresAt,
      ...(this.env.isSandbox ? { sandboxCode: code, channel: 'sandbox' as const } : { channel: 'sms' as const }),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const now = new Date();
    const challenge = [...this.store.otpChallenges]
      .reverse()
      .find((row) => row.mobile === dto.mobile && row.purpose === 'login' && !row.consumedAt);
    if (!challenge) throw new BadRequestException('No active code for this number. Request a new code.');
    if (challenge.expiresAt <= now) {
      challenge.consumedAt = now;
      throw new BadRequestException('Code expired. Request a new code.');
    }
    if (challenge.codeHash !== hashOtpCode(dto.code, this.env.otpPepper)) {
      challenge.attempts += 1;
      if (challenge.attempts >= 5) challenge.consumedAt = now;
      throw new UnauthorizedException(challenge.attempts >= 5 ? 'Too many attempts. Request a new code.' : 'Invalid code.');
    }
    challenge.consumedAt = now;

    let user = this.store.users.find((row) => row.mobile === dto.mobile);
    if (!user) {
      user = {
        id: this.store.nextId('user'),
        mobile: dto.mobile,
        displayName: dto.displayName?.trim() || 'Borrower (OTP)',
        kind: 'borrower',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      this.store.users.push(user);
      const secEntity = this.store.organizations.find((org) => org.type !== 'cooperative');
      if (secEntity) {
        this.store.userEntityRoles.push({ userId: user.id, entityId: secEntity.id, roleId: 'role_borrower' });
      }
    }
    if (user.status !== 'active') {
      this.recordLogin({ userId: user.id, usernameAttempted: dto.mobile, method: 'otp', success: false, failureReason: 'inactive' });
      throw new ForbiddenException('Account is not active. Contact your administrator.');
    }
    if (this.isLocked(user, now)) {
      this.recordLogin({ userId: user.id, usernameAttempted: dto.mobile, method: 'otp', success: false, failureReason: 'locked' });
      throw new UnauthorizedException('Account temporarily locked due to repeated failed sign-ins. Try again later.');
    }
    this.recordLogin({ userId: user.id, usernameAttempted: dto.mobile, method: 'otp', success: true });
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.otp.verified', recordType: 'user', recordId: user.id });
    return this.issueTokens(user);
  }

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    if (this.store.users.some((row) => row.email?.toLowerCase() === email)) {
      throw new ConflictException('An account with this email already exists.');
    }
    if (dto.mobile && this.store.users.some((row) => row.mobile === dto.mobile)) {
      throw new ConflictException('An account with this mobile number already exists.');
    }
    assertStrongPassword(dto.password, [email]);
    const now = new Date();
    const user: UserRecord = {
      id: this.store.nextId('user'),
      email,
      mobile: dto.mobile,
      displayName: dto.displayName,
      kind: 'borrower',
      passwordHash: hashPassword(dto.password),
      passwordChangedAt: now,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    this.store.users.push(user);
    const secEntity = this.store.organizations.find((org) => org.type !== 'cooperative');
    if (secEntity) {
      this.store.userEntityRoles.push({ userId: user.id, entityId: secEntity.id, roleId: 'role_borrower' });
    }
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.registered', recordType: 'user', recordId: user.id });
    return this.issueTokens(user);
  }

  async login(dto: LoginDto) {
    const identifier = (dto.usernameOrEmail ?? dto.email ?? '').trim();
    if (!identifier) throw new BadRequestException('Enter your username or email.');
    const now = new Date();
    const user = this.findByIdentifier(identifier);

    if (!user) {
      this.recordLogin({ usernameAttempted: identifier, method: 'password', success: false, failureReason: 'unknown_user' });
      throw new UnauthorizedException('Invalid username/email or password.');
    }
    if (this.isLocked(user, now)) {
      this.recordLogin({ userId: user.id, usernameAttempted: identifier, method: 'password', success: false, failureReason: 'locked' });
      throw new UnauthorizedException('Account temporarily locked due to repeated failed sign-ins. Try again later.');
    }
    if (!user.passwordHash || !verifyPassword(dto.password, user.passwordHash)) {
      user.failedLoginAttempts = (user.failedLoginAttempts ?? 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.loginLockedUntil = new Date(now.getTime() + 15 * 60 * 1000);
        user.failedLoginAttempts = 0;
        this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.login_locked', recordType: 'user', recordId: user.id });
      }
      this.recordLogin({ userId: user.id, usernameAttempted: identifier, method: 'password', success: false, failureReason: 'invalid_password' });
      throw new UnauthorizedException('Invalid username/email or password.');
    }
    if (user.status !== 'active') {
      this.recordLogin({ userId: user.id, usernameAttempted: identifier, method: 'password', success: false, failureReason: 'inactive' });
      throw new ForbiddenException('Account is not active. Contact your administrator.');
    }
    user.failedLoginAttempts = 0;
    user.loginLockedUntil = undefined;
    if (user.totpEnabledAt) {
      this.recordLogin({ userId: user.id, usernameAttempted: identifier, method: 'password', success: true, failureReason: 'mfa_required' });
      this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.mfa_challenge_issued', recordType: 'user', recordId: user.id });
      return { requiresMfa: true as const, mfaToken: signMfaToken(user.id, this.env.jwtSecret), expiresIn: 300 };
    }
    this.recordLogin({ userId: user.id, usernameAttempted: identifier, method: 'password', success: true });
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.login', recordType: 'user', recordId: user.id });
    return this.issueTokens(user);
  }

  enrollMfa(userId: string) {
    const user = this.store.users.find((row) => row.id === userId);
    if (!user) throw new UnauthorizedException('Invalid or expired access token.');
    if (user.totpEnabledAt) throw new ConflictException('MFA is already enabled for this account.');
    user.totpSecret = generateTotpSecret();
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.mfa_enrolled', recordType: 'user', recordId: user.id });
    return {
      secret: user.totpSecret,
      otpauthUrl: otpauthUrl(user.totpSecret, user.email ?? user.username ?? user.displayName),
    };
  }

  enableMfa(userId: string, code: string) {
    const user = this.store.users.find((row) => row.id === userId);
    if (!user || !user.totpSecret) throw new BadRequestException('Start MFA enrollment first.');
    if (!verifyTotp(user.totpSecret, code)) throw new UnauthorizedException('Invalid MFA code.');
    user.totpEnabledAt = new Date();
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.mfa_enabled', recordType: 'user', recordId: user.id });
    return { mfaEnabled: true };
  }

  async verifyMfa(mfaToken: string, code: string) {
    let userId: string;
    try {
      userId = verifyMfaToken(mfaToken, this.env.jwtSecret).sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired MFA token.');
    }
    const user = this.store.users.find((row) => row.id === userId);
    if (!user || !user.totpSecret || !user.totpEnabledAt) throw new UnauthorizedException('Invalid or expired MFA token.');
    if (user.status !== 'active') {
      this.recordLogin({ userId: user.id, usernameAttempted: user.username ?? user.email ?? user.id, method: 'mfa', success: false, failureReason: 'inactive' });
      throw new ForbiddenException('Account is not active. Contact your administrator.');
    }
    if (!verifyTotp(user.totpSecret, code)) {
      this.recordLogin({ userId: user.id, usernameAttempted: user.username ?? user.email ?? user.id, method: 'mfa', success: false, failureReason: 'invalid_mfa' });
      throw new UnauthorizedException('Invalid MFA code.');
    }
    this.recordLogin({ userId: user.id, usernameAttempted: user.username ?? user.email ?? user.id, method: 'mfa', success: true });
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.mfa_verified', recordType: 'user', recordId: user.id });
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string) {
    const now = new Date();
    const hash = sha256(refreshToken);
    const session = this.store.sessions.find((row) => row.refreshTokenHash === hash);
    if (!session) throw new UnauthorizedException('Invalid or expired refresh token.');
    if (session.revokedAt) {
      // Reuse of a rotated token: revoke the whole session family.
      const familyId = session.familyId ?? session.id;
      for (const row of this.store.sessions) {
        if ((row.familyId ?? row.id) === familyId && !row.revokedAt) {
          row.revokedAt = now;
          row.revokedReason = 'refresh_reuse_detected';
        }
      }
      this.audit.record({
        actorUserId: session.userId,
        actorLabel: session.userId,
        action: 'auth.refresh_reuse_detected',
        recordType: 'session',
        recordId: session.id,
      });
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }
    if (session.expiresAt <= now || this.absoluteExpired(session, now) || this.idleExpired(session, now)) {
      session.revokedAt = now;
      session.revokedReason = 'expired';
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }
    const user = this.store.users.find((row) => row.id === session.userId);
    if (!user || user.status !== 'active') throw new UnauthorizedException('Invalid or expired refresh token.');
    session.revokedAt = now;
    session.revokedReason = 'rotated';
    this.recordLogin({ userId: user.id, usernameAttempted: user.username ?? user.email ?? user.id, method: 'refresh', success: true });
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.refresh_rotated', recordType: 'session', recordId: session.id });
    return this.issueTokens(user, { rotatedFromId: session.id, familyId: session.familyId ?? session.id });
  }

  async changePassword(user: AuthenticatedUser, dto: ChangePasswordDto) {
    const target = this.store.users.find((row) => row.id === user.id);
    if (!target) throw new UnauthorizedException('Invalid or expired access token.');
    if (!target.passwordHash || !verifyPassword(dto.currentPassword, target.passwordHash)) {
      throw new BadRequestException('Current password is incorrect.');
    }
    this.assertPasswordNotReused(target, dto.newPassword);
    assertStrongPassword(dto.newPassword, [target.username, target.email, target.employeeNo]);
    const now = new Date();
    this.rememberPassword(target, now);
    target.passwordHash = hashPassword(dto.newPassword);
    target.passwordChangedAt = now;
    target.mustChangePassword = false;
    target.updatedAt = now;
    this.revokeSessions(target.id, 'password_changed', user.sessionId);
    this.audit.record({ actorUserId: target.id, actorLabel: target.displayName, action: 'auth.password_changed', recordType: 'user', recordId: target.id });
    return { changed: true };
  }

  async requestPasswordReset(identifier: string) {
    const value = identifier.trim();
    if (!value) throw new BadRequestException('Enter your username or email.');
    const user = this.findByIdentifier(value);
    const response: Record<string, unknown> = {
      requested: true,
      message: 'If the account exists, a password reset has been sent.',
      expiresInMinutes: this.env.passwordResetTtlMinutes,
    };
    if (user && user.status === 'active') {
      const now = new Date();
      for (const token of this.store.passwordResetTokens) {
        if (token.userId === user.id && !token.usedAt) token.usedAt = now;
      }
      const token = randomOpaqueToken(32);
      this.store.passwordResetTokens.push({
        id: this.store.nextId('prt'),
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(now.getTime() + this.env.passwordResetTtlMinutes * 60_000),
        createdAt: now,
      });
      this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.password_reset_requested', recordType: 'user', recordId: user.id });
      if (this.env.isSandbox) {
        response.resetToken = token;
        response.channel = 'sandbox';
      } else {
        response.channel = 'email';
      }
    } else {
      this.audit.record({ actorLabel: 'Anonymous', action: 'auth.password_reset_requested_unknown', recordType: 'user', metadata: { identifier: value.slice(0, 64) } });
    }
    return response;
  }

  async resetPassword(dto: ResetPasswordDto) {
    const now = new Date();
    const hash = sha256(dto.token);
    const record = this.store.passwordResetTokens.find((row) => row.tokenHash === hash && !row.usedAt);
    if (!record || record.expiresAt <= now) {
      throw new BadRequestException('This reset link is invalid or has expired. Request a new one.');
    }
    const user = this.store.users.find((row) => row.id === record.userId);
    if (!user || user.status !== 'active') throw new BadRequestException('This reset link is invalid or has expired. Request a new one.');
    this.assertPasswordNotReused(user, dto.newPassword);
    assertStrongPassword(dto.newPassword, [user.username, user.email, user.employeeNo]);
    this.rememberPassword(user, now);
    user.passwordHash = hashPassword(dto.newPassword);
    user.passwordChangedAt = now;
    user.mustChangePassword = Boolean(record.requestedByUserId);
    user.failedLoginAttempts = 0;
    user.loginLockedUntil = undefined;
    user.updatedAt = now;
    record.usedAt = now;
    this.revokeSessions(user.id, 'password_reset');
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'auth.password_reset_completed', recordType: 'user', recordId: user.id });
    return { reset: true };
  }

  private assertPasswordNotReused(user: UserRecord, nextPassword: string): void {
    if (user.passwordHash && verifyPassword(nextPassword, user.passwordHash)) {
      throw new BadRequestException('Choose a password you have not used recently.');
    }
    for (const previous of user.passwordHashHistory ?? []) {
      if (verifyPassword(nextPassword, previous)) {
        throw new BadRequestException('Choose a password you have not used recently.');
      }
    }
  }

  private rememberPassword(user: UserRecord, _now: Date): void {
    if (!user.passwordHash) return;
    user.passwordHashHistory = [user.passwordHash, ...(user.passwordHashHistory ?? [])].slice(0, 3);
  }

  async logout(userId: string, refreshToken?: string) {
    const hash = refreshToken ? sha256(refreshToken) : null;
    const now = new Date();
    for (const session of this.store.sessions) {
      if (session.userId === userId && !session.revokedAt && (!hash || session.refreshTokenHash === hash)) {
        session.revokedAt = now;
        session.revokedReason = 'logout';
      }
    }
    const user = this.store.users.find((row) => row.id === userId);
    this.audit.record({ actorUserId: userId, actorLabel: user?.displayName ?? userId, action: 'auth.logout', recordType: 'user', recordId: userId });
    return { loggedOut: true };
  }

  authenticateAccessToken(token: string): AuthenticatedUser {
    let payload: AccessTokenPayload;
    try {
      payload = verifyAccessToken(token, this.env.jwtSecret);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
    const user = this.store.users.find((row) => row.id === payload.sub);
    if (!user || user.status !== 'active') throw new UnauthorizedException('Invalid or expired access token.');
    if (payload.sid) {
      const now = new Date();
      const session = this.store.sessions.find((row) => row.id === payload.sid);
      if (!session || session.revokedAt) throw new UnauthorizedException('Your session has ended. Sign in again.');
      if (session.expiresAt <= now || this.absoluteExpired(session, now) || this.idleExpired(session, now)) {
        session.revokedAt = now;
        session.revokedReason = 'expired';
        throw new UnauthorizedException('Your session has expired. Sign in again.');
      }
      session.lastSeenAt = now;
    }
    return { ...this.buildContext(user), sessionId: payload.sid };
  }
}
