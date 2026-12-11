import { Global, Module } from '@nestjs/common';
import { environmentProvider } from '../config/environment';
import { PrismaService } from '../prisma/prisma.service';
import { StoreService } from './store.service';

@Global()
@Module({
  providers: [environmentProvider, StoreService, PrismaService],
  exports: [environmentProvider, StoreService, PrismaService],
})
export class StoreModule {}
