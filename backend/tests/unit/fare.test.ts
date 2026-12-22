import { describe, expect, it } from 'vitest';
import { calculateEstimatedFare } from '../../src/utils/index.js';

describe('calculateEstimatedFare', () => {
  const defaultRates = { baseFareCents: 5000, perKmRateCents: 1500 };

  it('calculates exact minor-unit fares without floating-point drift', () => {
    expect(calculateEstimatedFare(12.5, defaultRates).toFixed(2)).toBe('237.50');
    expect(calculateEstimatedFare(8.0, defaultRates).toFixed(2)).toBe('170.00');
    expect(calculateEstimatedFare(18.4, defaultRates).toFixed(2)).toBe('326.00');
    expect(calculateEstimatedFare(6.2, defaultRates).toFixed(2)).toBe('143.00');
    expect(calculateEstimatedFare(0.1, defaultRates).toFixed(2)).toBe('51.50');
    expect(calculateEstimatedFare(10.33, defaultRates).toFixed(2)).toBe('204.95');
  });

  it('supports custom configured rates', () => {
    expect(
      calculateEstimatedFare(5.5, { baseFareCents: 1000, perKmRateCents: 250 }).toFixed(2),
    ).toBe('23.75');
    expect(calculateEstimatedFare(4, { baseFareCents: 0, perKmRateCents: 1000 }).toFixed(2)).toBe(
      '40.00',
    );
  });

  it('rejects invalid distances and rates', () => {
    expect(() => calculateEstimatedFare(0, defaultRates)).toThrow();
    expect(() => calculateEstimatedFare(-5, defaultRates)).toThrow();
    expect(() => calculateEstimatedFare(Number.NaN, defaultRates)).toThrow();
    expect(() => calculateEstimatedFare(Number.POSITIVE_INFINITY, defaultRates)).toThrow();
    expect(() => calculateEstimatedFare(5, { baseFareCents: -1, perKmRateCents: 1500 })).toThrow();
    expect(() => calculateEstimatedFare(5, { baseFareCents: 5000, perKmRateCents: 1.5 })).toThrow();
  });
});
