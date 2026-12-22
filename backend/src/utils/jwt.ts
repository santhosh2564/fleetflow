import { randomUUID } from 'node:crypto';
import { UserRole } from '@prisma/client';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/index.js';
import { UnauthorizedError } from './appError.js';

export const JWT_ALGORITHM = 'HS256' as const;

const DURATION_UNITS_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

const DURATION_PATTERN = /^([1-9]\d*)([smhd])$/;

const accessTokenPayloadSchema = z.object({
  sub: z.uuid(),
  role: z.enum([UserRole.CUSTOMER, UserRole.DRIVER, UserRole.ADMIN]),
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
});

export interface SignedAccessToken {
  accessToken: string;
  expiresIn: string;
  expiresInSeconds: number;
  expiresAt: string;
}

export interface VerifiedAccessToken {
  userId: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface SignAccessTokenOptions {
  secret?: string;
  expiresIn?: string;
}

export function parseDurationToSeconds(duration: string): number {
  const match = DURATION_PATTERN.exec(duration);
  if (!match) {
    throw new Error('Invalid JWT duration format.');
  }
  const amount = Number.parseInt(match[1] ?? '', 10);
  const unit = match[2] ?? '';
  const multiplier = DURATION_UNITS_SECONDS[unit];
  if (!Number.isSafeInteger(amount) || !multiplier) {
    throw new Error('Invalid JWT duration value.');
  }
  const totalSeconds = amount * multiplier;
  if (!Number.isSafeInteger(totalSeconds)) {
    throw new Error('JWT duration exceeds safe integer bounds.');
  }
  return totalSeconds;
}

export function signAccessToken(
  identity: { id: string; role: UserRole },
  options: SignAccessTokenOptions = {},
): SignedAccessToken {
  const secret = options.secret ?? env.jwtSecret;
  const expiresIn = options.expiresIn ?? env.jwtExpiresIn;
  const expiresInSeconds = parseDurationToSeconds(expiresIn);

  const accessToken = jwt.sign({ role: identity.role }, secret, {
    algorithm: JWT_ALGORITHM,
    subject: identity.id,
    expiresIn: expiresIn as SignOptions['expiresIn'],
    jwtid: randomUUID(),
  });

  const decoded = jwt.decode(accessToken);
  const expSeconds =
    typeof decoded === 'object' && decoded !== null && typeof decoded.exp === 'number'
      ? decoded.exp
      : Math.floor(Date.now() / 1000) + expiresInSeconds;

  const expMs = expSeconds * 1000;
  if (!Number.isFinite(expMs) || Number.isNaN(new Date(expMs).getTime())) {
    throw new Error('JWT expiry timestamp is out of range.');
  }

  return {
    accessToken,
    expiresIn,
    expiresInSeconds,
    expiresAt: new Date(expMs).toISOString(),
  };
}

export function verifyAccessToken(token: string, secret?: string): VerifiedAccessToken {
  let rawPayload: string | jwt.JwtPayload;

  try {
    rawPayload = jwt.verify(token, secret ?? env.jwtSecret, {
      algorithms: [JWT_ALGORITHM],
    });
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError(
        'Authentication token has expired. Please sign in again.',
        'TOKEN_EXPIRED',
      );
    }
    throw new UnauthorizedError('Invalid authentication token.', 'INVALID_TOKEN');
  }

  if (typeof rawPayload !== 'object' || rawPayload === null) {
    throw new UnauthorizedError('Invalid authentication token.', 'INVALID_TOKEN');
  }

  const parsed = accessTokenPayloadSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new UnauthorizedError('Invalid authentication token.', 'INVALID_TOKEN');
  }

  return {
    userId: parsed.data.sub,
    role: parsed.data.role,
    iat: parsed.data.iat,
    exp: parsed.data.exp,
  };
}
