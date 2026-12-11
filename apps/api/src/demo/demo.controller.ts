import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { DemoService } from './demo.service';
import { CreateBorrowerDto, UpdateDemoSettingsDto } from './dto';

@Controller('demo')
@UseGuards(AuthGuard, PermissionsGuard)
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Get('dashboard')
  @RequirePermissions('dashboard:view')
  dashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Query('entityId') entityId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.demo.dashboard(user, { entityId, from, to });
  }

  @Get('borrowers')
  @RequirePermissions('borrowers:view')
  borrowers(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.demo.borrowers(user, entityId);
  }

  @Post('borrowers')
  @RequirePermissions('borrowers:create')
  createBorrower(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBorrowerDto) {
    return this.demo.createBorrower(user, dto);
  }

  @Get('kyc')
  @RequirePermissions('kyc:review')
  kyc(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.demo.kycDocuments(user, entityId);
  }

  @Post('kyc/:id/resubmit')
  @RequirePermissions('kyc:review')
  kycResubmit(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.demo.kycResubmit(user, id);
  }

  @Get('loans')
  @RequirePermissions('loans:read')
  loans(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.demo.loans(user, entityId);
  }

  @Get('payments')
  @RequirePermissions('payments:read')
  payments(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.demo.payments(user, entityId);
  }

  @Get('collections')
  @RequirePermissions('collections:read')
  collections(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.demo.collections(user, entityId);
  }

  @Get('reports')
  @RequirePermissions('reports:read')
  reportCatalog() {
    return this.demo.reportCatalog();
  }

  @Get('reports/:key')
  @RequirePermissions('reports:read')
  report(
    @CurrentUser() user: AuthenticatedUser,
    @Param('key') key: string,
    @Query('entityId') entityId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
  ) {
    return this.demo.report(user, key, { entityId, from, to, status, q });
  }

  @Get('settings')
  @RequirePermissions('settings:view')
  settings() {
    return this.demo.settings();
  }

  @Put('settings/:category')
  @RequirePermissions('settings:manage')
  updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Param('category') category: string,
    @Body() dto: UpdateDemoSettingsDto,
  ) {
    return this.demo.updateSettings(user, category, dto.values);
  }
}
