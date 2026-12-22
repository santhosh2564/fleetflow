import { Prisma } from '@prisma/client';
import { env } from '../config/index.js';

export interface FareRates {
  baseFareCents: number;
  perKmRateCents: number;
}

/**
 * Computes the authoritative ride fare on the server using integer minor-unit arithmetic
 * (`baseFareCents + round(distanceHundredths * perKmRateCents / 100)`) to avoid floating-point drift.
 */
export function calculateEstimatedFare(
  distanceKm: number,
  rates: FareRates = {
    baseFareCents: env.baseFareCents,
    perKmRateCents: env.perKmRateCents,
  },
): Prisma.Decimal {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    throw new Error('Distance must be a finite number greater than zero.');
  }
  if (
    !Number.isSafeInteger(rates.baseFareCents) ||
    rates.baseFareCents < 0 ||
    !Number.isSafeInteger(rates.perKmRateCents) ||
    rates.perKmRateCents < 0
  ) {
    throw new Error('Fare rates must be non-negative safe integers in minor units.');
  }

  const distanceHundredths = Math.round(distanceKm * 100);
  const fareCents =
    rates.baseFareCents + Math.round((distanceHundredths * rates.perKmRateCents) / 100);

  if (!Number.isSafeInteger(fareCents) || fareCents < 0) {
    throw new Error('Calculated fare exceeds safe integer bounds.');
  }

  return new Prisma.Decimal((fareCents / 100).toFixed(2));
}
