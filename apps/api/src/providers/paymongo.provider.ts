import { BadGatewayException } from '@nestjs/common';
import type { CheckoutSessionRequest, CheckoutSessionResult, DisbursementProviderRequest, DisbursementProviderResult, PaymentProvider } from './payment-provider.interface';

export interface PayMongoProviderConfig {
  secretKey: string;
  sourceAccountNumber: string;
  sourceAccountName: string;
  sourceBic?: string;
  callbackUrl?: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

interface PayMongoTransferResponse {
  data?: {
    id?: string;
    transfers?: Array<{
      id?: string;
      status?: string;
      provider_reference_number?: string;
    }>;
  };
  errors?: Array<{ code?: string; detail?: string }>;
}

/**
 * PayMongo Transfers V2 client (POST /v2/batch_transfers).
 * Rail selection follows the published caps: InstaPay ≤ ₱50,000/txn,
 * PesoNet above that. Amounts are integer centavos. Test-mode keys
 * (sk_test_...) exercise the same endpoints without moving money.
 */
export class PayMongoProvider implements PaymentProvider {
  readonly name = 'paymongo';
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly config: PayMongoProviderConfig) {
    this.baseUrl = config.baseUrl ?? 'https://api.paymongo.com';
    this.fetchFn = config.fetchFn ?? fetch;
  }

  async initiateDisbursement(request: DisbursementProviderRequest): Promise<DisbursementProviderResult> {
    const rail = request.amountCentavos <= 5_000_000 ? 'instapay' : 'pesonet';
    const auth = Buffer.from(`${this.config.secretKey}:`).toString('base64');
    const res = await this.fetchFn(`${this.baseUrl}/v2/batch_transfers`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        transfers: [
          {
            source_account: {
              number: this.config.sourceAccountNumber,
              name: this.config.sourceAccountName,
              bic: this.config.sourceBic ?? 'PAEYPHM2XXX',
            },
            destination_account: {
              number: request.destinationAccountNumber,
              name: request.destinationAccountName,
              bic: request.destinationBic,
            },
            amount: request.amountCentavos,
            currency: 'PHP',
            provider: rail,
            reference_number: request.reference,
            purpose: request.purpose,
            description: request.description ?? request.purpose,
            callback_url: request.callbackUrl ?? this.config.callbackUrl ?? '',
            metadata: request.metadata ?? {},
          },
        ],
      }),
    });

    const body = (await res.json().catch(() => ({}))) as PayMongoTransferResponse;
    if (!res.ok) {
      const detail = body.errors?.[0]?.detail ?? body.errors?.[0]?.code ?? `HTTP ${res.status}`;
      throw new BadGatewayException(`PayMongo transfer failed: ${detail}`);
    }
    const transfer = body.data?.transfers?.[0];
    const status = transfer?.status === 'succeeded' ? 'succeeded' : transfer?.status === 'failed' ? 'failed' : 'pending';
    return {
      providerRef: transfer?.id ?? body.data?.id ?? request.reference,
      status,
      providerReferenceNumber: transfer?.provider_reference_number,
    };
  }

  async createCheckoutSession(request: CheckoutSessionRequest): Promise<CheckoutSessionResult> {
    const auth = Buffer.from(`${this.config.secretKey}:`).toString('base64');
    const res = await this.fetchFn(`${this.baseUrl}/v2/checkout_sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        data: {
          attributes: {
            line_items: [
              {
                name: request.description,
                amount: request.amountCentavos,
                currency: 'PHP',
                quantity: 1,
              },
            ],
            payment_method_types: request.paymentMethodTypes,
            ...(request.successUrl ? { success_url: request.successUrl } : {}),
            ...(request.cancelUrl ? { cancel_url: request.cancelUrl } : {}),
            reference_number: request.reference,
            description: request.description,
            metadata: request.metadata ?? {},
          },
        },
      }),
    });

    const body = (await res.json().catch(() => ({}))) as {
      data?: { id?: string; attributes?: { checkout_url?: string } };
      errors?: Array<{ code?: string; detail?: string }>;
    };
    if (!res.ok || !body.data?.attributes?.checkout_url) {
      const detail = body.errors?.[0]?.detail ?? body.errors?.[0]?.code ?? `HTTP ${res.status}`;
      throw new BadGatewayException(`PayMongo checkout session failed: ${detail}`);
    }
    return {
      checkoutUrl: body.data.attributes.checkout_url,
      providerRef: body.data.id ?? request.reference,
    };
  }
}
