import { Body, Controller, Get, Headers, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { LoansService } from './loans.service';
import { BookLoanDto } from './dto';

@Controller('loans')
@UseGuards(AuthGuard, PermissionsGuard)
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  @Get('disbursements')
  @RequirePermissions('loans:read')
  listDisbursements(@CurrentUser() user: AuthenticatedUser, @Query('loanAccountId') loanAccountId?: string) {
    return this.loans.listDisbursements(user, loanAccountId);
  }

  @Get()
  @RequirePermissions('loans:read')
  list(@CurrentUser() user: AuthenticatedUser, @Query('entityId') entityId?: string) {
    return this.loans.listLoans(user, entityId);
  }

  @Get(':id')
  @RequirePermissions('loans:read')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.loans.getLoan(user, id);
  }

  @Post('book')
  @RequirePermissions('loans:disburse')
  book(@CurrentUser() user: AuthenticatedUser, @Body() dto: BookLoanDto) {
    return this.loans.bookFromApplication(user, dto);
  }

  @Post('disbursements/:id/confirm')
  @RequirePermissions('loans:disburse')
  confirm(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.loans.confirmDisbursement(user, id);
  }
}

/** Provider callbacks: no bearer auth — authenticity comes from the PayMongo signature. */
@Controller('loans/disbursements/webhook')
export class DisbursementWebhookController {
  constructor(private readonly loans: LoansService) {}

  @Post('paymongo')
  paymongo(@Req() req: { rawBody?: Buffer }, @Headers('paymongo-signature') signature?: string) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : '';
    return this.loans.handleProviderWebhook(rawBody, signature);
  }
}
