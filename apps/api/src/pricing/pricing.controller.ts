import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PricingService } from './pricing.service';
import { CreateDisclosureDto, CreateProductDto, CreateTermsVersionDto, QuoteDto } from './dto';

@Controller('pricing')
@UseGuards(AuthGuard, PermissionsGuard)
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  @Get('products')
  @RequirePermissions('pricing:read')
  listProducts(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.pricing.listProducts(user, entityId);
  }

  @Get('products/:id/versions')
  @RequirePermissions('pricing:read')
  listVersions(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.pricing.listVersions(user, id);
  }

  @Post('products')
  @RequirePermissions('pricing:write')
  createProduct(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProductDto) {
    return this.pricing.createProduct(user, dto);
  }

  @Post('products/:id/versions')
  @RequirePermissions('pricing:write')
  createVersion(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreateTermsVersionDto) {
    return this.pricing.createTermsVersion(user, id, dto);
  }

  @Post('products/:productId/versions/:versionId/activate')
  @RequirePermissions('pricing:write')
  activateVersion(@CurrentUser() user: AuthenticatedUser, @Param('versionId') versionId: string) {
    return this.pricing.activateVersion(user, versionId);
  }

  @Post('quote')
  @RequirePermissions('pricing:read')
  quote(@CurrentUser() user: AuthenticatedUser, @Body() dto: QuoteDto) {
    const { entityId, productId, amountPeso, months } = dto;
    return this.pricing.quote(user, { entityId, productId, amountPeso, months });
  }

  @Post('disclosures')
  @RequirePermissions('pricing:read')
  createDisclosure(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDisclosureDto) {
    return this.pricing.createDisclosure(user, dto);
  }

  @Get('disclosures/:id')
  @RequirePermissions('pricing:read')
  getDisclosure(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.pricing.getDisclosure(user, id);
  }

  @Post('disclosures/:id/acknowledge')
  @RequirePermissions('pricing:read')
  acknowledge(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.pricing.acknowledgeDisclosure(user, id);
  }
}
