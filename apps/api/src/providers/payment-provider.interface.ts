export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface DisbursementProviderRequest {
  /** Amount in centavos (integer). */
  amountCentavos: number;
  method: 'gcash' | 'maya' | 'bank';
  destinationAccountNumber: string;
  destinationAccountName: string;
  destinationBic: string;
  /** Our internal disbursement id — sent as the provider reference_number. */
  reference: string;
  purpose: string;
  description?: string;
  callbackUrl?: string;
  metadata?: Record<string, string>;
}

export interface DisbursementProviderResult {
  providerRef: string;
  status: 'pending' | 'succeeded' | 'failed';
  providerReferenceNumber?: string;
}

export interface CheckoutSessionRequest {
  /** Amount in centavos (integer). */
  amountCentavos: number;
  description: string;
  /** Our payment id — sent as reference_number. */
  reference: string;
  paymentMethodTypes: string[];
  successUrl?: string;
  cancelUrl?: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSessionResult {
  checkoutUrl: string;
  providerRef: string;
}

export interface PaymentProvider {
  readonly name: string;
  initiateDisbursement(request: DisbursementProviderRequest): Promise<DisbursementProviderResult>;
  createCheckoutSession(request: CheckoutSessionRequest): Promise<CheckoutSessionResult>;
}
