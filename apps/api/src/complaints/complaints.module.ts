import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { IdentityModule } from '../identity/identity.module';
import { ComplaintsController, CollectionsController, ReportsController } from './complaints.controller';
import { ComplaintsService } from './complaints.service';
import { CollectionsService } from './collections.service';
import { ReportsService } from './reports.service';

@Module({
  imports: [AuthModule, AuditModule, IdentityModule],
  controllers: [ComplaintsController, CollectionsController, ReportsController],
  providers: [ComplaintsService, CollectionsService, ReportsService],
  exports: [ComplaintsService, CollectionsService, ReportsService],
})
export class ComplaintsModule {}
