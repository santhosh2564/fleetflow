import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { TooManyRequestsError } from '../utils/index.js';

export const DEFAULT_LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_LOGIN_RATE_LIMIT_MAX = 10;

export interface LoginRateLimitOptions {
  windowMs?: number;
  limit?: number;
}

/**
 * Creates an IP-based rate limiter for `POST /api/auth/login` that forwards
 * standard FleetFlow 429 JSON error responses through the centralized error handler.
 */
export function createLoginRateLimiter(options: LoginRateLimitOptions = {}): RequestHandler {
  const windowMs = options.windowMs ?? DEFAULT_LOGIN_RATE_LIMIT_WINDOW_MS;
  const limit = options.limit ?? DEFAULT_LOGIN_RATE_LIMIT_MAX;

  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    handler(_req, _res, next) {
      next(
        new TooManyRequestsError(
          'Too many login attempts. Please try again later.',
          'TOO_MANY_REQUESTS',
        ),
      );
    },
  });
}
