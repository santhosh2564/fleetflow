import type { RideStatus } from '@/types/domain';

export interface RideListFilters {
  scope?: 'available' | 'assigned';
  status?: RideStatus;
  driverId?: string;
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const rideKeys = {
  all: ['rides'] as const,
  lists: () => ['rides', 'list'] as const,
  list: (filters: RideListFilters = {}) => ['rides', 'list', filters] as const,
  details: () => ['rides', 'detail'] as const,
  detail: (id: string) => ['rides', 'detail', id] as const,
};
