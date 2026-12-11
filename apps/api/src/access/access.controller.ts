import { Body, Controller, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { AccessService } from './access.service';
import { CreateRoleDto, DemoResetDto, SetRoleModuleDto, UpdatePolicyDto, UpdateRoleDto } from './dto';

/** Public in the sandbox only: lets the demo switcher list SAMPLE accounts. */
@Controller('access')
export class DemoAccessController {
  constructor(private readonly access: AccessService) {}

  @Get('demo-users')
  demoUsers() {
    return this.access.demoUsers();
  }
}

@Controller('access')
@UseGuards(AuthGuard, PermissionsGuard)
export class AccessController {
  constructor(private readonly access: AccessService) {}

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.access.contextFor(user);
  }

  @Get('catalog')
  @RequirePermissions('settings:view')
  catalog() {
    return this.access.catalog();
  }

  @Get('roles')
  @RequirePermissions('users:view')
  roles() {
    return this.access.listRoles();
  }

  @Post('roles')
  @RequirePermissions('users:manage')
  createRole(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoleDto) {
    return this.access.createRole(user, dto);
  }

  @Patch('roles/:id')
  @RequirePermissions('users:manage')
  updateRole(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.access.updateRole(user, id, dto);
  }

  @Get('matrix')
  @RequirePermissions('users:view')
  matrix() {
    return this.access.matrix();
  }

  @Put('matrix/:roleId')
  @RequirePermissions('settings:manage')
  setModule(@CurrentUser() user: AuthenticatedUser, @Param('roleId') roleId: string, @Body() dto: SetRoleModuleDto) {
    return this.access.setModule(user, roleId, dto);
  }

  @Get('policies')
  @RequirePermissions('settings:view')
  policies() {
    return this.access.listPolicies();
  }

  @Put('policies/:id')
  @RequirePermissions('settings:manage')
  updatePolicy(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdatePolicyDto) {
    return this.access.updatePolicy(user, id, dto);
  }

  @Post('demo-reset')
  @RequirePermissions('settings:manage')
  demoReset(@CurrentUser() user: AuthenticatedUser, @Body() dto: DemoResetDto) {
    return this.access.demoReset(user, dto.confirm);
  }
}
