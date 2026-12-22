import { CarFront, X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { Link, NavLink } from 'react-router';
import { cn } from '@/lib/cn';
import type { NavSection } from './navConfig';

export interface SidebarProps {
  sections: NavSection[];
  workspaceLabel: string;
  brandTo?: string;
  footer?: ReactNode;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarContentProps {
  sections: NavSection[];
  workspaceLabel: string;
  brandTo?: string;
  footer?: ReactNode;
  onNavigate?: () => void;
  onClose?: () => void;
}

function SidebarContent({
  sections,
  workspaceLabel,
  brandTo = '/',
  footer,
  onNavigate,
  onClose,
}: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-navy-700/80 px-5">
        <Link
          to={brandTo}
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-md focus-visible:outline-brand-500"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-xs">
            <CarFront className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-base font-semibold tracking-tight text-white">FleetFlow</span>
            <span className="text-[11px] font-medium text-slate-400">{workspaceLabel}</span>
          </span>
        </Link>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-navy-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav
        aria-label={`${workspaceLabel} navigation`}
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {sections.map((section) => (
          <div key={section.title} className="space-y-1.5">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              {section.title}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-brand-600 text-white shadow-xs'
                            : 'text-slate-300 hover:bg-navy-800 hover:text-white',
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {footer}
    </div>
  );
}

export function Sidebar({
  sections,
  workspaceLabel,
  brandTo = '/',
  footer,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <SidebarContent
          sections={sections}
          workspaceLabel={workspaceLabel}
          brandTo={brandTo}
          footer={footer}
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-navy-950/55 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col shadow-xl">
            <SidebarContent
              sections={sections}
              workspaceLabel={workspaceLabel}
              brandTo={brandTo}
              footer={footer}
              onNavigate={onCloseMobile}
              onClose={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
