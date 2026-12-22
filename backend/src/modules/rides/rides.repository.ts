import { type Prisma, RideStatus } from '@prisma/client';
import { prisma } from '../../config/index.js';
import type { RideHistoryRecordWithActor, RideRecordWithParticipants } from './rides.mapper.js';

const PARTICIPANT_SELECT = {
  id: true,
  name: true,
  email: true,
} satisfies Prisma.UserSelect;

const RIDE_WITH_PARTICIPANTS_SELECT = {
  id: true,
  customerId: true,
  driverId: true,
  pickup: true,
  destination: true,
  estimatedDistance: true,
  estimatedFare: true,
  status: true,
  requestedAt: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: PARTICIPANT_SELECT },
  driver: { select: PARTICIPANT_SELECT },
} satisfies Prisma.RideSelect;

const HISTORY_WITH_ACTOR_SELECT = {
  id: true,
  rideId: true,
  previousStatus: true,
  newStatus: true,
  timestamp: true,
  changedByUser: {
    select: {
      id: true,
      name: true,
      role: true,
    },
  },
} satisfies Prisma.RideStatusHistorySelect;

export interface CreateRideData {
  customerId: string;
  pickup: string;
  destination: string;
  estimatedDistance: Prisma.Decimal;
  estimatedFare: Prisma.Decimal;
  requestedAt: Date;
  notes: string | null;
  idempotencyKey: string | null;
  requestFingerprint: string | null;
}

export interface LockedRideRow {
  id: string;
  customer_id: string;
  driver_id: string | null;
  status: RideStatus;
}

export interface RideOwnershipRow {
  id: string;
  customerId: string;
  driverId: string | null;
  status: RideStatus;
}

export async function createRideWithHistory(
  tx: Prisma.TransactionClient,
  data: CreateRideData,
): Promise<RideRecordWithParticipants> {
  const created = await tx.ride.create({
    data: {
      customerId: data.customerId,
      driverId: null,
      pickup: data.pickup,
      destination: data.destination,
      estimatedDistance: data.estimatedDistance,
      estimatedFare: data.estimatedFare,
      status: RideStatus.REQUESTED,
      requestedAt: data.requestedAt,
      notes: data.notes,
      idempotencyKey: data.idempotencyKey,
      requestFingerprint: data.requestFingerprint,
    },
    select: RIDE_WITH_PARTICIPANTS_SELECT,
  });

  await tx.rideStatusHistory.create({
    data: {
      rideId: created.id,
      previousStatus: null,
      newStatus: RideStatus.REQUESTED,
      changedBy: data.customerId,
    },
  });

  return created;
}

export async function findRideByIdempotencyKey(
  client: Prisma.TransactionClient | typeof prisma,
  customerId: string,
  idempotencyKey: string,
): Promise<{ ride: RideRecordWithParticipants; requestFingerprint: string | null } | null> {
  const row = await client.ride.findUnique({
    where: {
      customerId_idempotencyKey: {
        customerId,
        idempotencyKey,
      },
    },
    select: {
      ...RIDE_WITH_PARTICIPANTS_SELECT,
      requestFingerprint: true,
    },
  });

  if (!row) {
    return null;
  }

  const { requestFingerprint, ...ride } = row;
  return { ride, requestFingerprint };
}

export interface FindRidesOptions {
  skip?: number;
  take?: number;
}

export async function findRides(
  where: Prisma.RideWhereInput,
  options: FindRidesOptions = {},
): Promise<{ rows: RideRecordWithParticipants[]; total: number }> {
  const [rows, total] = await prisma.$transaction([
    prisma.ride.findMany({
      where,
      select: RIDE_WITH_PARTICIPANTS_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: options.skip,
      take: options.take,
    }),
    prisma.ride.count({ where }),
  ]);

  return { rows, total };
}

