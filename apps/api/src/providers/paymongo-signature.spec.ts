import { createHmac } from 'node:crypto';
import { verifyPayMongoSignature } from './paymongo-signature';

const SECRET = 'whsec_test_secret';
const BODY = JSON.stringify({ data: { id: 'evt_1', attributes: { livemode: false } }, type: 'transfer.outward.successful' });

function sign(timestamp: number, body: string, secret = SECRET): string {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

describe('verifyPayMongoSignature', () => {
  it('accepts a valid test-mode signature (te) and rejects tampering', () => {
    const t = Math.floor(Date.now() / 1000);
    const header = `t=${t},te=${sign(t, BODY)},li=`;
    expect(verifyPayMongoSignature({ rawBody: BODY, signatureHeader: header, webhookSecret: SECRET, livemode: false })).toBe(true);
    expect(verifyPayMongoSignature({ rawBody: `${BODY} `, signatureHeader: header, webhookSecret: SECRET, livemode: false })).toBe(false);
    expect(verifyPayMongoSignature({ rawBody: BODY, signatureHeader: header, webhookSecret: 'wrong-secret', livemode: false })).toBe(false);
  });

  it('accepts live-mode signatures (li) only in live mode', () => {
    const t = Math.floor(Date.now() / 1000);
    const header = `t=${t},te=deadbeef,li=${sign(t, BODY)}`;
    expect(verifyPayMongoSignature({ rawBody: BODY, signatureHeader: header, webhookSecret: SECRET, livemode: true })).toBe(true);
    expect(verifyPayMongoSignature({ rawBody: BODY, signatureHeader: header, webhookSecret: SECRET, livemode: false })).toBe(false);
  });

  it('rejects stale timestamps outside the tolerance window', () => {
    const t = Math.floor(Date.now() / 1000) - 7200;
    const header = `t=${t},te=${sign(t, BODY)},li=`;
    expect(verifyPayMongoSignature({ rawBody: BODY, signatureHeader: header, webhookSecret: SECRET, livemode: false })).toBe(false);
  });
});
