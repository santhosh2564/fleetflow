import { apiClient } from '@/lib/apiClient';
import type {
  AuthUser,
  LoginRequest,
  LoginResponse,
  LoginResponseData,
  LogoutResponse,
  MeResponse,
} from '@/types/domain';

export async function loginRequest(credentials: LoginRequest): Promise<LoginResponseData> {
  const response = await apiClient.post<LoginResponse, LoginRequest>('/auth/login', credentials, {
    skipAuth: true,
  });
  return response.data;
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthUser> {
  const response = await apiClient.get<MeResponse>('/auth/me', { signal });
  return response.data.user;
}

/**
 * Notifies the stateless logout endpoint. Does not revoke already issued JWTs server-side;
 * actual session termination happens by removing the client token and clearing cached data.
 */
export async function logoutRequest(): Promise<LogoutResponse> {
  return apiClient.post<LogoutResponse>('/auth/logout', undefined, {
    skipAuth: true,
  });
}
