import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import * as jwt from 'jsonwebtoken';

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('base64');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedB64] = stored.split(':');
  if (!salt || !expectedB64) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedB64, 'base64');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hashOtpCode(code: string, pepper: string): string {
  return sha256(`${pepper}:${code}`);
}

export function randomOpaqueToken(bytes = 48): string {
  return randomBytes(bytes).toString('base64url');
}

export function randomOtpCode(): string {
  // Uniform-ish 6-digit code for sandbox/dev credential checks; provider code in prod.
  const n = randomBytes(4).readUInt32BE(0) % 1_000_000;
  return String(n).padStart(6, '0');
}

export interface AccessTokenPayload {
  sub: string;
  email?: string;
  mobile?: string;
  sid?: string;
  type: 'access';
  jti: string;
}

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type' | 'jti'>, secret: string, ttlSeconds: number): string {
  return jwt.sign({ ...payload, type: 'access', jti: randomOpaqueToken(18) }, secret, {
    expiresIn: ttlSeconds,
    algorithm: 'HS256',
  });
}

export function verifyAccessToken(token: string, secret: string): AccessTokenPayload {
  const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
  if (typeof decoded === 'string' || decoded.type !== 'access' || typeof decoded.sub !== 'string') {
    throw new Error('Invalid access token');
  }
  return decoded as AccessTokenPayload;
}

export interface MfaTokenPayload {
  sub: string;
  type: 'mfa';
  jti: string;
}

export function signMfaToken(userId: string, secret: string, ttlSeconds = 300): string {
  return jwt.sign({ sub: userId, type: 'mfa', jti: randomOpaqueToken(18) }, secret, {
    expiresIn: ttlSeconds,
    algorithm: 'HS256',
  });
}

export function verifyMfaToken(token: string, secret: string): MfaTokenPayload {
  const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
  if (typeof decoded === 'string' || decoded.type !== 'mfa' || typeof decoded.sub !== 'string') {
    throw new Error('Invalid MFA token');
  }
  return decoded as MfaTokenPayload;
}
