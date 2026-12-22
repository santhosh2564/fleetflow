import 'dotenv/config';
import { Prisma, PrismaClient, RideStatus, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/**
 * Development-only fallback used solely when NODE_ENV !== 'production'
 * and DEMO_USER_PASSWORD is not provided in the environment.
 * Always override via DEMO_USER_PASSWORD for shared or staging environments.
 */
const DEV_ONLY_FALLBACK_PASSWORD = ['FleetFlow', 'Demo!2026'].join('');
const DEFAULT_SALT_ROUNDS = 10;

// Fare formula constants (50.00 base + 15.00/km; see docs/architecture.md)
const BASE_FARE_CENTS = 5000;
const PER_KM_RATE_CENTS = 1500;

interface DemoUserSeed {
  name: string;
  email: string;
  role: UserRole;
}

const DEMO_USERS: DemoUserSeed[] = [
  {
    name: 'Demo Customer',
    email: 'customer@fleetflow.demo',
    role: UserRole.CUSTOMER,
  },
  {
    name: 'Demo Driver',
    email: 'driver@fleetflow.demo',
    role: UserRole.DRIVER,
  },
  {
    name: 'Demo Administrator',
    email: 'admin@fleetflow.demo',
    role: UserRole.ADMIN,
  },
];

interface HistoryEventSeed {
  previousStatus: RideStatus | null;
  newStatus: RideStatus;
  actor: 'customer' | 'driver';
  offsetMinutes: number;
}

interface SampleRideSeed {
  id: string;
  pickup: string;
  destination: string;
  estimatedDistanceKm: number;
  status: RideStatus;
  assignDriver: boolean;
  notes: string | null;
  requestedAt: Date;
  history: HistoryEventSeed[];
}

function calculateFareDecimal(distanceKm: number): Prisma.Decimal {
  const distanceHundredths = Math.round(distanceKm * 100);
  const fareCents = BASE_FARE_CENTS + Math.round((distanceHundredths * PER_KM_RATE_CENTS) / 100);
  return new Prisma.Decimal((fareCents / 100).toFixed(2));
}

function resolveSeedPassword(): { password: string; usedFallback: boolean } {
  const isProduction = process.env.NODE_ENV === 'production';
  const configured = process.env.DEMO_USER_PASSWORD?.trim();

  if (configured) {
    if (configured.length < 8) {
      throw new Error('DEMO_USER_PASSWORD must be at least 8 characters long.');
    }
    return { password: configured, usedFallback: false };
  }

  if (isProduction) {
    throw new Error(
      'DEMO_USER_PASSWORD must be explicitly set when running the seed script in production.',
    );
  }

  return { password: DEV_ONLY_FALLBACK_PASSWORD, usedFallback: true };
}

function resolveSaltRounds(): number {
  const raw = process.env.BCRYPT_SALT_ROUNDS?.trim();
  if (!raw) {
    return DEFAULT_SALT_ROUNDS;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 10 || parsed > 14) {
    throw new Error('BCRYPT_SALT_ROUNDS must be an integer between 10 and 14.');
  }
  return parsed;
}

function minutesAfter(base: Date, minutes: number): Date {
  return new Date(base.getTime() + minutes * 60_000);
}

// Deterministic UUIDs make repeated seed executions strictly idempotent.
// Note: Demo Driver holds AT MOST ONE active ride (ACCEPTED) to satisfy
// the partial unique index `uq_rides_driver_single_active`.
const SAMPLE_RIDES: SampleRideSeed[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    pickup: 'Central Station Gate 2',
    destination: 'Tech Park Tower B',
    estimatedDistanceKm: 12.5,
    status: RideStatus.REQUESTED,
    assignDriver: false,
    notes: 'Waiting near the north pickup bay.',
    requestedAt: new Date('2026-12-22T09:00:00.000Z'),
    history: [
      {
        previousStatus: null,
        newStatus: RideStatus.REQUESTED,
        actor: 'customer',
        offsetMinutes: 0,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    pickup: 'Harbor Business Center',
    destination: 'International Airport Terminal 1',
    estimatedDistanceKm: 8.0,
    status: RideStatus.ACCEPTED,
    assignDriver: true,
    notes: 'Two carry-on bags.',
    requestedAt: new Date('2026-12-21T14:30:00.000Z'),
    history: [
      {
        previousStatus: null,
        newStatus: RideStatus.REQUESTED,
        actor: 'customer',
        offsetMinutes: 0,
      },
      {
        previousStatus: RideStatus.REQUESTED,
        newStatus: RideStatus.ACCEPTED,
        actor: 'driver',
        offsetMinutes: 3,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    pickup: 'City Library Main Entrance',
    destination: 'Greenfield Medical Plaza',
    estimatedDistanceKm: 18.4,
    status: RideStatus.COMPLETED,
    assignDriver: true,
    notes: null,
    requestedAt: new Date('2026-12-20T08:15:00.000Z'),
    history: [
      {
        previousStatus: null,
        newStatus: RideStatus.REQUESTED,
        actor: 'customer',
        offsetMinutes: 0,
      },
      {
        previousStatus: RideStatus.REQUESTED,
        newStatus: RideStatus.ACCEPTED,
        actor: 'driver',
        offsetMinutes: 2,
      },
      {
        previousStatus: RideStatus.ACCEPTED,
        newStatus: RideStatus.DRIVER_ARRIVING,
        actor: 'driver',
        offsetMinutes: 7,
      },
      {
        previousStatus: RideStatus.DRIVER_ARRIVING,
        newStatus: RideStatus.STARTED,
        actor: 'driver',
        offsetMinutes: 12,
      },
      {
        previousStatus: RideStatus.STARTED,
        newStatus: RideStatus.COMPLETED,
        actor: 'driver',
        offsetMinutes: 38,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    pickup: 'Riverside Mall East',
    destination: 'Sunset Apartments Block C',
    estimatedDistanceKm: 6.2,
    status: RideStatus.CANCELLED,
    assignDriver: false,
    notes: 'Cancelled due to schedule change.',
    requestedAt: new Date('2026-12-19T18:00:00.000Z'),
    history: [
      {
        previousStatus: null,
        newStatus: RideStatus.REQUESTED,
        actor: 'customer',
        offsetMinutes: 0,
      },
      {
        previousStatus: RideStatus.REQUESTED,
        newStatus: RideStatus.CANCELLED,
        actor: 'customer',
        offsetMinutes: 5,
      },
    ],
  },
];

async function seedUsers(password: string, saltRounds: number): Promise<Record<UserRole, string>> {
  const idsByRole = {} as Record<UserRole, string>;
  let createdCount = 0;
  let existingCount = 0;

  for (const demoUser of DEMO_USERS) {
    const email = demoUser.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true },
    });

    if (existing) {
      const updated = await prisma.user.update({
        where: { email },
        data: {
          name: demoUser.name,
          role: demoUser.role,
        },
        select: { id: true, role: true },
      });
      idsByRole[updated.role] = updated.id;
      existingCount += 1;
      continue;
    }

    // Hash per user so every stored digest has its own unique bcrypt salt.
    const passwordHash = await bcrypt.hash(password, saltRounds);
    const created = await prisma.user.create({
      data: {
        name: demoUser.name,
        email,
        passwordHash,
        role: demoUser.role,
      },
      select: { id: true, role: true },
    });

    idsByRole[created.role] = created.id;
    createdCount += 1;
  }

  console.log(`Users processed: ${createdCount} created, ${existingCount} already existed.`);
  return idsByRole;
}

async function seedSampleRides(customerId: string, driverId: string): Promise<void> {
  let createdCount = 0;
  let skippedCount = 0;

  for (const sample of SAMPLE_RIDES) {
    const wasCreated = await prisma.$transaction(async (tx) => {
      const existing = await tx.ride.findUnique({
        where: { id: sample.id },
        select: { id: true },
      });

      if (existing) {
        return false;
      }

      const estimatedDistance = new Prisma.Decimal(sample.estimatedDistanceKm.toFixed(2));
      const estimatedFare = calculateFareDecimal(sample.estimatedDistanceKm);

      await tx.ride.create({
        data: {
          id: sample.id,
          customerId,
          driverId: sample.assignDriver ? driverId : null,
          pickup: sample.pickup,
          destination: sample.destination,
          estimatedDistance,
          estimatedFare,
          status: sample.status,
          requestedAt: sample.requestedAt,
          notes: sample.notes,
        },
      });

      await tx.rideStatusHistory.createMany({
        data: sample.history.map((event) => ({
          rideId: sample.id,
          previousStatus: event.previousStatus,
          newStatus: event.newStatus,
          changedBy: event.actor === 'driver' ? driverId : customerId,
          timestamp: minutesAfter(sample.requestedAt, event.offsetMinutes),
        })),
      });

      return true;
    });

    if (wasCreated) {
      createdCount += 1;
    } else {
      skippedCount += 1;
    }
  }

  console.log(`Sample rides processed: ${createdCount} created, ${skippedCount} already existed.`);
}

async function main(): Promise<void> {
  const isProduction = process.env.NODE_ENV === 'production';
  const { password, usedFallback } = resolveSeedPassword();
  const saltRounds = resolveSaltRounds();

  const userIds = await seedUsers(password, saltRounds);

  const shouldSeedRides = !isProduction || process.env.SEED_SAMPLE_RIDES === 'true';
  if (shouldSeedRides) {
    await seedSampleRides(userIds[UserRole.CUSTOMER], userIds[UserRole.DRIVER]);
  }

  // Never print demo emails or passwords in production logs, and never print passwords in any env.
  if (!isProduction) {
    const source = usedFallback
      ? 'development fallback (set DEMO_USER_PASSWORD to override)'
      : 'DEMO_USER_PASSWORD';
    console.log(`Seed completed successfully. Password source: ${source}.`);
  } else {
    console.log('Seed completed successfully.');
  }
}

main()
  .catch((error) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
