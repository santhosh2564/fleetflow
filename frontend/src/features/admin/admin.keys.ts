import type { UserRole } from '@/types/domain';

export interface AdminMetricsFilters {
  dateFrom?: string;
  dateTo?: string;
}

export const adminKeys = {
  all: ['admin'] as const,
  metrics: (filters: AdminMetricsFilters = {}) => ['admin', 'metrics', filters] as const,
  users: (role?: UserRole) => ['admin', 'users', { role: role ?? 'ALL' }] as const,
};
