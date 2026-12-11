import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import { PAYMENT_PROVIDER } from '../providers/payment-provider.interface';
import { createPaymentProvider } from '../providers/payment-provider.factory';
import { PaymentsController, PaymentsWebhookController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [AuthModule, AuditModule, NotificationsModule],
  controllers: [PaymentsController, PaymentsWebhookController],
  providers: [
    PaymentsService,
    {
      provide: PAYMENT_PROVIDER,
      useFactory: (env: EnvironmentConfig) => createPaymentProvider(env),
      inject: [ENVIRONMENT],
    },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
