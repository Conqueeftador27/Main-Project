import { randomInt } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { assertStrongPassword } from '../common/password-policy';
import { hashPassword, randomOpaqueToken } from '../common/security';
import { AuditService } from '../audit/audit.service';
import { RoleRecord, StoreService, UserEntityRoleRecord, UserRecord, UserStatus } from '../store/store.service';
import { AssignmentDto, CreateUserDto, UpdateUserDto } from './dto';

interface ListUsersFilter {
  q?: string;
  kind?: 'employee' | 'borrower';
  status?: UserStatus;
}

const DEPARTMENTS = ['Administration', 'Credit', 'Operations', 'Finance', 'Collections', 'Compliance', 'Information Technology'];

@Injectable()
export class UsersService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
  ) {}

  private hasPermission(actor: AuthenticatedUser, code: string): boolean {
    return actor.permissions.includes(code);
  }

  private assertPermission(actor: AuthenticatedUser, code: string): void {
    if (!this.hasPermission(actor, code)) {
      throw new ForbiddenException(`Missing permission: ${code}`);
    }
  }

  private entityIdsOf(userId: string): string[] {
    return [...new Set(this.store.userEntityRoles.filter((row) => row.userId === userId).map((row) => row.entityId))];
  }

  private assignmentsOf(userId: string): UserEntityRoleRecord[] {
    return this.store.userEntityRoles.filter((row) => row.userId === userId);
  }

  private rolesOf(userId: string): RoleRecord[] {
    const roleIds = new Set(this.assignmentsOf(userId).map((row) => row.roleId));
    return this.store.roles.filter((role) => roleIds.has(role.id));
  }

  private kindOf(user: UserRecord): 'employee' | 'borrower' {
    if (user.kind) return user.kind;
    return this.rolesOf(user.id).some((role) => role.code === 'borrower') ? 'borrower' : 'employee';
  }

  private assertInScope(actor: AuthenticatedUser, target: UserRecord): void {
    const targetEntities = this.entityIdsOf(target.id);
    if (!targetEntities.some((entityId) => actor.entityIds.includes(entityId))) {
      throw new ForbiddenException('User is outside your entity scope.');
    }
  }

  private target(actor: AuthenticatedUser, id: string): UserRecord {
    const user = this.store.users.find((row) => row.id === id);
    if (!user) throw new NotFoundException('User not found.');
    this.assertInScope(actor, user);
    return user;
  }

  private displayNameOf(user: UserRecord): string {
    const parts = [user.firstName, user.middleName, user.lastName].filter((part): part is string => Boolean(part?.trim()));
    return parts.length ? parts.join(' ') : user.displayName;
  }

  private safeUser(user: UserRecord) {
    const assignments = this.assignmentsOf(user.id).map((row) => {
      const role = this.store.roles.find((candidate) => candidate.id === row.roleId);
      return {
        entityId: row.entityId,
        roleCode: role?.code ?? 'unknown',
        roleName: role?.name ?? 'Unknown role',
        employeeNo: row.employeeNo ?? user.employeeNo,
        department: row.department,
        jobTitle: row.jobTitle,
        branchId: row.branchId,
        status: row.status ?? 'active',
      };
    });
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      displayName: user.displayName,
      firstName: user.firstName,
      middleName: user.middleName,
      lastName: user.lastName,
      employeeNo: assignments[0]?.employeeNo ?? user.employeeNo,
      kind: this.kindOf(user),
      status: user.status,
      mustChangePassword: Boolean(user.mustChangePassword),
      mfaEnabled: Boolean(user.totpEnabledAt),
      lastLoginAt: user.lastLoginAt,
      lockedAt: user.lockedAt,
      loginLockedUntil: user.loginLockedUntil,
      lockReason: user.lockReason,
      deactivatedAt: user.deactivatedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      entityIds: this.entityIdsOf(user.id),
      roles: this.rolesOf(user.id).map((role) => role.code),
      assignments,
    };
  }

  private assertUniqueUsername(username: string, excludeUserId?: string): void {
    const value = username.toLowerCase();
    if (this.store.users.some((row) => row.id !== excludeUserId && (row.username?.toLowerCase() === value || row.email?.toLowerCase() === value))) {
      throw new ConflictException('That username is already in use.');
    }
  }

  private assertUniqueEmail(email: string, excludeUserId?: string): void {
    const value = email.toLowerCase();
    if (this.store.users.some((row) => row.id !== excludeUserId && (row.email?.toLowerCase() === value || row.username?.toLowerCase() === value))) {
      throw new ConflictException('That email address is already in use.');
    }
  }

  private assertUniqueMobile(mobile: string, excludeUserId?: string): void {
    if (this.store.users.some((row) => row.id !== excludeUserId && row.mobile === mobile)) {
      throw new ConflictException('That mobile number is already in use.');
    }
  }

  private roleByCode(code: string): RoleRecord {
    const role = this.store.roles.find((row) => row.code === code);
    if (!role) throw new BadRequestException(`Unknown role: ${code}`);
    return role;
  }

  private guardLastSuperAdmin(target: UserRecord, nextRoleCodes: string[]): void {
    const currentlySuper = this.rolesOf(target.id).some((role) => role.code === 'super_admin');
    if (!currentlySuper || nextRoleCodes.includes('super_admin')) return;
    const others = this.store.users.filter(
      (user) => user.id !== target.id && user.status === 'active' && this.rolesOf(user.id).some((role) => role.code === 'super_admin'),
    );
    if (others.length === 0) {
      throw new BadRequestException('At least one active Super Administrator must remain.');
    }
  }

  listUsers(actor: AuthenticatedUser, filter: ListUsersFilter = {}) {
    const q = filter.q?.trim().toLowerCase();
    return this.store.users
      .filter((user) => this.entityIdsOf(user.id).some((entityId) => actor.entityIds.includes(entityId)))
      .filter((user) => (filter.kind ? this.kindOf(user) === filter.kind : true))
      .filter((user) => (filter.status ? user.status === filter.status : true))
      .filter((user) => {
        if (!q) return true;
        return [user.displayName, user.username, user.email, user.employeeNo, user.mobile]
          .filter((value): value is string => Boolean(value))
          .some((value) => value.toLowerCase().includes(q));
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
      .map((user) => this.safeUser(user));
  }

  getUser(actor: AuthenticatedUser, id: string) {
    return this.safeUser(this.target(actor, id));
  }

  options(actor: AuthenticatedUser) {
    return {
      roles: this.store.roles
        .filter((role) => role.code !== 'borrower')
        .map((role) => ({ code: role.code, name: role.name })),
      entities: this.store.organizations
        .filter((entity) => actor.entityIds.includes(entity.id))
        .map((entity) => ({ id: entity.id, name: entity.legalName, status: entity.status })),
      departments: DEPARTMENTS,
      branches: [] as Array<{ id: string; name: string }>,
    };
  }

  createUser(actor: AuthenticatedUser, dto: CreateUserDto) {
    this.assertPermission(actor, 'users:create');
    const username = dto.username.trim().toLowerCase();
    const email = dto.email?.trim().toLowerCase();
    const role = this.roleByCode(dto.roleCode);
    if (role.code === 'borrower') {
      throw new BadRequestException('Borrower accounts self-register and cannot be created here.');
    }
    if (!actor.entityIds.includes(dto.entityId)) {
      throw new ForbiddenException('You cannot create a user outside your entity scope.');
    }
    this.assertUniqueUsername(username);
    if (email) this.assertUniqueEmail(email);
    if (dto.mobile) this.assertUniqueMobile(dto.mobile);
    assertStrongPassword(dto.password, [username, email, dto.employeeNo]);

    const now = new Date();
    const user: UserRecord = {
      id: this.store.nextId('user'),
      username,
      email,
      mobile: dto.mobile,
      displayName: [dto.firstName, dto.middleName, dto.lastName].filter(Boolean).join(' ').trim(),
      firstName: dto.firstName.trim(),
      middleName: dto.middleName?.trim(),
      lastName: dto.lastName.trim(),
      employeeNo: dto.employeeNo?.trim(),
      kind: 'employee',
      passwordHash: hashPassword(dto.password),
      passwordHashHistory: [],
      mustChangePassword: true,
      passwordChangedAt: now,
      status: 'active',
      createdByUserId: actor.id,
      createdAt: now,
      updatedAt: now,
    };
    this.store.users.push(user);
    this.store.userEntityRoles.push({
      userId: user.id,
      entityId: dto.entityId,
      roleId: role.id,
      employeeNo: dto.employeeNo?.trim(),
      department: dto.department?.trim(),
      jobTitle: dto.jobTitle?.trim() ?? role.name,
      branchId: dto.branchId?.trim(),
      status: 'active',
      validFrom: now,
    });
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      entityId: dto.entityId,
      action: 'users.created',
      recordType: 'user',
      recordId: user.id,
      metadata: { username, roleCode: role.code, employeeNo: user.employeeNo ?? null },
    });
    return this.safeUser(user);
  }

  updateUser(actor: AuthenticatedUser, id: string, dto: UpdateUserDto) {
    this.assertPermission(actor, 'users:edit');
    const target = this.target(actor, id);
    const before = {
      displayName: target.displayName,
      email: target.email ?? null,
      mobile: target.mobile ?? null,
      employeeNo: target.employeeNo ?? null,
    };
    const email = dto.email?.trim().toLowerCase();
    if (email && email !== target.email?.toLowerCase()) {
      this.assertUniqueEmail(email, target.id);
    }
    if (dto.mobile && dto.mobile !== target.mobile) {
      this.assertUniqueMobile(dto.mobile, target.id);
    }
    const now = new Date();
    if (dto.firstName !== undefined) target.firstName = dto.firstName.trim();
    if (dto.middleName !== undefined) target.middleName = dto.middleName.trim() || undefined;
    if (dto.lastName !== undefined) target.lastName = dto.lastName.trim();
    if (dto.firstName !== undefined || dto.middleName !== undefined || dto.lastName !== undefined) {
      target.displayName = this.displayNameOf(target);
    }
    if (dto.email !== undefined) target.email = email || undefined;
    if (dto.mobile !== undefined) target.mobile = dto.mobile || undefined;
    if (dto.employeeNo !== undefined) target.employeeNo = dto.employeeNo.trim() || undefined;
    target.updatedAt = now;

    for (const assignment of this.assignmentsOf(target.id)) {
      if (!actor.entityIds.includes(assignment.entityId)) continue;
      if (dto.employeeNo !== undefined) assignment.employeeNo = dto.employeeNo.trim() || undefined;
      if (dto.department !== undefined) assignment.department = dto.department.trim() || undefined;
      if (dto.jobTitle !== undefined) assignment.jobTitle = dto.jobTitle.trim() || undefined;
      if (dto.branchId !== undefined) assignment.branchId = dto.branchId.trim() || undefined;
    }

    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      action: 'users.updated',
      recordType: 'user',
      recordId: target.id,
      metadata: {
        before,
        after: {
          displayName: target.displayName,
          email: target.email ?? null,
          mobile: target.mobile ?? null,
          employeeNo: target.employeeNo ?? null,
        },
      },
    });
    return this.safeUser(target);
  }

  setStatus(actor: AuthenticatedUser, id: string, status: UserStatus, reason?: string) {
    this.assertPermission(actor, 'users:write');
    if (actor.id === id) {
      throw new BadRequestException('You cannot change your own account status.');
    }
    const target = this.target(actor, id);
    const now = new Date();
    if (status !== 'active') {
      this.revokeAllSessions(target.id, status === 'deactivated' ? 'deactivated' : 'suspended');
    }
    target.status = status;
    target.updatedAt = now;
    if (status === 'deactivated') {
      target.deactivatedAt = now;
      target.deactivatedByUserId = actor.id;
    } else if (status === 'active') {
      target.deactivatedAt = undefined;
      target.deactivatedByUserId = undefined;
      target.lockedAt = undefined;
      target.lockedByUserId = undefined;
      target.lockReason = undefined;
      target.loginLockedUntil = undefined;
      target.failedLoginAttempts = 0;
    }
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      action: status === 'active' ? 'users.reactivated' : status === 'deactivated' ? 'users.deactivated' : 'users.suspended',
      recordType: 'user',
      recordId: target.id,
      metadata: { reason: reason ?? null, username: target.username ?? null },
    });
    return this.safeUser(target);
  }

  lockUser(actor: AuthenticatedUser, id: string, reason: string) {
    this.assertPermission(actor, 'users:lock');
    if (actor.id === id) throw new BadRequestException('You cannot lock your own account.');
    const target = this.target(actor, id);
    const now = new Date();
    target.lockedAt = now;
    target.lockedByUserId = actor.id;
    target.lockReason = reason;
    target.updatedAt = now;
    this.revokeAllSessions(target.id, 'locked');
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      action: 'users.locked',
      recordType: 'user',
      recordId: target.id,
      metadata: { reason },
    });
    return this.safeUser(target);
  }

  unlockUser(actor: AuthenticatedUser, id: string) {
    this.assertPermission(actor, 'users:lock');
    const target = this.target(actor, id);
    target.lockedAt = undefined;
    target.lockedByUserId = undefined;
    target.lockReason = undefined;
    target.loginLockedUntil = undefined;
    target.failedLoginAttempts = 0;
    target.updatedAt = new Date();
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      action: 'users.unlocked',
      recordType: 'user',
      recordId: target.id,
    });
    return this.safeUser(target);
  }

  issuePasswordReset(actor: AuthenticatedUser, id: string, reason?: string) {
    this.assertPermission(actor, 'users:reset-password');
    if (actor.id === id) throw new BadRequestException('Use Change Password for your own account.');
    const target = this.target(actor, id);
    const temporaryPassword = `Tmp-${randomOpaqueToken(10)}-${randomInt(10, 100)}`;
    assertStrongPassword(temporaryPassword, [target.username, target.email, target.employeeNo]);
    const now = new Date();
    if (target.passwordHash) {
      target.passwordHashHistory = [target.passwordHash, ...(target.passwordHashHistory ?? [])].slice(0, 3);
    }
    target.passwordHash = hashPassword(temporaryPassword);
    target.passwordChangedAt = now;
    target.mustChangePassword = true;
    target.failedLoginAttempts = 0;
    target.loginLockedUntil = undefined;
    target.updatedAt = now;
    this.revokeAllSessions(target.id, 'password_reset_by_admin');
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      action: 'users.password_reset_issued',
      recordType: 'user',
      recordId: target.id,
      metadata: { reason: reason ?? null },
    });
    return {
      userId: target.id,
      username: target.username ?? null,
      temporaryPassword,
      mustChangePassword: true,
      message: 'Share this temporary password through an approved channel. It is shown once.',
    };
  }

  setAssignments(actor: AuthenticatedUser, id: string, assignments: AssignmentDto[]) {
    this.assertPermission(actor, 'users:edit');
    if (actor.id === id) throw new BadRequestException('You cannot change your own role assignments.');
    const target = this.target(actor, id);
    const resolved: Array<{ assignment: AssignmentDto; role: RoleRecord }> = assignments.map((assignment) => {
      if (!actor.entityIds.includes(assignment.entityId)) {
        throw new ForbiddenException('An assignment is outside your entity scope.');
      }
      const role = this.roleByCode(assignment.roleCode);
      if (role.code === 'borrower') {
        throw new BadRequestException('Borrower assignments are managed by registration.');
      }
      return { assignment, role };
    });
    this.guardLastSuperAdmin(target, resolved.map((item) => item.role.code));
    const now = new Date();
    const before = this.assignmentsOf(target.id).map((row) => ({
      entityId: row.entityId,
      roleCode: this.store.roles.find((role) => role.id === row.roleId)?.code ?? 'unknown',
      department: row.department ?? null,
      jobTitle: row.jobTitle ?? null,
    }));
    this.store.userEntityRoles = this.store.userEntityRoles.filter((row) => row.userId !== target.id);
    for (const { assignment, role } of resolved) {
      this.store.userEntityRoles.push({
        userId: target.id,
        entityId: assignment.entityId,
        roleId: role.id,
        employeeNo: assignment.employeeNo?.trim() ?? target.employeeNo,
        department: assignment.department?.trim(),
        jobTitle: assignment.jobTitle?.trim() ?? role.name,
        branchId: assignment.branchId?.trim(),
        status: 'active',
        validFrom: now,
      });
    }
    target.updatedAt = now;
    this.revokeAllSessions(target.id, 'role_changed');
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      action: 'users.assignments_changed',
      recordType: 'user',
      recordId: target.id,
      metadata: {
        before,
        after: resolved.map(({ assignment, role }) => ({
          entityId: assignment.entityId,
          roleCode: role.code,
          department: assignment.department ?? null,
          jobTitle: assignment.jobTitle ?? null,
        })),
      },
    });
    return this.safeUser(target);
  }

  listSessions(actor: AuthenticatedUser, id: string) {
    this.assertPermission(actor, 'users:view-history');
    const target = this.target(actor, id);
    return this.store.sessions
      .filter((session) => session.userId === target.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 50)
      .map((session) => ({
        id: session.id,
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
        expiresAt: session.expiresAt,
        absoluteExpiresAt: session.absoluteExpiresAt,
        revokedAt: session.revokedAt,
        revokedReason: session.revokedReason,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        current: session.id === actor.sessionId,
      }));
  }

  revokeSession(actor: AuthenticatedUser, id: string, sessionId: string) {
    this.assertPermission(actor, 'users:lock');
    const target = this.target(actor, id);
    const session = this.store.sessions.find((row) => row.id === sessionId && row.userId === target.id);
    if (!session) throw new NotFoundException('Session not found.');
    if (!session.revokedAt) {
      session.revokedAt = new Date();
      session.revokedReason = 'revoked_by_admin';
    }
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      action: 'users.session_revoked',
      recordType: 'session',
      recordId: session.id,
      metadata: { userId: target.id },
    });
    return { revoked: true };
  }

  listLoginHistory(actor: AuthenticatedUser, id: string, limit = 100) {
    this.assertPermission(actor, 'users:view-history');
    const target = this.target(actor, id);
    return this.store.loginHistory
      .filter((row) => row.userId === target.id)
      .slice(0, Math.min(Math.max(limit, 1), 200));
  }

  listActivity(actor: AuthenticatedUser, id: string, limit = 100) {
    this.assertPermission(actor, 'users:view-history');
    const target = this.target(actor, id);
    return this.audit.listForUser(actor.entityIds, target.id, limit);
  }

  private revokeAllSessions(userId: string, reason: string): void {
    const now = new Date();
    for (const session of this.store.sessions) {
      if (session.userId === userId && !session.revokedAt) {
        session.revokedAt = now;
        session.revokedReason = reason;
      }
    }
  }
}
