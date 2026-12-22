export type UserRole = 'CUSTOMER' | 'DRIVER' | 'ADMIN';

export type RideStatus =
  'REQUESTED' | 'ACCEPTED' | 'DRIVER_ARRIVING' | 'STARTED' | 'COMPLETED' | 'CANCELLED';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponseData {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  expiresInSeconds: number;
  expiresAt: string;
  user: AuthUser;
}

export interface LoginResponse {
  success: true;
  message?: string;
  data: LoginResponseData;
}

export interface MeResponse {
  success: true;
  data: {
    user: AuthUser;
  };
}

export interface LogoutResponse {
  success: true;
  message: string;
  data: {
    serverRevoked: boolean;
  };
}

export interface RideParticipant {
  id: string;
  name: string;
  email?: string;
}

export interface RideDto {
  id: string;
  customerId: string;
  driverId: string | null;
  pickup: string;
  destination: string;
  estimatedDistance: number;
  estimatedFare: number;
  status: RideStatus;
  requestedAt: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  customer: RideParticipant;
  driver: RideParticipant | null;
}

export interface RideHistoryActor {
  id: string;
  name: string;
  role: UserRole;
}

export interface RideStatusHistoryItem {
  id: string;
  rideId: string;
  previousStatus: RideStatus | null;
  newStatus: RideStatus;
  timestamp: string;
  changedBy: RideHistoryActor;
}

export interface CreateRideRequest {
  pickup: string;
  destination: string;
  estimatedDistance: number;
  requestedAt: string;
  notes?: string | null;
}

export interface CreateRideResponseData {
  ride: RideDto;
  idempotentReplay: boolean;
}

export interface CreateRideResponse {
  success: true;
  message?: string;
  data: CreateRideResponseData;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListRidesResponseData {
  rides: RideDto[];
  total: number;
  meta?: PaginationMeta;
}

export interface ListRidesResponse {
  success: true;
  data: {
    rides: RideDto[];
    total: number;
  };
  meta?: PaginationMeta;
}

export interface RideDetailResponseData {
  ride: RideDto;
  statusHistory: RideStatusHistoryItem[];
}

export interface RideDetailResponse {
  success: true;
  data: RideDetailResponseData;
}

export interface CancelRideResponse {
  success: true;
  message?: string;
  data: {
    ride: RideDto;
  };
}

export type DriverTransitionStatus = 'DRIVER_ARRIVING' | 'STARTED' | 'COMPLETED';

export interface AcceptRideResponse {
  success: true;
  message?: string;
  data: {
    ride: RideDto;
  };
}

export interface UpdateRideStatusRequest {
  status: DriverTransitionStatus;
}

export interface UpdateRideStatusResponse {
  success: true;
  message?: string;
  data: {
    ride: RideDto;
  };
}

export interface AdminMetrics {
  totalRides: number;
  requestedRides: number;
  activeRides: number;
  completedRides: number;
  cancelledRides: number;
  statusBreakdown: Record<RideStatus, number>;
  totalCompletedRevenue: number;
}

export interface AdminMetricsResponse {
  success: true;
  data: AdminMetrics;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  customerRideCount: number;
  driverRideCount: number;
}

export interface AdminUsersResponseData {
  users: AdminUserSummary[];
  total: number;
}

export interface AdminUsersResponse {
  success: true;
  data: AdminUsersResponseData;
}

export interface HealthCheckResponse {
  success: true;
  message: string;
}
