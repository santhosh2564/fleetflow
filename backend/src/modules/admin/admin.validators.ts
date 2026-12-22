import { UserRole } from '@prisma/client';
import { z } from 'zod';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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

export const adminMetricsQuerySchema = z
  .object({
    dateFrom: z
      .string()
      .refine(isValidCalendarDate, 'dateFrom must be a valid YYYY-MM-DD date.')
      .optional(),
    dateTo: z
      .string()
      .refine(isValidCalendarDate, 'dateTo must be a valid YYYY-MM-DD date.')
      .optional(),
  })
  .strict()
  .refine((data) => !data.dateFrom || !data.dateTo || data.dateFrom <= data.dateTo, {
    path: ['dateTo'],
    message: 'dateTo must be on or after dateFrom.',
  });

export const adminUsersQuerySchema = z
  .object({
    role: z.enum([UserRole.CUSTOMER, UserRole.DRIVER, UserRole.ADMIN]).optional(),
  })
  .strict();

export type AdminMetricsQuery = z.infer<typeof adminMetricsQuerySchema>;
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;

export const adminValidators = {
  adminMetricsQuerySchema,
  adminUsersQuerySchema,
};
