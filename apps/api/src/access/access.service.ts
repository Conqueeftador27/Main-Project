import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import {
  ACCESS_LEVELS,
  ACCESS_MODULES,
  AccessLevel,
  AccessScope,
  levelActions,
  permissionCodesForLevel,
} from './access-catalog';
import { ApprovalPolicyRecord, RoleModuleAccessRecord, StoreService } from '../store/store.service';
import { CreateRoleDto, SetRoleModuleDto, UpdatePolicyDto, UpdateRoleDto } from './dto';

const SCOPE_RANK: Record<AccessScope, number> = { pending: 0, own: 1, assigned: 2, branch: 3, all: 4 };

@Injectable()
export class AccessService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    @Inject(ENVIRONMENT) private readonly env: EnvironmentConfig,
  ) {}

  catalog() {
    return {
      modules: ACCESS_MODULES,
      levels: ACCESS_LEVELS,
      scopes: [
        { value: 'all', label: 'All records' },
        { value: 'branch', label: 'Own branch' },
        { value: 'assigned', label: 'Assigned to me' },
        { value: 'own', label: 'Created by me' },
        { value: 'pending', label: 'Pending my action' },
      ],
      demoPassword: this.env.isProduction ? undefined : 'Demo123!',
    };
  }

  private roleIds(user: AuthenticatedUser): string[] {
    return this.store.roles.filter((role) => user.roles.includes(role.code)).map((role) => role.id);
  }

  roleAssignments(user: AuthenticatedUser): Array<{ roleId: string; roleCode: string; branchId?: string; department?: string }> {
    const rows = this.store.userEntityRoles.filter((row) => row.userId === user.id);
    return rows.map((row) => ({
      roleId: row.roleId,
      roleCode: this.store.roles.find((role) => role.id === row.roleId)?.code ?? '',
      branchId: row.branchId,
      department: row.department,
    }));
  }

  branchOf(user: AuthenticatedUser): string | undefined {
    const rows = this.store.userEntityRoles.filter((row) => row.userId === user.id);
    return rows.find((row) => row.branchId)?.branchId;
  }

  /** Most permissive access level a user holds for a module across all assigned roles. */
  levelFor(user: AuthenticatedUser, moduleKey: string): AccessLevel {
    const roleIds = this.roleIds(user);
    const rows = this.store.roleModuleAccess.filter((row) => roleIds.includes(row.roleId) && row.moduleKey === moduleKey);
    if (!rows.length) return 'none';
    const order: AccessLevel[] = ['none', 'view', 'create', 'edit', 'review', 'recommend', 'approve', 'process', 'manage', 'full'];
    return rows.reduce((best, row) => (order.indexOf(row.level) > order.indexOf(best) ? row.level : best), 'none' as AccessLevel);
  }

  scopeFor(user: AuthenticatedUser, moduleKey: string): AccessScope {
    const roleIds = this.roleIds(user);
    const rows = this.store.roleModuleAccess.filter((row) => roleIds.includes(row.roleId) && row.moduleKey === moduleKey);
    if (!rows.length) return 'own';
    return rows.reduce((best, row) => (SCOPE_RANK[row.scope] > SCOPE_RANK[best] ? row.scope : best), 'pending' as AccessScope);
  }

  hasLevel(user: AuthenticatedUser, moduleKey: string, level: AccessLevel): boolean {
    const order: AccessLevel[] = ['none', 'view', 'create', 'edit', 'review', 'recommend', 'approve', 'process', 'manage', 'full'];
    return order.indexOf(this.levelFor(user, moduleKey)) >= order.indexOf(level);
  }

  /** Roles available for the employee-assignment and role-management screens. */
  listRoles() {
    return this.store.roles
      .filter((role) => role.code !== 'borrower')
      .map((role) => ({
        id: role.id,
        code: role.code,
        name: role.name,
        description: role.description ?? '',
        isSystem: Boolean(role.isSystem),
        rank: role.rank ?? 0,
        status: role.status ?? 'active',
        userCount: this.store.userEntityRoles.filter((row) => row.roleId === role.id && row.status !== 'inactive').length,
      }))
      .sort((a, b) => b.rank - a.rank);
  }

  createRole(user: AuthenticatedUser, dto: CreateRoleDto) {
    if (this.store.roles.some((role) => role.code === dto.code)) {
      throw new BadRequestException(`Role code ${dto.code} already exists.`);
    }
    const role = {
      id: this.store.nextId('role'),
      code: dto.code,
      name: dto.name,
      description: dto.description,
      isSystem: false,
      rank: dto.rank ?? 30,
      status: 'active' as const,
      createdAt: new Date(),
    };
    this.store.roles.push(role);
    for (const module of ACCESS_MODULES) {
      this.store.roleModuleAccess.push({
        roleId: role.id,
        moduleKey: module.key,
        level: 'none',
        scope: 'own',
        updatedAt: new Date(),
      });
    }
    for (const row of dto.modules ?? []) this.applyModuleAccess(role.id, row.moduleKey, row.level, row.scope);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      action: 'access.role_created',
      recordType: 'role',
      recordId: role.id,
      metadata: { code: role.code, name: role.name },
    });
    return role;
  }

  updateRole(user: AuthenticatedUser, roleId: string, dto: UpdateRoleDto) {
    const role = this.store.roles.find((row) => row.id === roleId);
    if (!role) throw new NotFoundException('Role not found.');
    if (role.code === 'super_admin' && dto.status === 'inactive') {
      throw new BadRequestException('The Super Administrator role cannot be deactivated.');
    }
    if (dto.name !== undefined) role.name = dto.name;
    if (dto.description !== undefined) role.description = dto.description;
    if (dto.status !== undefined) role.status = dto.status;
    if (dto.rank !== undefined) role.rank = dto.rank;
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      action: 'access.role_updated',
      recordType: 'role',
      recordId: role.id,
      metadata: dto as Record<string, unknown>,
    });
    return role;
  }

  private applyModuleAccess(roleId: string, moduleKey: string, level: AccessLevel, scope: AccessScope): void {
    const module = ACCESS_MODULES.find((row) => row.key === moduleKey);
    if (!module) throw new BadRequestException(`Unknown module ${moduleKey}.`);
    let row = this.store.roleModuleAccess.find((item) => item.roleId === roleId && item.moduleKey === moduleKey);
    if (!row) {
      row = { roleId, moduleKey, level, scope, updatedAt: new Date() } as RoleModuleAccessRecord;
      this.store.roleModuleAccess.push(row);
    }
    row.level = level;
    row.scope = scope;
    row.updatedAt = new Date();

    // Keep backend permission enforcement in sync with the visible matrix.
    const moduleCodes = new Set(module.actions.map((action) => `${moduleKey}:${action}`));
    this.store.rolePermissions = this.store.rolePermissions.filter((grant) => {
      if (grant.roleId !== roleId) return true;
      const permission = this.store.permissions.find((item) => item.id === grant.permissionId);
      return !permission || !moduleCodes.has(permission.code);
    });
    const permissionByCode = new Map(this.store.permissions.map((item) => [item.code, item.id]));
    for (const action of levelActions(level)) {
      if (!module.actions.includes(action)) continue;
      const permissionId = permissionByCode.get(`${moduleKey}:${action}`);
      if (permissionId) this.store.rolePermissions.push({ roleId, permissionId });
    }
  }

  matrix() {
    const roles = this.listRoles();
    return {
      modules: ACCESS_MODULES,
      levels: ACCESS_LEVELS,
      scopes: [
        { value: 'all', label: 'All records' },
        { value: 'branch', label: 'Own branch' },
        { value: 'own', label: 'Created by me' },
        { value: 'assigned', label: 'Assigned to me' },
        { value: 'pending', label: 'Pending my action' },
      ],
      rows: roles.map((role) => ({
        roleId: role.id,
        roleCode: role.code,
        roleName: role.name,
        modules: Object.fromEntries(
          ACCESS_MODULES.map((module) => {
            const row = this.store.roleModuleAccess.find((item) => item.roleId === role.id && item.moduleKey === module.key);
            return [
              module.key,
              {
                level: row?.level ?? 'none',
                scope: row?.scope ?? 'own',
                permissions: permissionCodesForLevel(module.key, row?.level ?? 'none'),
              },
            ];
          }),
        ),
      })),
    };
  }

  setModule(user: AuthenticatedUser, roleId: string, dto: SetRoleModuleDto) {
    const role = this.store.roles.find((row) => row.id === roleId);
    if (!role) throw new NotFoundException('Role not found.');
    if (role.code === 'super_admin') {
      throw new ForbiddenException('The Super Administrator role always has full access and cannot be restricted.');
    }
    this.applyModuleAccess(roleId, dto.moduleKey, dto.level, dto.scope);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      action: 'access.matrix_updated',
      recordType: 'role',
      recordId: roleId,
      metadata: { moduleKey: dto.moduleKey, level: dto.level, scope: dto.scope, roleCode: role.code },
    });
    return this.matrix();
  }

  listPolicies() {
    return {
      policies: [...this.store.approvalPolicies].sort((a, b) =>
        `${a.kind}:${a.stage}:${a.minAmountPeso}`.localeCompare(`${b.kind}:${b.stage}:${b.minAmountPeso}`),
      ),
      roles: this.listRoles().filter((role) => ['branch_manager', 'senior_approver'].includes(role.code)),
    };
  }

  updatePolicy(user: AuthenticatedUser, policyId: string, dto: UpdatePolicyDto) {
    const policy = this.store.approvalPolicies.find((row) => row.id === policyId);
    if (!policy) throw new NotFoundException('Approval policy not found.');
    const changes = Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
    const next: ApprovalPolicyRecord = { ...policy, ...changes, updatedAt: new Date() };
    if (!next.roleCode) throw new BadRequestException('Role is required.');
    if (Number(next.minAmountPeso) > Number(next.maxAmountPeso)) {
      throw new BadRequestException('Minimum amount cannot exceed the maximum amount.');
    }
    const overlap = this.store.approvalPolicies.find(
      (row) =>
        row.id !== policy.id &&
        row.entityId === policy.entityId &&
        row.kind === policy.kind &&
        row.active &&
        next.active &&
        Number(next.minAmountPeso) <= Number(row.maxAmountPeso) &&
        Number(next.maxAmountPeso) >= Number(row.minAmountPeso),
    );
    if (overlap) {
      throw new BadRequestException(
        `Authority band overlaps ${overlap.roleCode} (₱${overlap.minAmountPeso}–₱${overlap.maxAmountPeso}).`,
      );
    }
    Object.assign(policy, changes, { updatedAt: new Date() });
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      action: 'access.policy_updated',
      recordType: 'approval_policy',
      recordId: policy.id,
      metadata: { ...dto, kind: policy.kind, stage: policy.stage },
    });
    return policy;
  }

  demoUsers() {
    if (this.env.isProduction) throw new NotFoundException();
    return this.store.users
      .filter((user) => user.username && user.kind === 'employee')
      .map((user) => {
        const assignment = this.store.userEntityRoles.find((row) => row.userId === user.id);
        const role = this.store.roles.find((row) => row.id === assignment?.roleId);
        return {
          id: user.id,
          username: user.username,
          email: user.email,
          displayName: user.displayName,
          roleCode: role?.code ?? '',
          roleName: role?.name ?? '',
          department: assignment?.department ?? '',
          jobTitle: assignment?.jobTitle ?? '',
          branchId: assignment?.branchId ?? '',
          demoPassword: 'Demo123!',
          sample: true,
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  demoReset(user: AuthenticatedUser, confirm: boolean) {
    if (confirm !== true) throw new BadRequestException('Confirmation is required to reset the demo data.');
    if (this.env.isProduction) throw new ForbiddenException('Demo reset is not available in production.');
    const result = this.store.resetDemoData(this.env);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      action: 'demo.data_reset',
      recordType: 'system',
      metadata: { applicationCount: result.applicationCount, userCount: result.userCount, sample: true },
    });
    return { ...result, message: 'Demo data restored to the original SAMPLE state.' };
  }

  contextFor(user: AuthenticatedUser) {
    return {
      user: {
        id: user.id,
        displayName: user.displayName,
        username: user.username,
        email: user.email,
        roles: user.roles,
        permissions: user.permissions,
        entityIds: user.entityIds,
      },
      modules: Object.fromEntries(
        ACCESS_MODULES.map((module) => {
          const level = this.levelFor(user, module.key);
          return [module.key, { level, scope: this.scopeFor(user, module.key), label: ACCESS_LEVELS.find((row) => row.value === level)?.label ?? level }];
        }),
      ),
      assignments: this.roleAssignments(user),
    };
  }
}
