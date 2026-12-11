import { BadRequestException, Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { ConsentPurpose } from '../store/store.service';
import { IdentityService } from './identity.service';
import { PrivacyService } from '../privacy/privacy.service';
import {
  ConsentDto,
  CreateAccountDto,
  CreateBreachDto,
  CreatePrivacyRequestDto,
  PrivacyRequestActionDto,
  RegisterDocumentDto,
  ReviewDocumentDto,
} from './dto';

const PURPOSES: ConsentPurpose[] = ['service', 'bureau', 'marketing', 'device_permissions'];

@Controller('identity')
export class IdentityController {
  constructor(
    private readonly identity: IdentityService,
    private readonly privacy: PrivacyService,
  ) {}

  @Get('profile')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  profile(@CurrentUser() user: AuthenticatedUser) {
    return this.identity.getMyProfile(user);
  }

  @Post('accounts')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  createAccount(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAccountDto) {
    return this.identity.createAccount(user, dto);
  }

  @Post('documents')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  registerDocument(@CurrentUser() user: AuthenticatedUser, @Body() dto: RegisterDocumentDto) {
    return this.identity.registerDocument(user, dto);
  }

  @Get('documents/queue')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('kyc:review')
  reviewQueue(@CurrentUser() user: AuthenticatedUser) {
    return this.identity.reviewQueue(user);
  }

  @Get('documents')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  myDocuments(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.identity.listMyDocuments(user, entityId);
  }

  @Post('documents/:id/review')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('kyc:review')
  reviewDocument(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ReviewDocumentDto) {
    return this.identity.reviewDocument(user, id, dto);
  }

  @Get('documents/:id/signed-url')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  signedUrl(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.identity.createSignedUrl(user, id);
  }

  @Get('documents/:id/content')
  documentContent(@Param('id') id: string, @Query('token') token?: string) {
    if (!token) throw new BadRequestException('A document access token is required.');
    return this.identity.getDocumentContent(id, token);
  }

  @Post('consents')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  recordConsent(@CurrentUser() user: AuthenticatedUser, @Body() dto: ConsentDto) {
    return this.identity.recordConsent(user, dto);
  }

  @Get('consents')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  listConsents(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.identity.listConsents(user, entityId);
  }

  @Get('consents/current')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  currentConsents(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    if (!entityId) throw new BadRequestException('entityId query parameter is required.');
    return this.identity.currentConsents(user, entityId);
  }

  @Get('consents/check')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  checkConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Query('entityId') entityId?: string,
    @Query('purpose') purpose?: string,
  ) {
    if (!entityId || !purpose || !PURPOSES.includes(purpose as ConsentPurpose)) {
      throw new BadRequestException('entityId and a valid purpose are required.');
    }
    return { entityId, purpose, granted: this.identity.hasActiveConsent(user, entityId, purpose as ConsentPurpose) };
  }

  @Get('privacy-notices/current')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  currentNotice(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    if (!entityId) throw new BadRequestException('entityId query parameter is required.');
    this.identity.assertEntityAccess(user, entityId);
    return this.identity.currentNotice(entityId);
  }

  @Post('privacy-requests')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  createPrivacyRequest(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePrivacyRequestDto) {
    return this.privacy.createRequest(user, dto);
  }

  @Get('privacy-requests')
  @UseGuards(AuthGuard, PermissionsGuard)
  @RequirePermissions('profile:read')
  myPrivacyRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.privacy.listMine(user);
  }
}

@Controller('admin')
@UseGuards(AuthGuard, PermissionsGuard)
export class PrivacyAdminController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('privacy-requests')
  @RequirePermissions('privacy:requests:read')
  listRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.privacy.listForStaff(user);
  }

  @Post('privacy-requests/:id/acknowledge')
  @RequirePermissions('privacy:requests:edit')
  acknowledge(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.privacy.acknowledge(user, id);
  }

  @Post('privacy-requests/:id/complete')
  @RequirePermissions('privacy:requests:edit')
  complete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: PrivacyRequestActionDto) {
    return this.privacy.complete(user, id, dto.outcomeNote);
  }

  @Get('breach-incidents')
  @RequirePermissions('privacy:breach:read')
  listBreaches(@CurrentUser() user: AuthenticatedUser) {
    return this.privacy.listBreaches(user);
  }

  @Post('breach-incidents')
  @RequirePermissions('privacy:breach:edit')
  createBreach(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBreachDto) {
    return this.privacy.createBreach(user, dto);
  }

  @Get('breach-incidents/:id')
  @RequirePermissions('privacy:breach:read')
  getBreach(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.privacy.getBreach(user, id);
  }

  @Post('breach-incidents/:id/steps/:stepKey/complete')
  @RequirePermissions('privacy:breach:edit')
  completeStep(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Param('stepKey') stepKey: string) {
    return this.privacy.completeStep(user, id, stepKey);
  }
}
