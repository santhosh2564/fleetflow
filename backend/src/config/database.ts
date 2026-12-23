import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as {
  fleetflowPrisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    datasources: {
      db: {
        url: env.databaseUrl,
      },
    },
    // Allow sufficient wait time for private-network transaction acquisition under latency spikes.
    transactionOptions: {
      maxWait: 10_000,
      timeout: 10_000,
    },
    log: env.isDevelopment ? ['warn', 'error'] : ['error'],
  });
}

/**
 * Reusable singleton Prisma Client across the backend.
 * Cached on globalThis in non-production environments to avoid spawning extra
 * connection pools during tsx watch hot reloads.
 */
export const prisma: PrismaClient = globalForPrisma.fleetflowPrisma ?? createPrismaClient();

if (!env.isProduction) {
  globalForPrisma.fleetflowPrisma = prisma;
}

export async function verifyDatabaseConnection(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
  await verifyDatabaseConnection();
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
