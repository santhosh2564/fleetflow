import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { configureApiClient } from '@/lib/apiClient';
import { isApiError } from '@/lib/apiError';
import type { AuthUser, LoginRequest } from '@/types/domain';
import { fetchCurrentUser, loginRequest, logoutRequest } from './auth.api';
import { clearStoredAccessToken, getStoredAccessToken, setStoredAccessToken } from './auth.storage';
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContextDef';

const SESSION_EXPIRED_NOTICE = 'Your session is invalid or has expired. Please sign in again.';
const SESSION_VERIFY_ERROR_NOTICE =
  'We could not verify your session right now. Please sign in again.';

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() =>
    getStoredAccessToken() ? 'initializing' : 'unauthenticated',
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const isClearingRef = useRef(false);

  const clearLocalSession = useCallback(
    (notice: string | null) => {
      clearStoredAccessToken();
      queryClient.clear();
      setUser(null);
      setStatus('unauthenticated');
      setAuthNotice(notice);
    },
    [queryClient],
  );

  const handleUnauthorized = useCallback(() => {
    if (isClearingRef.current) {
      return;
    }

    // Only surface an expiration notice if a stored session was actually present.
    const hadStoredToken = getStoredAccessToken() !== null;
    isClearingRef.current = true;
    clearLocalSession(hadStoredToken ? SESSION_EXPIRED_NOTICE : null);
    queueMicrotask(() => {
      isClearingRef.current = false;
    });
  }, [clearLocalSession]);

  useEffect(() => {
    configureApiClient({
      getAccessToken: getStoredAccessToken,
      onUnauthorized: handleUnauthorized,
    });
  }, [handleUnauthorized]);

  useEffect(() => {
    const token = getStoredAccessToken();
    if (!token) {
      return;
    }

    const controller = new AbortController();
    let isActive = true;

    fetchCurrentUser(controller.signal)
      .then((hydratedUser) => {
        if (!isActive || controller.signal.aborted) {
          return;
        }
        setUser(hydratedUser);
        setStatus('authenticated');
        setAuthNotice(null);
      })
      .catch((error: unknown) => {
        if (!isActive || controller.signal.aborted) {
          return;
        }
        const notice =
          isApiError(error) && error.status === 401
            ? SESSION_EXPIRED_NOTICE
            : SESSION_VERIFY_ERROR_NOTICE;
        clearLocalSession(notice);
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [clearLocalSession]);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<AuthUser> => {
      const result = await loginRequest({
        email: credentials.email.trim().toLowerCase(),
        password: credentials.password,
      });

      // Clear any previous user's cached query data before activating the new session.
      queryClient.clear();
      setStoredAccessToken(result.accessToken);
      setUser(result.user);
      setStatus('authenticated');
      setAuthNotice(null);

      return result.user;
    },
    [queryClient],
  );

  const logout = useCallback(async (): Promise<void> => {
    // Immediately remove client-side token and cached user data.
    // Stateless JWTs remain valid server-side until expiry.
    clearLocalSession(null);

    try {
      await logoutRequest();
    } catch {
      // Best-effort stateless notification; local session is already cleared.
    }
  }, [clearLocalSession]);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      isInitializing: status === 'initializing',
      authNotice,
      login,
      logout,
      clearAuthNotice,
    }),
    [user, status, authNotice, login, logout, clearAuthNotice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
