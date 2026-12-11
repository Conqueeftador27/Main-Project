import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { AuditService } from './audit.service';

@Controller('audit-logs')
@UseGuards(AuthGuard, PermissionsGuard)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequirePermissions('audit:read')
  list(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    const entityIds = user.entityIds.length ? user.entityIds : null;
    return this.audit.listForEntities(entityIds, limit ? Number.parseInt(limit, 10) : 100);
  }
}
