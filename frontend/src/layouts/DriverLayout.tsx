import { ListChecks } from 'lucide-react';
import { Link } from 'react-router';
import {
  AppLayout,
  driverNavSections,
  HeaderSignOutButton,
  SidebarAccountFooter,
} from '@/components/layout';
import { ROLE_BADGE_VARIANT, ROLE_LABEL, useAuth } from '@/features/auth';

export function DriverLayout() {
  const { user } = useAuth();

  return (
    <AppLayout
      workspaceLabel="Driver Console"
      brandTo="/driver"
      headerTitle="Driver Workspace"
      headerSubtitle="Browse available ride requests and progress assigned trips."
      roleBadge={
        user ? { label: ROLE_LABEL[user.role], variant: ROLE_BADGE_VARIANT[user.role] } : undefined
      }
      sections={driverNavSections}
      sidebarFooter={<SidebarAccountFooter />}
      headerActions={
        <div className="flex items-center gap-2">
          <Link
            to="/driver/available"
            className="hidden h-8 items-center gap-1.5 rounded-md bg-navy-900 px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-navy-800 sm:inline-flex"
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Available Rides</span>
          </Link>
          <HeaderSignOutButton />
        </div>
      }
    />
  );
}
