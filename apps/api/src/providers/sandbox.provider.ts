import type { CheckoutSessionRequest, CheckoutSessionResult, DisbursementProviderRequest, DisbursementProviderResult, PaymentProvider } from './payment-provider.interface';

/** Simulated provider for sandbox/dev: deterministic refs, no network, no money movement. */
export class SandboxProvider implements PaymentProvider {
  readonly name = 'sandbox';

  async initiateDisbursement(request: DisbursementProviderRequest): Promise<DisbursementProviderResult> {
    return {
      providerRef: `SBX-${request.reference}`,
      status: 'pending',
    };
  }

  async createCheckoutSession(request: CheckoutSessionRequest): Promise<CheckoutSessionResult> {
    return {
      checkoutUrl: `https://sandbox.paymongo.example/checkout/${request.reference}`,
      providerRef: `SBXCS-${request.reference}`,
    };
  }
}
