import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { IdentityController, PrivacyAdminController } from './identity.controller';
import { IdentityService } from './identity.service';
import { PrivacyService } from '../privacy/privacy.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [IdentityController, PrivacyAdminController],
  providers: [IdentityService, PrivacyService],
  exports: [IdentityService, PrivacyService],
})
export class IdentityModule {}
