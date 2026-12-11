import { Body, Controller, Get, Headers, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PaymentsService } from './payments.service';
import { CreateCheckoutSessionDto, CreatePaymentIntentDto, PaymentWebhookDto, ReversePaymentDto } from './dto';

@Controller('payments')
@UseGuards(AuthGuard, PermissionsGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('intents')
  @RequirePermissions('payments:read')
  createIntent(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePaymentIntentDto) {
    return this.payments.createIntent(user, dto);
  }

  @Post('webhooks/simulated')
  @RequirePermissions('payments:verify')
  webhook(@CurrentUser() user: AuthenticatedUser, @Body() dto: PaymentWebhookDto) {
    return this.payments.handleWebhook(user, dto);
  }

  @Get()
  @RequirePermissions('payments:read')
  list(@CurrentUser() user: AuthenticatedUser, @Query('loanAccountId') loanAccountId?: string) {
    return this.payments.listPayments(user, loanAccountId);
  }

  @Get(':id')
  @RequirePermissions('payments:read')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.payments.getPayment(user, id);
  }

  @Post(':id/checkout-session')
  @RequirePermissions('payments:read')
  checkoutSession(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreateCheckoutSessionDto) {
    return this.payments.createCheckoutSession(user, id, dto);
  }

  @Post(':id/reverse')
  @RequirePermissions('payments:verify')
  reverse(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ReversePaymentDto) {
    return this.payments.reverse(user, id, dto.reason);
  }
}

/** Provider callbacks: no bearer auth — authenticity comes from the PayMongo signature. */
@Controller('payments/webhooks')
export class PaymentsWebhookController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('paymongo')
  paymongo(@Req() req: { rawBody?: Buffer }, @Headers('paymongo-signature') signature?: string) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : '';
    return this.payments.handleProviderWebhook(rawBody, signature);
  }
}
