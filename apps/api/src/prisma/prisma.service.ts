import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';

/**
 * Lazy Prisma client. The sandbox in-memory store remains the runtime
 * repository until a DATABASE_URL is provisioned and migrations run;
 * this service currently provides real connectivity probing for /health.
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  private client?: PrismaClient;

  constructor(@Inject(ENVIRONMENT) private readonly env: EnvironmentConfig) {}

  get configured(): boolean {
    return Boolean(this.env.databaseUrl);
  }

  async ping(): Promise<'not_configured' | 'connected' | 'unreachable'> {
    if (!this.env.databaseUrl) return 'not_configured';
    try {
      this.client ??= new PrismaClient({ datasources: { db: { url: this.env.databaseUrl } } });
      await this.client.$queryRaw`SELECT 1`;
      return 'connected';
    } catch {
      return 'unreachable';
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.$disconnect();
  }
}
