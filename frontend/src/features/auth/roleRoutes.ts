import type { BadgeVariant } from '@/components/ui';
import type { UserRole } from '@/types/domain';

export const ROLE_HOME_ROUTE: Record<UserRole, string> = {
  CUSTOMER: '/customer',
  DRIVER: '/driver',
  ADMIN: '/admin',
};

export const ROLE_LABEL: Record<UserRole, string> = {
  CUSTOMER: 'Customer',
  DRIVER: 'Driver',
  ADMIN: 'Admin',
};

export const ROLE_BADGE_VARIANT: Record<UserRole, BadgeVariant> = {
  CUSTOMER: 'blue',
  DRIVER: 'indigo',
  ADMIN: 'emerald',
};

const ROLE_ROUTE_PREFIX: Record<UserRole, string> = {
  CUSTOMER: '/customer',
  DRIVER: '/driver',
  ADMIN: '/admin',
};

/**
 * Resolves a safe post-login redirect target. Rejects protocol-relative or external
 * URLs and falls back to the authenticated user's own dashboard if the requested path
 * belongs to a different role workspace.
 */
export function getSafeReturnPath(from: unknown, role: UserRole): string {
  const fallback = ROLE_HOME_ROUTE[role];

  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//')) {
    return fallback;
  }

  if (from === '/login' || from === '/unauthorized') {
    return fallback;
  }

  const pathname = from.split('?')[0]?.split('#')[0] ?? from;
  for (const [candidateRole, prefix] of Object.entries(ROLE_ROUTE_PREFIX) as Array<
    [UserRole, string]
  >) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return candidateRole === role ? from : fallback;
    }
  }

  return from;
}
