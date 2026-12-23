import { createHash } from 'node:crypto';
import { Prisma, RideStatus, UserRole } from '@prisma/client';
import { prisma } from '../../config/index.js';
import type { AuthenticatedUser } from '../../types/express.js';
import {
  BadRequestError,
  calculateEstimatedFare,
  canCustomerCancel,
  ConflictError,
  DRIVER_TRANSITION_PREVIOUS_STATUS,
  type DriverTransitionStatus,
  ForbiddenError,
  NotFoundError,
} from '../../utils/index.js';
import {
  type RideDto,
  type RideStatusHistoryDto,
  toRideDto,
  toRideStatusHistoryDto,
} from './rides.mapper.js';
import { ridesRepository } from './rides.repository.js';
import type { CreateRideInput, ListRidesQuery } from './rides.validators.js';

export interface CreateRideResult {
  ride: RideDto;
  idempotentReplay: boolean;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListRidesResult {
  rides: RideDto[];
  total: number;
  meta: PaginationMeta;
}

const DEFAULT_PAGE_LIMIT = 50;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RideDetailResult {
  ride: RideDto;
  statusHistory: RideStatusHistoryDto[];
}

function computeRequestFingerprint(input: CreateRideInput): string {
  const canonicalPayload = JSON.stringify({
    pickup: input.pickup,
    destination: input.destination,
    estimatedDistance: Number(input.estimatedDistance.toFixed(2)),
    requestedAt: input.requestedAt.toISOString(),
    notes: input.notes,
  });

  return createHash('sha256').update(canonicalPayload).digest('hex');
}

function isUniqueViolation(error: unknown, hint?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }
  if (!hint) {
    return true;
  }

  const target = error.meta?.target;
  if (typeof target === 'string' && target.includes(hint)) {
    return true;
  }
  if (Array.isArray(target) && target.some((entry) => String(entry).includes(hint))) {
    return true;
  }
  return error.message.includes(hint);
}

function resolveIdempotentMatch(
  existingFingerprint: string | null,
  expectedFingerprint: string,
): void {
  if (existingFingerprint !== expectedFingerprint) {
    throw new ConflictError(
      'This Idempotency-Key was already used with different booking details.',
      'CONFLICT_IDEMPOTENCY_KEY_REUSED',
    );
  }
}

export async function createRide(
  actor: AuthenticatedUser,
  input: CreateRideInput,
  idempotencyKey: string | null,
): Promise<CreateRideResult> {
  if (actor.role !== UserRole.CUSTOMER) {
    throw new ForbiddenError('Only customers can create ride requests.', 'FORBIDDEN');
  }

  const estimatedDistance = new Prisma.Decimal(input.estimatedDistance.toFixed(2));
  const estimatedFare = calculateEstimatedFare(input.estimatedDistance);
  const requestFingerprint = idempotencyKey ? computeRequestFingerprint(input) : null;

  // Check existing idempotency key outside an interactive transaction so replays and
  // payload mismatches never wait on or consume a BEGIN transaction slot.
  if (idempotencyKey && requestFingerprint) {
    const existing = await ridesRepository.findRideByIdempotencyKey(
      prisma,
      actor.id,
      idempotencyKey,
    );
    if (existing) {
      resolveIdempotentMatch(existing.requestFingerprint, requestFingerprint);
      return {
        ride: toRideDto(existing.ride, { includeEmails: false }),
        idempotentReplay: true,
      };
    }
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      return ridesRepository.createRideWithHistory(tx, {
        customerId: actor.id,
        pickup: input.pickup,
        destination: input.destination,
        estimatedDistance,
        estimatedFare,
        requestedAt: input.requestedAt,
        notes: input.notes,
        idempotencyKey,
        requestFingerprint,
      });
    });

    return {
      ride: toRideDto(created, { includeEmails: false }),
      idempotentReplay: false,
    };
  } catch (error) {
    if (idempotencyKey && requestFingerprint && isUniqueViolation(error)) {
      const existing = await ridesRepository.findRideByIdempotencyKey(
        prisma,
        actor.id,
        idempotencyKey,
      );
      if (existing) {
        resolveIdempotentMatch(existing.requestFingerprint, requestFingerprint);
        return {
          ride: toRideDto(existing.ride, { includeEmails: false }),
          idempotentReplay: true,
        };
      }
    }
    throw error;
  }
}

