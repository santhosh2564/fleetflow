import { RideStatus } from '@prisma/client';

export const ACTIVE_RIDE_STATUSES = [
  RideStatus.ACCEPTED,
  RideStatus.DRIVER_ARRIVING,
  RideStatus.STARTED,
] as const;

export const DRIVER_TRANSITION_STATUSES = [
  RideStatus.DRIVER_ARRIVING,
  RideStatus.STARTED,
  RideStatus.COMPLETED,
] as const;

export type DriverTransitionStatus = (typeof DRIVER_TRANSITION_STATUSES)[number];

export const DRIVER_TRANSITION_PREVIOUS_STATUS: Record<DriverTransitionStatus, RideStatus> = {
  [RideStatus.DRIVER_ARRIVING]: RideStatus.ACCEPTED,
  [RideStatus.STARTED]: RideStatus.DRIVER_ARRIVING,
  [RideStatus.COMPLETED]: RideStatus.STARTED,
};

export const CANCELLABLE_RIDE_STATUSES = [
  RideStatus.REQUESTED,
  RideStatus.ACCEPTED,
  RideStatus.DRIVER_ARRIVING,
] as const;

export const TERMINAL_RIDE_STATUSES = [RideStatus.COMPLETED, RideStatus.CANCELLED] as const;

export function canDriverTransition(from: RideStatus, to: DriverTransitionStatus): boolean {
  return DRIVER_TRANSITION_PREVIOUS_STATUS[to] === from;
}

export function canCustomerCancel(status: RideStatus): boolean {
  return (CANCELLABLE_RIDE_STATUSES as readonly RideStatus[]).includes(status);
}

export function isTerminalRideStatus(status: RideStatus): boolean {
  return (TERMINAL_RIDE_STATUSES as readonly RideStatus[]).includes(status);
}
