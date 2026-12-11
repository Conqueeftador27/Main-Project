import { getEnvironment } from '../config/environment';
import { PrismaService } from './prisma.service';

describe('PrismaService (sandbox)', () => {
  it('reports not_configured when DATABASE_URL is absent (no connection attempted)', async () => {
    const env = getEnvironment({ nodeEnv: 'test', databaseUrl: undefined });
    const service = new PrismaService(env);
    expect(service.configured).toBe(false);
    await expect(service.ping()).resolves.toBe('not_configured');
  });
});
