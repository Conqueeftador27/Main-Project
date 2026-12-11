import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuthModule } from '../auth/auth.module';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import { PAYMENT_PROVIDER } from '../providers/payment-provider.interface';
import { createPaymentProvider } from '../providers/payment-provider.factory';
import { DisbursementWebhookController, LoansController } from './loans.controller';
import { LoansService } from './loans.service';

@Module({
  imports: [AuthModule, AuditModule, NotificationsModule],
  controllers: [LoansController, DisbursementWebhookController],
  providers: [
    LoansService,
    {
      provide: PAYMENT_PROVIDER,
      useFactory: (env: EnvironmentConfig) => createPaymentProvider(env),
      inject: [ENVIRONMENT],
    },
  ],
  exports: [LoansService],
})
export class LoansModule {}
