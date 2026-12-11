import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { WorkflowService } from './workflow.service';
import {
  CollectionActivityDto,
  CreateApplicationDto,
  DisburseDto,
  DownPaymentDto,
  FinalDecisionDto,
  InvestigationDto,
  ManagerDecisionDto,
  RecommendDto,
  RecordPaymentDto,
  ReleaseDto,
  ReversePaymentDto,
} from './dto';

@Controller('workflow')
@UseGuards(AuthGuard, PermissionsGuard)
export class WorkflowController {
  constructor(private readonly workflow: WorkflowService) {}

  @Get('overview')
  @RequirePermissions('dashboard:view')
  overview(@CurrentUser() user: AuthenticatedUser) {
    return this.workflow.overview(user);
  }

  @Get('pending')
  @RequirePermissions('dashboard:view')
  pending(@CurrentUser() user: AuthenticatedUser) {
    return this.workflow.pending(user);
  }

  @Get('config')
  @RequirePermissions('applications:view')
  config() {
    return this.workflow.config();
  }

  @Get('applications')
  @RequirePermissions('applications:view')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('kind') kind?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
  ) {
    return this.workflow.list(user, { kind, status, q });
  }

  @Get('applications/:id')
  @RequirePermissions('applications:view')
  detail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.workflow.detail(user, id);
  }

  @Post('applications')
  @RequirePermissions('applications:create')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateApplicationDto) {
    return this.workflow.create(user, dto);
  }

  @Post('applications/:id/submit')
  @RequirePermissions('applications:create')
  submit(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.workflow.submit(user, id);
  }

  @Post('applications/:id/investigate')
  @RequirePermissions('investigation:review')
  investigate(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: InvestigationDto) {
    return this.workflow.investigate(user, id, dto);
  }

  @Post('applications/:id/recommend')
  @RequirePermissions('evaluation:recommend')
  recommend(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: RecommendDto) {
    return this.workflow.recommend(user, id, dto);
  }

  @Post('applications/:id/manager-decision')
  @RequirePermissions('approval:approve')
  managerDecision(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ManagerDecisionDto) {
    return this.workflow.managerDecision(user, id, dto);
  }

  @Post('applications/:id/final-decision')
  @RequirePermissions('approval:approve')
  finalDecision(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: FinalDecisionDto) {
    return this.workflow.finalDecision(user, id, dto);
  }

  @Post('applications/:id/down-payment')
  @RequirePermissions('disbursement:process')
  downPayment(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: DownPaymentDto) {
    return this.workflow.confirmDownPayment(user, id, dto);
  }

  @Post('applications/:id/release')
  @RequirePermissions('disbursement:process')
  release(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ReleaseDto) {
    return this.workflow.release(user, id, dto);
  }

  @Post('applications/:id/disburse')
  @RequirePermissions('disbursement:process')
  disburse(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: DisburseDto) {
    return this.workflow.disburse(user, id, dto);
  }

  @Post('applications/:id/payments')
  @RequirePermissions('payments:process')
  recordPayment(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: RecordPaymentDto) {
    return this.workflow.recordPayment(user, id, dto);
  }

  @Post('applications/:id/payments/:paymentId/reverse')
  @RequirePermissions('payments:verify')
  reversePayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
    @Body() dto: ReversePaymentDto,
  ) {
    return this.workflow.reversePayment(user, id, paymentId, dto);
  }

  @Post('applications/:id/collection-activities')
  @RequirePermissions('collections:manage')
  logCollectionActivity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CollectionActivityDto) {
    return this.workflow.logCollectionActivity(user, id, dto);
  }
}
