import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { env } from '../../config/index.js';
import type { AuthenticatedUser } from '../../types/express.js';
import { signAccessToken, UnauthorizedError } from '../../utils/index.js';
import { authRepository } from './auth.repository.js';
import type { LoginInput } from './auth.validators.js';

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  expiresInSeconds: number;
  expiresAt: string;
  user: AuthenticatedUser;
}

let dummyPasswordHashPromise: Promise<string> | undefined;

/**
 * Generates a per-process random bcrypt hash used when an email does not exist,
 * keeping password verification timing comparable to prevent user enumeration.
 */
function getDummyPasswordHash(): Promise<string> {
  if (!dummyPasswordHashPromise) {
    dummyPasswordHashPromise = bcrypt
      .hash(randomBytes(32).toString('hex'), env.bcryptSaltRounds)
      .catch((error: unknown) => {
        dummyPasswordHashPromise = undefined;
        throw error;
      });
  }
  return dummyPasswordHashPromise;
}

export async function login(input: LoginInput): Promise<LoginResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await authRepository.findUserForAuthByEmail(normalizedEmail);

  const hashToCompare = user ? user.passwordHash : await getDummyPasswordHash();
  const passwordMatches = await bcrypt.compare(input.password, hashToCompare);

  if (!user || !passwordMatches) {
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const safeUser: AuthenticatedUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };

  const token = signAccessToken({ id: safeUser.id, role: safeUser.role });

  return {
    accessToken: token.accessToken,
    tokenType: 'Bearer',
    expiresIn: token.expiresIn,
    expiresInSeconds: token.expiresInSeconds,
    expiresAt: token.expiresAt,
    user: safeUser,
  };
}

export async function getCurrentUser(userId: string): Promise<AuthenticatedUser> {
  const user = await authRepository.findSafeUserById(userId);
  if (!user) {
    throw new UnauthorizedError('Account is unavailable. Please sign in again.', 'UNAUTHORIZED');
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export const authService = {
  login,
  getCurrentUser,
};
