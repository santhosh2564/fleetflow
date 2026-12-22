import type { NextFunction, Request, Response } from 'express';
import { authRepository } from '../modules/auth/auth.repository.js';
import { UnauthorizedError, verifyAccessToken } from '../utils/index.js';

function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }

  const parts = authorizationHeader.trim().split(' ');
  if (parts.length !== 2) {
    throw new UnauthorizedError('Malformed authorization header.', 'INVALID_TOKEN');
  }

  const scheme = parts[0];
  const token = parts[1];
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    throw new UnauthorizedError('Malformed authorization header.', 'INVALID_TOKEN');
  }

  return token;
}

/**
 * Authenticates requests using a Bearer JWT and loads the authoritative user record
 * from PostgreSQL so deleted accounts are rejected and frontend-supplied roles are ignored.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractBearerToken(req.header('authorization'));
  const claims = verifyAccessToken(token);

  const user = await authRepository.findSafeUserById(claims.userId);
  if (!user) {
    throw new UnauthorizedError('Account is unavailable. Please sign in again.', 'UNAUTHORIZED');
  }

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };

  next();
}