export async function listRides(
  actor: AuthenticatedUser,
  query: ListRidesQuery,
): Promise<ListRidesResult> {
  const where: Prisma.RideWhereInput = {};

  if (actor.role === UserRole.CUSTOMER) {
    if (
      query.scope ||
      query.driverId ||
      query.customerId ||
      query.dateFrom ||
      query.dateTo ||
      query.search
    ) {
      throw new ForbiddenError(
        'You do not have permission to use those ride filters.',
        'FORBIDDEN',
      );
    }
    where.customerId = actor.id;
    if (query.status) {
      where.status = query.status;
    }
  } else if (actor.role === UserRole.DRIVER) {
    if (query.driverId || query.customerId || query.dateFrom || query.dateTo || query.search) {
      throw new ForbiddenError(
        'You do not have permission to use those ride filters.',
        'FORBIDDEN',
      );
    }
    const scope = query.scope ?? 'assigned';
    if (scope === 'available') {
      if (query.status && query.status !== RideStatus.REQUESTED) {
        throw new BadRequestError(
          'Available rides can only be queried with status REQUESTED.',
          'VALIDATION_ERROR',
        );
      }
      where.status = RideStatus.REQUESTED;
      where.driverId = null;
    } else {
      where.driverId = actor.id;
      if (query.status) {
        where.status = query.status;
      }
    }
  } else if (actor.role === UserRole.ADMIN) {
    if (query.scope) {
      throw new BadRequestError(
        'The scope filter is only available for drivers.',
        'VALIDATION_ERROR',
      );
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.driverId) {
      where.driverId = query.driverId;
    }
    if (query.customerId) {
      where.customerId = query.customerId;
    }
    if (query.dateFrom || query.dateTo) {
      const requestedAtFilter: Prisma.DateTimeFilter = {};
      if (query.dateFrom) {
        requestedAtFilter.gte = new Date(`${query.dateFrom}T00:00:00.000Z`);
      }
      if (query.dateTo) {
        const endExclusiveMs = Date.parse(`${query.dateTo}T00:00:00.000Z`) + 86_400_000;
        requestedAtFilter.lt = new Date(endExclusiveMs);
      }
      where.requestedAt = requestedAtFilter;
    }
    if (query.search) {
      const term = query.search;
      const orFilters: Prisma.RideWhereInput[] = [
        { pickup: { contains: term, mode: 'insensitive' } },
        { destination: { contains: term, mode: 'insensitive' } },
        { customer: { name: { contains: term, mode: 'insensitive' } } },
        { customer: { email: { contains: term, mode: 'insensitive' } } },
        { driver: { name: { contains: term, mode: 'insensitive' } } },
        { driver: { email: { contains: term, mode: 'insensitive' } } },
      ];
      if (UUID_PATTERN.test(term)) {
        orFilters.push({ id: term });
      }
      where.OR = orFilters;
    }
  } else {
    throw new ForbiddenError('You do not have permission to view rides.', 'FORBIDDEN');
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? DEFAULT_PAGE_LIMIT;
  const skip = (page - 1) * limit;

  const { rows, total } = await ridesRepository.findRides(where, { skip, take: limit });
  const includeEmails = actor.role === UserRole.ADMIN;
  const rides = rows.map((row) => toRideDto(row, { includeEmails }));
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    rides,
    total,
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

export async function getRideById(
  actor: AuthenticatedUser,
  rideId: string,
): Promise<RideDetailResult> {
  const result = await ridesRepository.findRideWithHistoryById(rideId);
  if (!result) {
    throw new NotFoundError('Ride not found.', 'NOT_FOUND');
  }

  const { ride, statusHistory } = result;

  if (actor.role === UserRole.CUSTOMER) {
    if (ride.customerId !== actor.id) {
      throw new ForbiddenError('You do not have permission to view this ride.', 'FORBIDDEN');
    }
  } else if (actor.role === UserRole.DRIVER) {
    const isAssignedDriver = ride.driverId === actor.id;
    const isAvailableRide = ride.status === RideStatus.REQUESTED && ride.driverId === null;
    if (!isAssignedDriver && !isAvailableRide) {
      throw new ForbiddenError('You do not have permission to view this ride.', 'FORBIDDEN');
    }
  } else if (actor.role !== UserRole.ADMIN) {
    throw new ForbiddenError('You do not have permission to view this ride.', 'FORBIDDEN');
  }

  return {
    ride: toRideDto(ride, { includeEmails: actor.role === UserRole.ADMIN }),
    statusHistory: statusHistory.map(toRideStatusHistoryDto),
  };
}

export async function acceptRide(actor: AuthenticatedUser, rideId: string): Promise<RideDto> {
  if (actor.role !== UserRole.DRIVER) {
    throw new ForbiddenError('Only drivers can accept rides.', 'FORBIDDEN');
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      return ridesRepository.acceptRideAtomically(tx, rideId, actor.id);
    });

    if (!updated) {
      const existing = await ridesRepository.findRideOwnershipById(prisma, rideId);
      if (!existing) {
        throw new NotFoundError('Ride not found.', 'NOT_FOUND');
      }
      if (existing.driverId === actor.id) {
        throw new ConflictError(
          'You have already accepted this ride.',
          'CONFLICT_RIDE_ALREADY_ACCEPTED',
        );
      }
      throw new ConflictError(
        'This ride is no longer available for acceptance.',
        'CONFLICT_RIDE_NOT_AVAILABLE',
      );
    }

    return toRideDto(updated, { includeEmails: false });
  } catch (error) {
    if (
      isUniqueViolation(error, 'uq_rides_driver_single_active') ||
      isUniqueViolation(error, 'driver_id')
    ) {
      throw new ConflictError(
        'You already have an active ride. Complete or cancel it before accepting another.',
        'CONFLICT_DRIVER_HAS_ACTIVE_RIDE',
      );
    }
    throw error;
  }
}

