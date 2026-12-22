import { randomBytes, randomUUID } from 'node:crypto';
import type { UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import express, { type Express } from 'express';
import { prisma } from '../src/config/index.js';
import {
  authenticate,
  authorize,
  errorHandler,
  notFoundHandler,
  requestIdMiddleware,
} from '../src/middleware/index.js';
import { createAuthRouter } from '../src/modules/auth/index.js';
import { sendSuccess } from '../src/utils/index.js';

export interface IsolatedTestUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  password: string;
}

export class TestUserRegistry {
  private readonly userIds = new Set<string>();

  async createUser(
    role: UserRole,
    overrides: { name?: string; email?: string; password?: string } = {},
  ): Promise<IsolatedTestUser> {
    const uniqueId = randomUUID();
    const email = (overrides.email ?? `test-${role.toLowerCase()}-${uniqueId}@fleetflow.test`)
      .trim()
      .toLowerCase();
    const name = overrides.name ?? `Test ${role}`;
    const password = overrides.password ?? `TestPass!${randomBytes(12).toString('base64url')}`;
    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    this.userIds.add(created.id);

    return {
      ...created,
      password,
    };
  }

  async deleteUserById(userId: string): Promise<void> {
    await prisma.user.deleteMany({
      where: { id: userId },
    });
    this.userIds.delete(userId);
  }

  async cleanup(): Promise<void> {
    const ids = Array.from(this.userIds);
    if (ids.length === 0) {
      return;
    }
    // Delete rides referencing isolated test users first (cascades ride_status_history)
    // to satisfy ON DELETE RESTRICT without affecting seeded demo records.
    await prisma.ride.deleteMany({
      where: {
        OR: [{ customerId: { in: ids } }, { driverId: { in: ids } }],
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: { in: ids },
      },
    });
    this.userIds.clear();
  }
}

/**
 * Builds a test-only Express app using the real auth router, `authenticate`,
 * `authorize`, and centralized `errorHandler`, avoiding temporary production routes.
 */
export function createRbacTestApp(): Express {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use('/api/auth', createAuthRouter({ loginRateLimit: { limit: 1000 } }));

  app.get('/api/__test__/customer', authenticate, authorize('CUSTOMER'), (req, res) => {
    sendSuccess(res, { data: { user: req.user } });
  });

  app.get('/api/__test__/driver', authenticate, authorize('DRIVER'), (req, res) => {
    sendSuccess(res, { data: { user: req.user } });
  });

  app.get('/api/__test__/admin', authenticate, authorize('ADMIN'), (req, res) => {
    sendSuccess(res, { data: { user: req.user } });
  });

  app.post('/api/__test__/admin-action', authenticate, authorize('ADMIN'), (req, res) => {
    sendSuccess(res, { data: { user: req.user } });
  });

  app.get('/api/__test__/deny-all', authenticate, authorize(), (_req, res) => {
    sendSuccess(res, { data: { reachable: true } });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export function assertNoSensitiveFields(rawBody: string, secrets: string[] = []): void {
  expectNoSubstring(rawBody, 'passwordHash');
  expectNoSubstring(rawBody, 'password_hash');
  expectNoSubstring(rawBody, '$2a$');
  expectNoSubstring(rawBody, '$2b$');
  expectNoSubstring(rawBody, '"stack"');
  for (const secret of secrets) {
    if (secret) {
      expectNoSubstring(rawBody, secret);
    }
  }
}

function expectNoSubstring(haystack: string, needle: string): void {
  if (haystack.includes(needle)) {
    throw new Error(`Response leaked sensitive content matching "${needle}".`);
  }
}
