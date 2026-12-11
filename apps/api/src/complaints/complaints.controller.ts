import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { ComplaintsService } from './complaints.service';
import { CollectionsService } from './collections.service';
import { ReportsService } from './reports.service';
import {
  CreateCollectionCaseDto,
  CreateComplaintDto,
  LogCollectionActivityDto,
  ResolveComplaintDto,
  SuspendChargesDto,
} from './dto';

@Controller('complaints')
@UseGuards(AuthGuard, PermissionsGuard)
export class ComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}

  @Post()
  @RequirePermissions('complaints:read')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateComplaintDto) {
    return this.complaints.create(user, dto);
  }

  @Get('stats')
  @RequirePermissions('complaints:read')
  stats(@CurrentUser() user: AuthenticatedUser) {
    return this.complaints.stats(user);
  }

  @Get()
  @RequirePermissions('complaints:read')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.complaints.list(user);
  }

  @Post(':id/acknowledge')
  @RequirePermissions('complaints:edit')
  acknowledge(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.complaints.acknowledge(user, id);
  }

  @Post(':id/suspend-charges')
  @RequirePermissions('complaints:edit')
  suspend(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: SuspendChargesDto) {
    return this.complaints.setSuspended(user, id, dto);
  }

  @Post(':id/escalate')
  @RequirePermissions('complaints:edit')
  escalate(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.complaints.escalate(user, id);
  }

  @Post(':id/resolve')
  @RequirePermissions('complaints:edit')
  resolve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ResolveComplaintDto) {
    return this.complaints.resolve(user, id, dto);
  }
}

@Controller('collections')
@UseGuards(AuthGuard, PermissionsGuard)
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Post('cases')
  @RequirePermissions('collections:write')
  createCase(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCollectionCaseDto) {
    return this.collections.createCase(user, dto);
  }

  @Get('cases')
  @RequirePermissions('collections:read')
  listCases(@CurrentUser() user: AuthenticatedUser) {
    return this.collections.listCases(user);
  }

  @Post('cases/:id/activities')
  @RequirePermissions('collections:write')
  logActivity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: LogCollectionActivityDto) {
    return this.collections.logActivity(user, id, dto);
  }

  @Get('cases/:id/activities')
  @RequirePermissions('collections:read')
  listActivities(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.collections.listActivities(user, id);
  }
}

@Controller('reports')
@UseGuards(AuthGuard, PermissionsGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('complaint-statistics')
  @RequirePermissions('reports:read')
  complaintStatistics(@CurrentUser() user: AuthenticatedUser) {
    return this.reports.complaintStatistics(user);
  }

  @Get('aging')
  @RequirePermissions('reports:read')
  aging(@CurrentUser() user: AuthenticatedUser) {
    return this.reports.aging(user);
  }
}
