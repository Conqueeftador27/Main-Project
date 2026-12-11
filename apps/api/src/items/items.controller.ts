import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { ItemsService } from './items.service';
import { AdjustStockDto, CreateCatalogItemDto, CreateItemFinancingDto, CreateMerchantDto, LinkLoanDto } from './dto';

@Controller('items')
@UseGuards(AuthGuard, PermissionsGuard)
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Get('merchants')
  @RequirePermissions('items:read')
  listMerchants(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.items.listMerchants(user, entityId);
  }

  @Post('merchants')
  @RequirePermissions('items:write')
  createMerchant(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateMerchantDto) {
    return this.items.createMerchant(user, dto);
  }

  @Get('catalog')
  @RequirePermissions('items:read')
  listCatalog(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.items.listCatalog(user, entityId);
  }

  @Post('catalog')
  @RequirePermissions('items:write')
  createCatalogItem(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCatalogItemDto) {
    return this.items.createCatalogItem(user, dto);
  }

  @Post('catalog/:id/stock')
  @RequirePermissions('items:write')
  adjustStock(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: AdjustStockDto) {
    return this.items.adjustStock(user, id, dto);
  }

  @Get('financings')
  @RequirePermissions('items:read')
  listFinancings(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.items.listFinancings(user, entityId);
  }

  @Post('financings')
  @RequirePermissions('items:read')
  createFinancing(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateItemFinancingDto) {
    return this.items.createFinancing(user, dto);
  }

  @Post('financings/:id/deliver')
  @RequirePermissions('items:read')
  confirmDelivery(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.items.confirmDelivery(user, id);
  }

  @Post('financings/:id/link-loan')
  @RequirePermissions('items:write')
  linkLoan(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: LinkLoanDto) {
    return this.items.linkLoan(user, id, dto);
  }

  @Post('financings/:id/transfer-ownership')
  @RequirePermissions('items:write')
  transferOwnership(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.items.transferOwnership(user, id);
  }
}
