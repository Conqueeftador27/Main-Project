import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { EntitiesController } from './entities.controller';
import { EntitiesService } from './entities.service';
import { ApprovalLimitsService } from './approval-limits.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [EntitiesController],
  providers: [EntitiesService, ApprovalLimitsService],
  exports: [EntitiesService, ApprovalLimitsService],
})
export class EntitiesModule {}
