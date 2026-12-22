import { RideStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  canCustomerCancel,
  canDriverTransition,
  isTerminalRideStatus,
} from '../../src/utils/index.js';

describe('rideLifecycle helpers', () => {
  it('allows only exact sequential driver transitions', () => {
    expect(canDriverTransition(RideStatus.ACCEPTED, RideStatus.DRIVER_ARRIVING)).toBe(true);
    expect(canDriverTransition(RideStatus.DRIVER_ARRIVING, RideStatus.STARTED)).toBe(true);
    expect(canDriverTransition(RideStatus.STARTED, RideStatus.COMPLETED)).toBe(true);

    // Skips, backwards, self, and terminal transitions must fail
    expect(canDriverTransition(RideStatus.REQUESTED, RideStatus.DRIVER_ARRIVING)).toBe(false);
    expect(canDriverTransition(RideStatus.REQUESTED, RideStatus.STARTED)).toBe(false);
    expect(canDriverTransition(RideStatus.REQUESTED, RideStatus.COMPLETED)).toBe(false);
    expect(canDriverTransition(RideStatus.ACCEPTED, RideStatus.STARTED)).toBe(false);
    expect(canDriverTransition(RideStatus.ACCEPTED, RideStatus.COMPLETED)).toBe(false);
    expect(canDriverTransition(RideStatus.DRIVER_ARRIVING, RideStatus.COMPLETED)).toBe(false);
    expect(canDriverTransition(RideStatus.STARTED, RideStatus.DRIVER_ARRIVING)).toBe(false);
    expect(canDriverTransition(RideStatus.COMPLETED, RideStatus.STARTED)).toBe(false);
    expect(canDriverTransition(RideStatus.CANCELLED, RideStatus.DRIVER_ARRIVING)).toBe(false);
    expect(canDriverTransition(RideStatus.DRIVER_ARRIVING, RideStatus.DRIVER_ARRIVING)).toBe(false);
  });

  it('allows customer cancellation strictly before STARTED', () => {
    expect(canCustomerCancel(RideStatus.REQUESTED)).toBe(true);
    expect(canCustomerCancel(RideStatus.ACCEPTED)).toBe(true);
    expect(canCustomerCancel(RideStatus.DRIVER_ARRIVING)).toBe(true);

    expect(canCustomerCancel(RideStatus.STARTED)).toBe(false);
    expect(canCustomerCancel(RideStatus.COMPLETED)).toBe(false);
    expect(canCustomerCancel(RideStatus.CANCELLED)).toBe(false);
  });

  it('identifies terminal ride statuses accurately', () => {
    expect(isTerminalRideStatus(RideStatus.COMPLETED)).toBe(true);
    expect(isTerminalRideStatus(RideStatus.CANCELLED)).toBe(true);
    expect(isTerminalRideStatus(RideStatus.REQUESTED)).toBe(false);
    expect(isTerminalRideStatus(RideStatus.ACCEPTED)).toBe(false);
    expect(isTerminalRideStatus(RideStatus.DRIVER_ARRIVING)).toBe(false);
    expect(isTerminalRideStatus(RideStatus.STARTED)).toBe(false);
  });
});
