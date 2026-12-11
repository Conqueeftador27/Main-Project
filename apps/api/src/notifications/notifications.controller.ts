import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(AuthGuard, PermissionsGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @RequirePermissions('profile:read')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.listForUser(user);
  }

  @Post('read-all')
  @RequirePermissions('profile:read')
  readAll(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.markAllRead(user);
  }

  @Post(':id/read')
  @RequirePermissions('profile:read')
  read(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() _body: Record<string, never>) {
    return this.notifications.markRead(user, id);
  }
}