export async function findRideWithHistoryById(id: string): Promise<{
  ride: RideRecordWithParticipants;
  statusHistory: RideHistoryRecordWithActor[];
} | null> {
  const row = await prisma.ride.findUnique({
    where: { id },
    select: {
      ...RIDE_WITH_PARTICIPANTS_SELECT,
      statusHistory: {
        select: HISTORY_WITH_ACTOR_SELECT,
        orderBy: [{ timestamp: 'asc' }, { id: 'asc' }],
      },
    },
  });

  if (!row) {
    return null;
  }

  const { statusHistory, ...ride } = row;
  return { ride, statusHistory };
}

export async function findRideOwnershipById(
  client: Prisma.TransactionClient | typeof prisma,
  id: string,
): Promise<RideOwnershipRow | null> {
  return client.ride.findUnique({
    where: { id },
    select: {
      id: true,
      customerId: true,
      driverId: true,
      status: true,
    },
  });
}

export async function acceptRideAtomically(
  tx: Prisma.TransactionClient,
  rideId: string,
  driverId: string,
): Promise<RideRecordWithParticipants | null> {
  const updated = await tx.ride.updateMany({
    where: {
      id: rideId,
      status: RideStatus.REQUESTED,
      driverId: null,
    },
    data: {
      driverId,
      status: RideStatus.ACCEPTED,
    },
  });

  if (updated.count !== 1) {
    return null;
  }

  await tx.rideStatusHistory.create({
    data: {
      rideId,
      previousStatus: RideStatus.REQUESTED,
      newStatus: RideStatus.ACCEPTED,
      changedBy: driverId,
    },
  });

  return tx.ride.findUniqueOrThrow({
    where: { id: rideId },
    select: RIDE_WITH_PARTICIPANTS_SELECT,
  });
}

export async function updateRideStatusAtomically(
  tx: Prisma.TransactionClient,
  rideId: string,
  driverId: string,
  expectedPreviousStatus: RideStatus,
  nextStatus: RideStatus,
): Promise<RideRecordWithParticipants | null> {
  const updated = await tx.ride.updateMany({
    where: {
      id: rideId,
      driverId,
      status: expectedPreviousStatus,
    },
    data: {
      status: nextStatus,
    },
  });

  if (updated.count !== 1) {
    return null;
  }

  await tx.rideStatusHistory.create({
    data: {
      rideId,
      previousStatus: expectedPreviousStatus,
      newStatus: nextStatus,
      changedBy: driverId,
    },
  });

  return tx.ride.findUniqueOrThrow({
    where: { id: rideId },
    select: RIDE_WITH_PARTICIPANTS_SELECT,
  });
}

export async function lockRideForUpdate(
  tx: Prisma.TransactionClient,
  rideId: string,
): Promise<LockedRideRow | null> {
  const rows = await tx.$queryRaw<LockedRideRow[]>`
    SELECT id, customer_id, driver_id, status
    FROM rides
    WHERE id = ${rideId}::uuid
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

export async function cancelLockedRide(
  tx: Prisma.TransactionClient,
  rideId: string,
  previousStatus: RideStatus,
  customerId: string,
): Promise<RideRecordWithParticipants> {
  // Preserve driver_id on cancellation for audit attribution; CANCELLED is excluded
  // from uq_rides_driver_single_active so the driver is immediately freed.
  const updated = await tx.ride.update({
    where: { id: rideId },
    data: { status: RideStatus.CANCELLED },
    select: RIDE_WITH_PARTICIPANTS_SELECT,
  });

  await tx.rideStatusHistory.create({
    data: {
      rideId,
      previousStatus,
      newStatus: RideStatus.CANCELLED,
      changedBy: customerId,
    },
  });

  return updated;
}

export const ridesRepository = {
  createRideWithHistory,
  findRideByIdempotencyKey,
  findRides,
  findRideWithHistoryById,
  findRideOwnershipById,
  acceptRideAtomically,
  updateRideStatusAtomically,
  lockRideForUpdate,
  cancelLockedRide,
};
