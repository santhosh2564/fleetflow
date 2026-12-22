import { randomUUID } from 'node:crypto';
import { UserRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import {
  JWT_ALGORITHM,
  parseDurationToSeconds,
  signAccessToken,
  UnauthorizedError,
  verifyAccessToken,
} from '../../src/utils/index.js';

const TEST_SECRET = 'unit-test-secret-key-at-least-32-chars-long';
const OTHER_SECRET = 'different-test-secret-key-at-least-32-chars';

describe('JWT utility helpers', () => {
  it('parses valid duration strings into seconds', () => {
    expect(parseDurationToSeconds('30s')).toBe(30);
    expect(parseDurationToSeconds('15m')).toBe(900);
    expect(parseDurationToSeconds('1h')).toBe(3600);
    expect(parseDurationToSeconds('2d')).toBe(172_800);
  });

  it('rejects invalid duration formats', () => {
    expect(() => parseDurationToSeconds('0h')).toThrow();
    expect(() => parseDurationToSeconds('1w')).toThrow();
    expect(() => parseDurationToSeconds('-5m')).toThrow();
    expect(() => parseDurationToSeconds('abc')).toThrow();
    expect(() => parseDurationToSeconds('9999999999999999d')).toThrow();
  });

  it('signs minimal HS256 tokens and verifies them round-trip', () => {
    const userId = randomUUID();
    const signed = signAccessToken(
      { id: userId, role: UserRole.DRIVER },
      { secret: TEST_SECRET, expiresIn: '15m' },
    );

    expect(signed.expiresIn).toBe('15m');
    expect(signed.expiresInSeconds).toBe(900);
    expect(Number.isNaN(Date.parse(signed.expiresAt))).toBe(false);

    const decodedHeader = jwt.decode(signed.accessToken, { complete: true });
    expect(decodedHeader?.header.alg).toBe(JWT_ALGORITHM);

    const payload = decodedHeader?.payload as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'jti', 'role', 'sub']);
    expect(payload.sub).toBe(userId);
    expect(payload.role).toBe(UserRole.DRIVER);
    expect(new Date((payload.exp as number) * 1000).toISOString()).toBe(signed.expiresAt);

    const verified = verifyAccessToken(signed.accessToken, TEST_SECRET);
    expect(verified.userId).toBe(userId);
    expect(verified.role).toBe(UserRole.DRIVER);
  });

  it('rejects tokens signed with a different secret', () => {
    const signed = signAccessToken(
      { id: randomUUID(), role: UserRole.CUSTOMER },
      { secret: OTHER_SECRET, expiresIn: '1h' },
    );

    expect(() => verifyAccessToken(signed.accessToken, TEST_SECRET)).toThrow(UnauthorizedError);
  });

  it('rejects expired tokens with TOKEN_EXPIRED code', () => {
    const expired = jwt.sign(
      {
        role: UserRole.CUSTOMER,
        iat: Math.floor(Date.now() / 1000) - 120,
        exp: Math.floor(Date.now() / 1000) - 60,
      },
      TEST_SECRET,
      { algorithm: JWT_ALGORITHM, subject: randomUUID() },
    );

    try {
      verifyAccessToken(expired, TEST_SECRET);
      expect.fail('Expected expired token to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as UnauthorizedError).code).toBe('TOKEN_EXPIRED');
    }
  });

  it('rejects HS512 and unsigned tokens', () => {
    const hs512Token = jwt.sign({ role: UserRole.ADMIN }, TEST_SECRET, {
      algorithm: 'HS512',
      subject: randomUUID(),
      expiresIn: '1h',
    });

    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(
      JSON.stringify({
        sub: randomUUID(),
        role: UserRole.ADMIN,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString('base64url');
    const unsignedToken = `${header}.${body}.`;

    expect(() => verifyAccessToken(hs512Token, TEST_SECRET)).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken(unsignedToken, TEST_SECRET)).toThrow(UnauthorizedError);
  });

  it('rejects malformed claims even with a valid signature', () => {
    const badRoleToken = jwt.sign({ role: 'SUPERUSER' }, TEST_SECRET, {
      algorithm: JWT_ALGORITHM,
      subject: randomUUID(),
      expiresIn: '1h',
    });
    const badSubToken = jwt.sign({ role: UserRole.CUSTOMER }, TEST_SECRET, {
      algorithm: JWT_ALGORITHM,
      subject: 'not-a-uuid',
      expiresIn: '1h',
    });
    const missingExpToken = jwt.sign({ role: UserRole.CUSTOMER }, TEST_SECRET, {
      algorithm: JWT_ALGORITHM,
      subject: randomUUID(),
    });
    const futureNbfToken = jwt.sign({ role: UserRole.CUSTOMER }, TEST_SECRET, {
      algorithm: JWT_ALGORITHM,
      subject: randomUUID(),
      expiresIn: '1h',
      notBefore: '10m',
    });

    expect(() => verifyAccessToken(badRoleToken, TEST_SECRET)).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken(badSubToken, TEST_SECRET)).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken(missingExpToken, TEST_SECRET)).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken(futureNbfToken, TEST_SECRET)).toThrow(UnauthorizedError);
  });

  it('rejects tokens whose payload was tampered without re-signing', () => {
    const signed = signAccessToken(
      { id: randomUUID(), role: UserRole.CUSTOMER },
      { secret: TEST_SECRET, expiresIn: '1h' },
    );
    const [header = '', payload = '', signature = ''] = signed.accessToken.split('.');
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    decoded.role = UserRole.ADMIN;
    const tamperedPayload = Buffer.from(JSON.stringify(decoded)).toString('base64url');
    const tamperedToken = `${header}.${tamperedPayload}.${signature}`;

    expect(() => verifyAccessToken(tamperedToken, TEST_SECRET)).toThrow(UnauthorizedError);
  });
});
