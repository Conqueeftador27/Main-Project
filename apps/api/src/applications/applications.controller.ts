import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { ApplicationsService } from './applications.service';
import { AffordabilityDto, AppealApplicationDto, ApproveApplicationDto, CreateApplicationDto, RejectApplicationDto } from './dto';

@Controller('applications')
@UseGuards(AuthGuard, PermissionsGuard)
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post()
  @RequirePermissions('applications:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateApplicationDto) {
    return this.applications.createDraft(user, dto);
  }

  @Get()
  @RequirePermissions('applications:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('entityId') entityId?: string,
    @Query('status') status?: string,
  ) {
    return this.applications.list(user, { entityId, status });
  }

  @Get(':id')
  @RequirePermissions('applications:read')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applications.getForUser(user, id);
  }

  @Post(':id/affordability')
  @RequirePermissions('applications:write')
  assess(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: AffordabilityDto) {
    return this.applications.assessAffordability(user, id, dto);
  }

  @Post(':id/submit')
  @RequirePermissions('applications:write')
  submit(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applications.submit(user, id);
  }

  @Post(':id/appeal')
  @RequirePermissions('applications:write')
  appeal(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: AppealApplicationDto) {
    return this.applications.appeal(user, id, dto);
  }

  @Post(':id/offer')
  @RequirePermissions('applications:approve')
  offer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applications.markOfferReady(user, id);
  }

  @Post(':id/approve')
  @RequirePermissions('applications:approve')
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ApproveApplicationDto) {
    return this.applications.approve(user, id, dto);
  }

  @Post(':id/reject')
  @RequirePermissions('applications:approve')
  reject(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: RejectApplicationDto) {
    return this.applications.reject(user, id, dto);
  }
}
