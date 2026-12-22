import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { PageLoader } from '@/components/ui';
import { useAuth } from '@/features/auth';
import type { UserRole } from '@/types/domain';

export interface ProtectedRouteProps {
  allowedRoles?: readonly UserRole[];
  children?: ReactNode;
}

/**
 * Frontend route guard enforcing login and role UX checks after session hydration.
 * Backend authentication and authorization remain the authoritative security layer.
 */
export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <PageLoader label="Verifying session..." />;
  }

  if (!isAuthenticated || !user) {
    const requestedPath = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from: requestedPath }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace state={{ attemptedPath: location.pathname }} />;
  }

  return children ?? <Outlet />;
}
