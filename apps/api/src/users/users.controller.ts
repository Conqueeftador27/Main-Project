import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { UsersService } from './users.service';
import { AdminResetPasswordDto, CreateUserDto, LockUserDto, SetAssignmentsDto, SetUserStatusDto, UpdateUserDto } from './dto';

@Controller('admin/users')
@UseGuards(AuthGuard, PermissionsGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions('users:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('q') q?: string,
    @Query('kind') kind?: 'employee' | 'borrower',
    @Query('status') status?: 'active' | 'suspended' | 'deactivated',
  ) {
    return this.users.listUsers(user, { q, kind, status });
  }

  @Get('options')
  @RequirePermissions('users:read')
  options(@CurrentUser() user: AuthenticatedUser) {
    return this.users.options(user);
  }

  @Post()
  @RequirePermissions('users:create')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateUserDto) {
    return this.users.createUser(user, dto);
  }

  @Get(':id')
  @RequirePermissions('users:read')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.users.getUser(user, id);
  }

  @Patch(':id')
  @RequirePermissions('users:edit')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.updateUser(user, id, dto);
  }

  @Post(':id/status')
  @RequirePermissions('users:write')
  setStatus(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: SetUserStatusDto) {
    return this.users.setStatus(user, id, dto.status, dto.reason);
  }

  @Post(':id/lock')
  @RequirePermissions('users:lock')
  lock(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: LockUserDto) {
    return this.users.lockUser(user, id, dto.reason);
  }

  @Post(':id/unlock')
  @RequirePermissions('users:lock')
  unlock(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.users.unlockUser(user, id);
  }

  @Post(':id/password-reset')
  @RequirePermissions('users:reset-password')
  resetPassword(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: AdminResetPasswordDto) {
    return this.users.issuePasswordReset(user, id, dto.reason);
  }

  @Put(':id/assignments')
  @RequirePermissions('users:edit')
  setAssignments(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: SetAssignmentsDto) {
    return this.users.setAssignments(user, id, dto.assignments);
  }

  @Get(':id/sessions')
  @RequirePermissions('users:view-history')
  sessions(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.users.listSessions(user, id);
  }

  @Delete(':id/sessions/:sessionId')
  @RequirePermissions('users:lock')
  revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.users.revokeSession(user, id, sessionId);
  }

  @Get(':id/login-history')
  @RequirePermissions('users:view-history')
  loginHistory(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Query('limit') limit?: string) {
    return this.users.listLoginHistory(user, id, limit ? Number.parseInt(limit, 10) : 100);
  }

  @Get(':id/activity')
  @RequirePermissions('users:view-history')
  activity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Query('limit') limit?: string) {
    return this.users.listActivity(user, id, limit ? Number.parseInt(limit, 10) : 100);
  }
}
