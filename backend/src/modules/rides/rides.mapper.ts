import type { Prisma, RideStatus, UserRole } from '@prisma/client';

export interface RideParticipantDto {
  id: string;
  name: string;
  email?: string;
}

export interface RideDto {
  id: string;
  customerId: string;
  driverId: string | null;
  pickup: string;
  destination: string;
  estimatedDistance: number;
  estimatedFare: number;
  status: RideStatus;
  requestedAt: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  customer: RideParticipantDto;
  driver: RideParticipantDto | null;
}

export interface RideHistoryActorDto {
  id: string;
  name: string;
  role: UserRole;
}

export interface RideStatusHistoryDto {
  id: string;
  rideId: string;
  previousStatus: RideStatus | null;
  newStatus: RideStatus;
  timestamp: string;
  changedBy: RideHistoryActorDto;
}

export interface RideRecordWithParticipants {
  id: string;
  customerId: string;
  driverId: string | null;
  pickup: string;
  destination: string;
  estimatedDistance: Prisma.Decimal;
  estimatedFare: Prisma.Decimal;
  status: RideStatus;
  requestedAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  customer: { id: string; name: string; email: string };
  driver: { id: string; name: string; email: string } | null;
}

export interface RideHistoryRecordWithActor {
  id: string;
  rideId: string;
  previousStatus: RideStatus | null;
  newStatus: RideStatus;
  timestamp: Date;
  changedByUser: { id: string; name: string; role: UserRole };
}

function toParticipantDto(
  participant: { id: string; name: string; email: string },
  includeEmails: boolean,
): RideParticipantDto {
  return includeEmails
    ? { id: participant.id, name: participant.name, email: participant.email }
    : { id: participant.id, name: participant.name };
}

export function toRideDto(
  record: RideRecordWithParticipants,
  options: { includeEmails: boolean },
): RideDto {
  return {
    id: record.id,
    customerId: record.customerId,
    driverId: record.driverId,
    pickup: record.pickup,
    destination: record.destination,
    estimatedDistance: Number(record.estimatedDistance.toFixed(2)),
    estimatedFare: Number(record.estimatedFare.toFixed(2)),
    status: record.status,
    requestedAt: record.requestedAt.toISOString(),
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    customer: toParticipantDto(record.customer, options.includeEmails),
    driver: record.driver ? toParticipantDto(record.driver, options.includeEmails) : null,
  };
}

export function toRideStatusHistoryDto(record: RideHistoryRecordWithActor): RideStatusHistoryDto {
  return {
    id: record.id,
    rideId: record.rideId,
    previousStatus: record.previousStatus,
    newStatus: record.newStatus,
    timestamp: record.timestamp.toISOString(),
    changedBy: {
      id: record.changedByUser.id,
      name: record.changedByUser.name,
      role: record.changedByUser.role,
    },
  };
}
