import { CalendarPlus } from 'lucide-react';
import { Link } from 'react-router';
import {
  AppLayout,
  customerNavSections,
  HeaderSignOutButton,
  SidebarAccountFooter,
} from '@/components/layout';
import { ROLE_BADGE_VARIANT, ROLE_LABEL, useAuth } from '@/features/auth';

export function CustomerLayout() {
  const { user } = useAuth();

  return (
    <AppLayout
      workspaceLabel="Customer Portal"
      brandTo="/customer"
      headerTitle="Customer Workspace"
      headerSubtitle="Request rides, monitor live status, and manage upcoming bookings."
      roleBadge={
        user ? { label: ROLE_LABEL[user.role], variant: ROLE_BADGE_VARIANT[user.role] } : undefined
      }
      sections={customerNavSections}
      sidebarFooter={<SidebarAccountFooter />}
      headerActions={
        <div className="flex items-center gap-2">
          <Link
            to="/customer/book"
            className="hidden h-8 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-brand-700 sm:inline-flex"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Ride</span>
          </Link>
          <HeaderSignOutButton />
        </div>
      }
    />
  );
}