export async function updateRideStatus(
  actor: AuthenticatedUser,
  rideId: string,
  nextStatus: DriverTransitionStatus,
): Promise<RideDto> {
  if (actor.role !== UserRole.DRIVER) {
    throw new ForbiddenError('Only drivers can update ride status.', 'FORBIDDEN');
  }

  const expectedPreviousStatus = DRIVER_TRANSITION_PREVIOUS_STATUS[nextStatus];

  const updated = await prisma.$transaction(async (tx) => {
    return ridesRepository.updateRideStatusAtomically(
      tx,
      rideId,
      actor.id,
      expectedPreviousStatus,
      nextStatus,
    );
  });

  if (!updated) {
    const existing = await ridesRepository.findRideOwnershipById(prisma, rideId);
    if (!existing) {
      throw new NotFoundError('Ride not found.', 'NOT_FOUND');
    }
    if (existing.driverId !== actor.id) {
      throw new ForbiddenError(
        'Only the assigned driver can update this ride status.',
        'FORBIDDEN',
      );
    }
    throw new ConflictError(
      `Cannot transition ride from ${existing.status} to ${nextStatus}.`,
      'CONFLICT_INVALID_TRANSITION',
    );
  }

  return toRideDto(updated, { includeEmails: false });
}

export async function cancelRide(actor: AuthenticatedUser, rideId: string): Promise<RideDto> {
  if (actor.role !== UserRole.CUSTOMER) {
    throw new ForbiddenError('Only customers can cancel ride requests.', 'FORBIDDEN');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const locked = await ridesRepository.lockRideForUpdate(tx, rideId);
    if (!locked) {
      throw new NotFoundError('Ride not found.', 'NOT_FOUND');
    }
    if (locked.customer_id !== actor.id) {
      throw new ForbiddenError('You can only cancel your own ride requests.', 'FORBIDDEN');
    }
    if (!canCustomerCancel(locked.status)) {
      throw new ConflictError(
        `Cannot cancel ride in ${locked.status} status. Rides can only be cancelled before STARTED.`,
        'CONFLICT_CANNOT_CANCEL',
      );
    }

    return ridesRepository.cancelLockedRide(tx, rideId, locked.status, actor.id);
  });

  return toRideDto(updated, { includeEmails: false });
}

export const ridesService = {
  createRide,
  listRides,
  getRideById,
  acceptRide,
  updateRideStatus,
  cancelRide,
};
