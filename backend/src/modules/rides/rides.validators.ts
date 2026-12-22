import { RideStatus } from '@prisma/client';
import { z } from 'zod';
import { DRIVER_TRANSITION_STATUSES } from '../../utils/index.js';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]+$/;
const MAX_PAST_SKEW_MS = 5 * 60 * 1000;
const MAX_DISTANCE_KM = 1000;

function isValidCalendarDate(value: string): boolean {
  if (!DATE_ONLY_PATTERN.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number.parseInt(yearStr ?? '', 10);
  const month = Number.parseInt(monthStr ?? '', 10);
  const day = Number.parseInt(dayStr ?? '', 10);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

const rideStatusEnum = z.enum([
  RideStatus.REQUESTED,
  RideStatus.ACCEPTED,
  RideStatus.DRIVER_ARRIVING,
  RideStatus.STARTED,
  RideStatus.COMPLETED,
  RideStatus.CANCELLED,
]);

export const idempotencyKeyHeaderSchema = z
  .string()
  .trim()
  .min(1, 'Idempotency-Key header cannot be empty.')
  .max(100, 'Idempotency-Key header must not exceed 100 characters.')
  .regex(
    IDEMPOTENCY_KEY_PATTERN,
    'Idempotency-Key may only contain letters, numbers, dots, underscores, colons, and hyphens.',
  );

export const rideIdParamsSchema = z
  .object({
    id: z.uuid({ error: 'Ride ID must be a valid UUID.' }),
  })
  .strict();

export const createRideBodySchema = z
  .object({
    pickup: z
      .string({ error: 'Pickup location is required.' })
      .trim()
      .min(3, 'Pickup location must be at least 3 characters.')
      .max(255, 'Pickup location must not exceed 255 characters.'),
    destination: z
      .string({ error: 'Destination is required.' })
      .trim()
      .min(3, 'Destination must be at least 3 characters.')
      .max(255, 'Destination must not exceed 255 characters.'),
    estimatedDistance: z
      .number({ error: 'Estimated distance must be a number (in km).' })
      .finite('Estimated distance must be a finite number.')
      .gt(0, 'Estimated distance must be greater than 0 km.')
      .max(MAX_DISTANCE_KM, `Estimated distance must not exceed ${MAX_DISTANCE_KM} km.`)
      .refine(
        (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
        'Estimated distance may have at most 2 decimal places.',
      ),
    requestedAt: z.iso
      .datetime({
        offset: true,
        error: 'Requested pickup time must be a valid ISO-8601 date/time with timezone.',
      })
      .refine((value) => !Number.isNaN(Date.parse(value)), 'Requested pickup time is invalid.')
      .refine(
        (value) => Date.parse(value) >= Date.now() - MAX_PAST_SKEW_MS,
        'Requested pickup time cannot be more than 5 minutes in the past.',
      )
      .transform((value) => new Date(value)),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes must not exceed 500 characters.')
      .nullable()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
  })
  .strict()
  .refine((data) => data.pickup.toLowerCase() !== data.destination.toLowerCase(), {
    path: ['destination'],
    message: 'Destination must be different from pickup location.',
  });

export const listRidesQuerySchema = z
  .object({
    scope: z.enum(['available', 'assigned']).optional(),
    status: rideStatusEnum.optional(),
    driverId: z.uuid({ error: 'driverId must be a valid UUID.' }).optional(),
    customerId: z.uuid({ error: 'customerId must be a valid UUID.' }).optional(),
    dateFrom: z
      .string()
      .refine(isValidCalendarDate, 'dateFrom must be a valid YYYY-MM-DD date.')
      .optional(),
    dateTo: z
      .string()
      .refine(isValidCalendarDate, 'dateTo must be a valid YYYY-MM-DD date.')
      .optional(),
    search: z
      .string()
      .trim()
      .max(100, 'Search query must not exceed 100 characters.')
      .transform((value) => (value.length > 0 ? value : undefined))
      .optional(),
    page: z.coerce
      .number()
      .int('page must be an integer.')
      .min(1, 'page must be at least 1.')
      .max(10_000, 'page must not exceed 10000.')
      .optional(),
    limit: z.coerce
      .number()
      .int('limit must be an integer.')
      .min(1, 'limit must be at least 1.')
      .max(100, 'limit must not exceed 100.')
      .optional(),
  })
  .strict()
  .refine((data) => !data.dateFrom || !data.dateTo || data.dateFrom <= data.dateTo, {
    path: ['dateTo'],
    message: 'dateTo must be on or after dateFrom.',
  });

export const updateRideStatusBodySchema = z
  .object({
    status: z.enum(DRIVER_TRANSITION_STATUSES, {
      error: 'Status must be one of DRIVER_ARRIVING, STARTED, or COMPLETED.',
    }),
  })
  .strict();

export type RideIdParams = z.infer<typeof rideIdParamsSchema>;
export type CreateRideInput = z.infer<typeof createRideBodySchema>;
export type ListRidesQuery = z.infer<typeof listRidesQuerySchema>;
export type UpdateRideStatusInput = z.infer<typeof updateRideStatusBodySchema>;

export const ridesValidators = {
  idempotencyKeyHeaderSchema,
  rideIdParamsSchema,
  createRideBodySchema,
  listRidesQuerySchema,
  updateRideStatusBodySchema,
};
