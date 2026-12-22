import { type ReactNode, useState } from 'react';
import { Outlet } from 'react-router';
import type { BadgeVariant } from '@/components/ui';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import type { NavSection } from './navConfig';

export interface AppLayoutProps {
  workspaceLabel: string;
  brandTo?: string;
  headerTitle: string;
  headerSubtitle?: string;
  roleBadge?: {
    label: string;
    variant: BadgeVariant;
  };
  sections: NavSection[];
  headerActions?: ReactNode;
  sidebarFooter?: ReactNode;
  children?: ReactNode;
}

export function AppLayout({
  workspaceLabel,
  brandTo = '/',
  headerTitle,
  headerSubtitle,
  roleBadge,
  sections,
  headerActions,
  sidebarFooter,
  children,
}: AppLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-canvas text-slate-900">
      <Sidebar
        sections={sections}
        workspaceLabel={workspaceLabel}
        brandTo={brandTo}
        footer={sidebarFooter}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={headerTitle}
          subtitle={headerSubtitle}
          roleBadge={roleBadge}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          actions={headerActions}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
