import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { EntitiesService } from './entities.service';
import { ApprovalLimitsService } from './approval-limits.service';
import { ApprovalCheckDto, CreateEntityDto, CreateOlpDto, UpsertLicenseDto } from './dto';

@Controller('entities')
@UseGuards(AuthGuard, PermissionsGuard)
export class EntitiesController {
  constructor(
    private readonly entities: EntitiesService,
    private readonly approvalLimits: ApprovalLimitsService,
  ) {}

  @Get()
  @RequirePermissions('entities:read')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.entities.listOrganizations(user);
  }

  @Post()
  @RequirePermissions('entities:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateEntityDto) {
    return this.entities.createOrganization(user, dto);
  }

  @Get(':entityId')
  @RequirePermissions('entities:read')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('entityId') entityId: string) {
    return this.entities.getOrganization(user, entityId);
  }

  @Get(':entityId/license-display')
  @RequirePermissions('licenses:read')
  licenseDisplay(@CurrentUser() user: AuthenticatedUser, @Param('entityId') entityId: string) {
    return this.entities.getLicenseDisplay(user, entityId);
  }

  @Put(':entityId/license')
  @RequirePermissions('licenses:write')
  upsertLicense(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entityId') entityId: string,
    @Body() dto: UpsertLicenseDto,
  ) {
    return this.entities.upsertLicense(user, entityId, dto);
  }

  @Get(':entityId/olps')
  @RequirePermissions('olps:read')
  listOlps(@CurrentUser() user: AuthenticatedUser, @Param('entityId') entityId: string) {
    return this.entities.listOlps(user, entityId);
  }

  @Post(':entityId/olps')
  @RequirePermissions('olps:write')
  createOlp(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entityId') entityId: string,
    @Body() dto: CreateOlpDto,
  ) {
    return this.entities.createOlp(user, entityId, dto);
  }

  @Get(':entityId/approval-limits')
  @RequirePermissions('entities:read')
  listApprovalLimits(@CurrentUser() user: AuthenticatedUser, @Param('entityId') entityId: string) {
    return this.approvalLimits.listForUser(user, entityId);
  }

  @Post(':entityId/approval-check')
  @RequirePermissions('entities:read')
  checkApprovalLimit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entityId') entityId: string,
    @Body() dto: ApprovalCheckDto,
  ) {
    return this.approvalLimits.check(user, entityId, dto.amountPeso);
  }
}
