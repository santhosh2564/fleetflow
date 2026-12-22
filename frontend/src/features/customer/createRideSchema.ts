import { z } from 'zod';
import type { CreateRideRequest } from '@/types/domain';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;
const MAX_PAST_SKEW_MS = 5 * 60 * 1000;
const MAX_DISTANCE_KM = 1000;

function combineLocalDateAndTime(dateStr: string, timeStr: string): Date | null {
  if (!DATE_PATTERN.test(dateStr) || !TIME_PATTERN.test(timeStr)) {
    return null;
  }

  const [yStr, mStr, dStr] = dateStr.split('-');
  const [hStr, minStr] = timeStr.split(':');
  const year = Number.parseInt(yStr ?? '', 10);
  const month = Number.parseInt(mStr ?? '', 10);
  const day = Number.parseInt(dStr ?? '', 10);
  const hour = Number.parseInt(hStr ?? '', 10);
  const minute = Number.parseInt(minStr ?? '', 10);

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  const combined = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    combined.getFullYear() !== year ||
    combined.getMonth() !== month - 1 ||
    combined.getDate() !== day
  ) {
    return null;
  }

  return combined;
}

export const createRideFormSchema = z
  .object({
    pickup: z
      .string()
      .trim()
      .min(3, 'Pickup location must be at least 3 characters.')
      .max(255, 'Pickup location must not exceed 255 characters.'),
    destination: z
      .string()
      .trim()
      .min(3, 'Destination must be at least 3 characters.')
      .max(255, 'Destination must not exceed 255 characters.'),
    estimatedDistance: z
      .string()
      .trim()
      .min(1, 'Estimated distance (in km) is required.')
      .refine((value) => {
        const parsed = Number(value);
        return Number.isFinite(parsed) && parsed > 0;
      }, 'Estimated distance must be a number greater than 0 km.')
      .refine(
        (value) => Number(value) <= MAX_DISTANCE_KM,
        `Estimated distance must not exceed ${MAX_DISTANCE_KM} km.`,
      )
      .refine((value) => {
        const parsed = Number(value);
        return Number.isFinite(parsed) && Math.abs(parsed * 100 - Math.round(parsed * 100)) < 1e-6;
      }, 'Estimated distance may have at most 2 decimal places.'),
    requestedDate: z.string().trim().regex(DATE_PATTERN, 'Please select a valid pickup date.'),
    requestedTime: z.string().trim().regex(TIME_PATTERN, 'Please select a valid pickup time.'),
    notes: z.string().trim().max(500, 'Notes must not exceed 500 characters.'),
  })
  .superRefine((data, ctx) => {
    if (
      data.pickup.trim().length >= 3 &&
      data.destination.trim().length >= 3 &&
      data.pickup.trim().toLowerCase() === data.destination.trim().toLowerCase()
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['destination'],
        message: 'Destination must be different from pickup location.',
      });
    }

    const combined = combineLocalDateAndTime(data.requestedDate, data.requestedTime);
    if (!combined) {
      ctx.addIssue({
        code: 'custom',
        path: ['requestedDate'],
        message: 'Please choose a valid pickup date and time.',
      });
      return;
    }

    if (combined.getTime() < Date.now() - MAX_PAST_SKEW_MS) {
      ctx.addIssue({
        code: 'custom',
        path: ['requestedTime'],
        message: 'Pickup date and time cannot be more than 5 minutes in the past.',
      });
    }
  });

export type CreateRideFormValues = z.infer<typeof createRideFormSchema>;

/**
 * Converts validated form values to the backend request body.
 * Intentionally omits `estimatedFare` so the server always computes the authoritative fare.
 */
export function toCreateRidePayload(values: CreateRideFormValues): CreateRideRequest {
  const combined = combineLocalDateAndTime(values.requestedDate, values.requestedTime);
  if (!combined) {
    throw new Error('Invalid pickup date/time.');
  }

  const trimmedNotes = values.notes.trim();
  return {
    pickup: values.pickup.trim(),
    destination: values.destination.trim(),
    estimatedDistance: Number(Number(values.estimatedDistance.trim()).toFixed(2)),
    requestedAt: combined.toISOString(),
    notes: trimmedNotes.length > 0 ? trimmedNotes : null,
  };
}
