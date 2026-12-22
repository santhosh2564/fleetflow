import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/index.js';
import type { AuthenticatedUser } from '../../types/express.js';

export interface AuthUserRecord extends AuthenticatedUser {
  passwordHash: string;
}

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;

const AUTH_USER_SELECT = {
  ...SAFE_USER_SELECT,
  passwordHash: true,
} satisfies Prisma.UserSelect;

export async function findUserForAuthByEmail(
  normalizedEmail: string,
): Promise<AuthUserRecord | null> {
  return prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: AUTH_USER_SELECT,
  });
}

export async function findSafeUserById(id: string): Promise<AuthenticatedUser | null> {
  return prisma.user.findUnique({
    where: { id },
    select: SAFE_USER_SELECT,
  });
}

export const authRepository = {
  findUserForAuthByEmail,
  findSafeUserById,
};
