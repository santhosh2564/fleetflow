import type { BadgeVariant } from '@/components/ui';
import type { DriverTransitionStatus, RideStatus } from '@/types/domain';

export const RIDE_STATUS_LABEL: Record<RideStatus, string> = {
  REQUESTED: 'Requested',
  ACCEPTED: 'Accepted',
  DRIVER_ARRIVING: 'Driver Arriving',
  STARTED: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const RIDE_STATUS_BADGE_VARIANT: Record<RideStatus, BadgeVariant> = {
  REQUESTED: 'amber',
  ACCEPTED: 'blue',
  DRIVER_ARRIVING: 'indigo',
  STARTED: 'sky',
  COMPLETED: 'emerald',
  CANCELLED: 'rose',
};

export const ALL_RIDE_STATUSES: readonly RideStatus[] = [
  'REQUESTED',
  'ACCEPTED',
  'DRIVER_ARRIVING',
  'STARTED',
  'COMPLETED',
  'CANCELLED',
];

export const ACTIVE_RIDE_STATUSES: readonly RideStatus[] = [
  'ACCEPTED',
  'DRIVER_ARRIVING',
  'STARTED',
];

export const CANCELLABLE_RIDE_STATUSES: readonly RideStatus[] = [
  'REQUESTED',
  'ACCEPTED',
  'DRIVER_ARRIVING',
];

export const TERMINAL_RIDE_STATUSES: readonly RideStatus[] = ['COMPLETED', 'CANCELLED'];

export const DRIVER_ASSIGNED_FILTER_STATUSES: readonly RideStatus[] = [
  'ACCEPTED',
  'DRIVER_ARRIVING',
  'STARTED',
  'COMPLETED',
  'CANCELLED',
];

export const NEXT_DRIVER_STATUS: Partial<Record<RideStatus, DriverTransitionStatus>> = {
  ACCEPTED: 'DRIVER_ARRIVING',
  DRIVER_ARRIVING: 'STARTED',
  STARTED: 'COMPLETED',
};

export const NEXT_DRIVER_ACTION_LABEL: Record<DriverTransitionStatus, string> = {
  DRIVER_ARRIVING: 'Mark Driver Arriving',
  STARTED: 'Start Ride',
  COMPLETED: 'Complete Ride',
};

export function isTerminalRideStatus(status: RideStatus): boolean {
  return TERMINAL_RIDE_STATUSES.includes(status);
}

export function isActiveRideStatus(status: RideStatus): boolean {
  return ACTIVE_RIDE_STATUSES.includes(status);
}

export function canCustomerCancelRide(status: RideStatus): boolean {
  return CANCELLABLE_RIDE_STATUSES.includes(status);
}

export function getNextDriverStatus(status: RideStatus): DriverTransitionStatus | null {
  return NEXT_DRIVER_STATUS[status] ?? null;
}
