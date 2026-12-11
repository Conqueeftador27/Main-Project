import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { EntitiesModule } from './entities/entities.module';
import { HealthModule } from './health/health.module';
import { IdentityModule } from './identity/identity.module';
import { PricingModule } from './pricing/pricing.module';
import { ApplicationsModule } from './applications/applications.module';
import { LoansModule } from './loans/loans.module';
import { PaymentsModule } from './payments/payments.module';
import { ItemsModule } from './items/items.module';
import { ComplaintsModule } from './complaints/complaints.module';
import { NotificationsModule } from './notifications/notifications.module';
import { UsersModule } from './users/users.module';
import { StoreModule } from './store/store.module';
import { AccessModule } from './access/access.module';
import { WorkflowModule } from './workflow/workflow.module';
import { DemoModule } from './demo/demo.module';
import { RequestContextInterceptor } from './common/request-context.interceptor';

@Module({
  imports: [StoreModule, AuditModule, AuthModule, EntitiesModule, HealthModule, IdentityModule, PricingModule, ApplicationsModule, LoansModule, PaymentsModule, ItemsModule, ComplaintsModule, NotificationsModule, UsersModule, AccessModule, WorkflowModule, DemoModule],
  providers: [{ provide: APP_INTERCEPTOR, useClass: RequestContextInterceptor }],
})
export class AppModule {}
