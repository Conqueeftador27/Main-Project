import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { AccessController, DemoAccessController } from './access.controller';
import { AccessService } from './access.service';

@Module({
  imports: [AuditModule, AuthModule],
  controllers: [AccessController, DemoAccessController],
  providers: [AccessService],
  exports: [AccessService],
})
export class AccessModule {}
