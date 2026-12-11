import { PayMongoProvider } from './paymongo.provider';
import { SandboxProvider } from './sandbox.provider';

const baseRequest = {
  method: 'gcash' as const,
  destinationAccountNumber: '09175550142',
  destinationAccountName: 'Maria Dela Cruz',
  destinationBic: 'GCASHMNLXXX',
  reference: 'disb_123',
  purpose: 'Loan disbursement',
};

describe('SandboxProvider', () => {
  it('returns deterministic pending refs without network', async () => {
    const provider = new SandboxProvider();
    const result = await provider.initiateDisbursement({ ...baseRequest, amountCentavos: 2_000_000 });
    expect(result).toEqual({ providerRef: 'SBX-disb_123', status: 'pending' });
  });
});

describe('PayMongoProvider', () => {
  it('posts a Transfers V2 batch with basic auth and InstaPay rail under ₱50k', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    const fetchFn = (async (url: unknown, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedInit = init;
      return {
        ok: true,
        status: 201,
        json: async () => ({
          data: { id: 'batch_1', transfers: [{ id: 'tr_1', status: 'pending', provider_reference_number: 'ref1' }] },
        }),
      } as Response;
    }) as unknown as typeof fetch;

    const provider = new PayMongoProvider({
      secretKey: 'sk_test_example',
      sourceAccountNumber: '0000000001',
      sourceAccountName: 'Marketplace Lending Corp',
      fetchFn,
    });
    const result = await provider.initiateDisbursement({ ...baseRequest, amountCentavos: 2_000_000 });

    expect(capturedUrl).toBe('https://api.paymongo.com/v2/batch_transfers');
    const headers = capturedInit?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${Buffer.from('sk_test_example:').toString('base64')}`);
    const body = JSON.parse(String(capturedInit?.body)) as { transfers: Array<Record<string, unknown>> };
    expect(body.transfers[0]).toMatchObject({ amount: 2_000_000, currency: 'PHP', provider: 'instapay', reference_number: 'disb_123' });
    expect(result).toEqual({ providerRef: 'tr_1', status: 'pending', providerReferenceNumber: 'ref1' });
  });

  it('routes amounts above ₱50,000 to PesoNet and surfaces provider errors', async () => {
    let providerUsed = '';
    const fetchFn = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { transfers: Array<{ provider: string }> };
      providerUsed = body.transfers[0].provider;
      return {
        ok: true,
        status: 201,
        json: async () => ({ data: { transfers: [{ id: 'tr_2', status: 'pending' }] } }),
      } as Response;
    }) as unknown as typeof fetch;
    const provider = new PayMongoProvider({
      secretKey: 'sk_test_example',
      sourceAccountNumber: '0000000001',
      sourceAccountName: 'Marketplace Lending Corp',
      fetchFn,
    });
    await provider.initiateDisbursement({ ...baseRequest, amountCentavos: 10_000_000 });
    expect(providerUsed).toBe('pesonet');

    const failing = new PayMongoProvider({
      secretKey: 'sk_test_example',
      sourceAccountNumber: '0000000001',
      sourceAccountName: 'Marketplace Lending Corp',
      fetchFn: (async () => ({
        ok: false,
        status: 422,
        json: async () => ({ errors: [{ code: 'unprocessable_entity', detail: 'Recipient account invalid' }] }),
      })) as unknown as typeof fetch,
    });
    await expect(failing.initiateDisbursement({ ...baseRequest, amountCentavos: 100_000 })).rejects.toThrow('Recipient account invalid');
  });
});
