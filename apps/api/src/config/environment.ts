export const ENVIRONMENT = Symbol('ENVIRONMENT');

export interface EnvironmentConfig {
  nodeEnv: string;
  isProduction: boolean;
  isSandbox: boolean;
  host: string;
  port: number;
  corsOrigins: string[];
  jwtSecret: string;
  accessTtlSeconds: number;
  refreshTtlDays: number;
  sessionIdleMinutes: number;
  sessionAbsoluteHours: number;
  passwordResetTtlMinutes: number;
  otpPepper: string;
  otpTtlSeconds: number;
  databaseUrl?: string;
  paymentsProvider: string;
  paymongoSecretKey?: string;
  paymongoSourceAccountNumber?: string;
  paymongoSourceAccountName?: string;
  paymongoSourceBic?: string;
  paymongoCallbackUrl?: string;
  paymongoWebhookSecret?: string;
  seedAdminPassword: string;
  seedBorrowerPassword: string;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = value ? Number.parseInt(value, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getEnvironment(overrides: Partial<EnvironmentConfig> = {}): EnvironmentConfig {
  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';
  const sandboxJwtSecret = 'sandbox-only-change-me';
  const jwtSecret = overrides.jwtSecret ?? process.env.AUTH_JWT_SECRET ?? (isProduction ? '' : sandboxJwtSecret);

  if (isProduction && !jwtSecret) {
    throw new Error('AUTH_JWT_SECRET is required in production');
  }

  return {
    nodeEnv,
    isProduction,
    isSandbox: !isProduction,
    host: overrides.host ?? process.env.API_HOST ?? '127.0.0.1',
    port: overrides.port ?? parsePositiveInt(process.env.API_PORT ?? process.env.PORT, 4000),
    corsOrigins:
      overrides.corsOrigins ??
      (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://localhost:5174')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    jwtSecret,
    accessTtlSeconds: overrides.accessTtlSeconds ?? parsePositiveInt(process.env.AUTH_ACCESS_TTL_SECONDS, 900),
    refreshTtlDays: overrides.refreshTtlDays ?? parsePositiveInt(process.env.AUTH_REFRESH_TTL_DAYS, 14),
    sessionIdleMinutes: overrides.sessionIdleMinutes ?? parsePositiveInt(process.env.AUTH_SESSION_IDLE_MINUTES, 30),
    sessionAbsoluteHours: overrides.sessionAbsoluteHours ?? parsePositiveInt(process.env.AUTH_SESSION_ABSOLUTE_HOURS, 12),
    passwordResetTtlMinutes: overrides.passwordResetTtlMinutes ?? parsePositiveInt(process.env.AUTH_PASSWORD_RESET_TTL_MINUTES, 30),
    otpPepper: overrides.otpPepper ?? process.env.OTP_PEPPER ?? (isProduction ? '' : 'sandbox-pepper'),
    otpTtlSeconds: overrides.otpTtlSeconds ?? parsePositiveInt(process.env.OTP_TTL_SECONDS, 300),
    databaseUrl: overrides.databaseUrl ?? process.env.DATABASE_URL,
    paymentsProvider: overrides.paymentsProvider ?? process.env.PAYMENTS_PROVIDER ?? 'sandbox',
    paymongoSecretKey: overrides.paymongoSecretKey ?? process.env.PAYMONGO_SECRET_KEY,
    paymongoSourceAccountNumber: overrides.paymongoSourceAccountNumber ?? process.env.PAYMONGO_SOURCE_ACCOUNT_NUMBER,
    paymongoSourceAccountName: overrides.paymongoSourceAccountName ?? process.env.PAYMONGO_SOURCE_ACCOUNT_NAME,
    paymongoSourceBic: overrides.paymongoSourceBic ?? process.env.PAYMONGO_SOURCE_BIC,
    paymongoCallbackUrl: overrides.paymongoCallbackUrl ?? process.env.PAYMONGO_CALLBACK_URL,
    paymongoWebhookSecret: overrides.paymongoWebhookSecret ?? process.env.PAYMONGO_WEBHOOK_SECRET,
    seedAdminPassword: overrides.seedAdminPassword ?? process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!',
    seedBorrowerPassword: overrides.seedBorrowerPassword ?? process.env.SEED_BORROWER_PASSWORD ?? 'Borrower123!',
    ...overrides,
  };
}

export const environmentProvider = {
  provide: ENVIRONMENT,
  useFactory: () => getEnvironment(),
};
