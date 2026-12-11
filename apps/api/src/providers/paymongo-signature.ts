import { createHmac, timingSafeEqual } from 'node:crypto';

export interface PayMongoSignatureParts {
  timestamp: string;
  testSignature?: string;
  liveSignature?: string;
}

export function parsePayMongoSignatureHeader(header: string | undefined): PayMongoSignatureParts | null {
  if (!header) return null;
  const parts: Record<string, string> = {};
  for (const chunk of header.split(',')) {
    const [key, ...rest] = chunk.trim().split('=');
    if (key && rest.length) parts[key] = rest.join('=');
  }
  if (!parts.t) return null;
  return { timestamp: parts.t, testSignature: parts.te || undefined, liveSignature: parts.li || undefined };
}

function signaturesEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Verifies a PayMongo webhook signature per docs: HMAC-SHA256 over
 * `${timestamp}.${rawBody}` with the endpoint webhook secret; `te` for
 * test-mode events, `li` for live. A freshness window guards replays.
 */
export function verifyPayMongoSignature(input: {
  rawBody: string;
  signatureHeader: string | undefined;
  webhookSecret: string;
  livemode?: boolean;
  toleranceSeconds?: number;
  nowSeconds?: number;
}): boolean {
  const parsed = parsePayMongoSignatureHeader(input.signatureHeader);
  if (!parsed || !input.webhookSecret) return false;

  const timestamp = Number(parsed.timestamp);
  if (!Number.isFinite(timestamp)) return false;
  const tolerance = input.toleranceSeconds ?? 3600;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > tolerance) return false;

  const expected = createHmac('sha256', input.webhookSecret)
    .update(`${parsed.timestamp}.${input.rawBody}`)
    .digest('hex');

  const candidates =
    input.livemode === true
      ? [parsed.liveSignature]
      : input.livemode === false
        ? [parsed.testSignature]
        : [parsed.testSignature, parsed.liveSignature];
  return candidates.some((candidate) => candidate !== undefined && signaturesEqual(candidate, expected));
}
