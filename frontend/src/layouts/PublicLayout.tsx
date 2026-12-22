import { ArrowRight, Layers, LogIn } from 'lucide-react';
import { Link } from 'react-router';
import {
  AppLayout,
  HeaderSignOutButton,
  publicNavSections,
  SidebarAccountFooter,
} from '@/components/layout';
import { ROLE_HOME_ROUTE, useAuth } from '@/features/auth';

export function PublicLayout() {
  const { user, isAuthenticated } = useAuth();

  return (
    <AppLayout
      workspaceLabel="Fleet Platform"
      headerTitle="FleetFlow"
      headerSubtitle="Mini Fleet Booking & Tracking Platform"
      roleBadge={{ label: 'Public', variant: 'neutral' }}
      sections={publicNavSections}
      sidebarFooter={<SidebarAccountFooter />}
      headerActions={
        isAuthenticated && user ? (
          <div className="flex items-center gap-2">
            <Link
              to={ROLE_HOME_ROUTE[user.role]}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
            >
              <span>Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <HeaderSignOutButton />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/ui-kit"
              className="hidden h-8 items-center gap-1.5 rounded-md border border-border-strong bg-white px-3 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 sm:inline-flex"
            >
              <Layers className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
              <span>UI Kit</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign in</span>
            </Link>
          </div>
        )
      }
    />
  );
}
