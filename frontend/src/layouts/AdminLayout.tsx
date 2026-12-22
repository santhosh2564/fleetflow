import { ClipboardList } from 'lucide-react';
import { Link } from 'react-router';
import {
  adminNavSections,
  AppLayout,
  HeaderSignOutButton,
  SidebarAccountFooter,
} from '@/components/layout';
import { ROLE_BADGE_VARIANT, ROLE_LABEL, useAuth } from '@/features/auth';

export function AdminLayout() {
  const { user } = useAuth();

  return (
    <AppLayout
      workspaceLabel="Admin Control"
      brandTo="/admin"
      headerTitle="Operations Dashboard"
      headerSubtitle="Monitor all fleet bookings, drivers, and operational metrics."
      roleBadge={
        user ? { label: ROLE_LABEL[user.role], variant: ROLE_BADGE_VARIANT[user.role] } : undefined
      }
      sections={adminNavSections}
      sidebarFooter={<SidebarAccountFooter />}
      headerActions={
        <div className="flex items-center gap-2">
          <Link
            to="/admin/bookings"
            className="hidden h-8 items-center gap-1.5 rounded-md border border-border-strong bg-white px-3 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 sm:inline-flex"
          >
            <ClipboardList className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            <span>All Rides</span>
          </Link>
          <HeaderSignOutButton />
        </div>
      }
    />
  );
}
