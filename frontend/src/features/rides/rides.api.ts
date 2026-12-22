import { apiClient } from '@/lib/apiClient';
import type {
  AcceptRideResponse,
  CancelRideResponse,
  CreateRideRequest,
  CreateRideResponse,
  CreateRideResponseData,
  DriverTransitionStatus,
  ListRidesResponse,
  ListRidesResponseData,
  RideDetailResponse,
  RideDetailResponseData,
  RideDto,
  UpdateRideStatusRequest,
  UpdateRideStatusResponse,
} from '@/types/domain';
import type { RideListFilters } from './rides.keys';

export async function createRideRequest(
  payload: CreateRideRequest,
  idempotencyKey: string,
): Promise<CreateRideResponseData> {
  const response = await apiClient.post<CreateRideResponse, CreateRideRequest>('/rides', payload, {
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  });
  return response.data;
}

export async function listRidesRequest(
  filters: RideListFilters = {},
  signal?: AbortSignal,
): Promise<ListRidesResponseData> {
  const response = await apiClient.get<ListRidesResponse>('/rides', {
    params: {
      scope: filters.scope,
      status: filters.status,
      driverId: filters.driverId,
      customerId: filters.customerId,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      search: filters.search,
      page: filters.page,
      limit: filters.limit,
    },
    signal,
  });
  return {
    rides: response.data.rides,
    total: response.data.total,
    meta: response.meta,
  };
}

export async function getRideDetailRequest(
  rideId: string,
  signal?: AbortSignal,
): Promise<RideDetailResponseData> {
  const response = await apiClient.get<RideDetailResponse>(`/rides/${encodeURIComponent(rideId)}`, {
    signal,
  });
  return response.data;
}

export async function cancelRideRequest(rideId: string): Promise<RideDto> {
  const response = await apiClient.post<CancelRideResponse>(
    `/rides/${encodeURIComponent(rideId)}/cancel`,
  );
  return response.data.ride;
}

export async function acceptRideRequest(rideId: string): Promise<RideDto> {
  const response = await apiClient.post<AcceptRideResponse>(
    `/rides/${encodeURIComponent(rideId)}/accept`,
  );
  return response.data.ride;
}

export async function updateRideStatusRequest(
  rideId: string,
  status: DriverTransitionStatus,
): Promise<RideDto> {
  const response = await apiClient.patch<UpdateRideStatusResponse, UpdateRideStatusRequest>(
    `/rides/${encodeURIComponent(rideId)}/status`,
    { status },
  );
  return response.data.ride;
}
