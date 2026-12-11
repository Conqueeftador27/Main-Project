import { EnvironmentConfig } from '../config/environment';
import type { PaymentProvider } from './payment-provider.interface';
import { PayMongoProvider } from './paymongo.provider';
import { SandboxProvider } from './sandbox.provider';

export function createPaymentProvider(env: EnvironmentConfig): PaymentProvider {
  const selected = (env.paymentsProvider || 'sandbox').toLowerCase();
  if (selected === 'sandbox') {
    return new SandboxProvider();
  }
  if (selected === 'paymongo') {
    if (!env.paymongoSecretKey || !env.paymongoSourceAccountNumber || !env.paymongoSourceAccountName) {
      throw new Error('PAYMENTS_PROVIDER=paymongo requires PAYMONGO_SECRET_KEY, PAYMONGO_SOURCE_ACCOUNT_NUMBER and PAYMONGO_SOURCE_ACCOUNT_NAME');
    }
    return new PayMongoProvider({
      secretKey: env.paymongoSecretKey,
      sourceAccountNumber: env.paymongoSourceAccountNumber,
      sourceAccountName: env.paymongoSourceAccountName,
      sourceBic: env.paymongoSourceBic,
      callbackUrl: env.paymongoCallbackUrl,
    });
  }
  throw new Error(`Unknown PAYMENTS_PROVIDER "${selected}" (expected sandbox | paymongo)`);
}
