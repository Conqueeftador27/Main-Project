import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async health(@Res({ passthrough: true }) res: Response) {
    const checkedAt = new Date();
    const database = await this.prisma.ping();
    if (database === 'not_configured') {
      return {
        status: 'sandbox',
        database,
        persistence: 'sandbox_memory',
        checkedAt,
      };
    }
    if (database === 'unreachable') {
      res.status(503);
    }
    return {
      status: database === 'connected' ? 'ok' : 'degraded',
      database,
      persistence: 'sandbox_memory',
      environment: process.env.NODE_ENV ?? 'development',
      checkedAt,
    };
  }
}
