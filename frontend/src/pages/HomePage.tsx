import { ArrowRight, ClipboardList, Layers, LogIn, Navigation, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { ROLE_BADGE_VARIANT, ROLE_HOME_ROUTE, ROLE_LABEL, useAuth } from '@/features/auth';
import type { UserRole } from '@/types/domain';

const workspaces: Array<{
  title: string;
  role: UserRole;
  badgeVariant: 'blue' | 'indigo' | 'emerald';
  icon: typeof ClipboardList;
  description: string;
}> = [
  {
    title: 'Customer Portal',
    role: 'CUSTOMER',
    badgeVariant: 'blue',
    icon: ClipboardList,
    description: 'Request rides, track live booking status, and review your trip history.',
  },
  {
    title: 'Driver Console',
    role: 'DRIVER',
    badgeVariant: 'indigo',
    icon: Navigation,
    description: 'Browse available requests, accept assigned rides, and update trip progress.',
  },
  {
    title: 'Admin Control',
    role: 'ADMIN',
    badgeVariant: 'emerald',
    icon: ShieldCheck,
    description: 'Monitor fleet bookings, drivers, customers, and operational revenue metrics.',
  },
];

export function HomePage() {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-navy-800/15 bg-navy-900 text-white">
        <div className="flex flex-col gap-5 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <Badge
              variant={isAuthenticated && user ? ROLE_BADGE_VARIANT[user.role] : 'blue'}
              size="sm"
              dot
              className="border-brand-500/40 bg-brand-600/20 text-brand-100"
            >
              {isAuthenticated && user
                ? `Signed in as ${ROLE_LABEL[user.role]}`
                : 'Fleet Booking & Tracking Platform'}
            </Badge>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              FleetFlow Operations Platform
            </h2>
            <p className="text-sm text-slate-300 sm:text-base">
              Secure role-based portals for customers, drivers, and operations administrators. Sign
              in with your FleetFlow account to access your assigned workspace.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {isAuthenticated && user ? (
              <Link
                to={ROLE_HOME_ROUTE[user.role]}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
              >
                <span>Open {ROLE_LABEL[user.role]} Dashboard</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            )}

            <Link
              to="/ui-kit"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-navy-600 bg-navy-800/70 px-4 text-sm font-medium text-slate-100 transition-colors hover:bg-navy-800"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>UI Kit</span>
            </Link>
          </div>
        </div>
      </Card>

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            Role-Protected Workspaces
          </h3>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {workspaces.map((workspace) => {
            const Icon = workspace.icon;
            const isOwnWorkspace = isAuthenticated && user?.role === workspace.role;

            return (
              <Card
                key={workspace.role}
                className={
                  isOwnWorkspace
                    ? 'flex h-full flex-col ring-2 ring-brand-500/40'
                    : 'flex h-full flex-col'
                }
              >
                <CardHeader className="border-b-0 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <Badge variant={workspace.badgeVariant} size="sm">
                      {workspace.role}
                    </Badge>
                  </div>
                  <CardTitle className="mt-3">{workspace.title}</CardTitle>
                  <CardDescription>{workspace.description}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto pt-2">
                  {isOwnWorkspace ? (
                    <Link
                      to={ROLE_HOME_ROUTE[workspace.role]}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
                    >
                      <span>Enter workspace</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : isAuthenticated ? (
                    <span className="text-xs font-medium text-slate-400">
                      Requires {workspace.role} access
                    </span>
                  ) : (
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
                    >
                      <span>Sign in to access</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Platform Architecture</CardTitle>
          <CardDescription>
            Authenticated frontend connected to Express 5, JWT + bcrypt, and PostgreSQL 16.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Authentication', value: 'Bearer JWT + DB lookup via /api/auth/me' },
              { label: 'Access Control', value: 'Role-guarded routes + backend RBAC' },
              { label: 'Session Storage', value: 'Tab-scoped sessionStorage + cache clear' },
              { label: 'Data Layer', value: 'TanStack Query + React Hook Form + Zod' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-border bg-surface-muted p-3.5"
              >
                <p className="text-xs font-semibold text-slate-500 uppercase">{item.label}</p>
                <p className="mt-1 text-sm font-medium text-navy-900">{item.value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
