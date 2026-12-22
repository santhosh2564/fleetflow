import { apiClient } from '@/lib/apiClient';
import type {
  AdminMetrics,
  AdminMetricsResponse,
  AdminUsersResponse,
  AdminUsersResponseData,
  UserRole,
} from '@/types/domain';
import type { AdminMetricsFilters } from './admin.keys';

export async function getAdminMetricsRequest(
  filters: AdminMetricsFilters = {},
  signal?: AbortSignal,
): Promise<AdminMetrics> {
  const response = await apiClient.get<AdminMetricsResponse>('/admin/metrics', {
    params: {
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    },
    signal,
  });
  return response.data;
}

export async function getAdminUsersRequest(
  role?: UserRole,
  signal?: AbortSignal,
): Promise<AdminUsersResponseData> {
  const response = await apiClient.get<AdminUsersResponse>('/admin/users', {
    params: { role },
    signal,
  });
  return response.data;
}
