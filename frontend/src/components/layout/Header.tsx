import { Menu } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge, type BadgeVariant } from '@/components/ui';

export interface HeaderProps {
  title: string;
  subtitle?: string;
  roleBadge?: {
    label: string;
    variant: BadgeVariant;
  };
  onOpenMobileMenu: () => void;
  actions?: ReactNode;
}

export function Header({ title, subtitle, roleBadge, onOpenMobileMenu, actions }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-slate-600 transition-colors hover:bg-slate-50 hover:text-navy-900 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-base font-semibold tracking-tight text-navy-900 sm:text-lg">
              {title}
            </h1>
            {roleBadge && (
              <Badge variant={roleBadge.variant} size="sm" dot className="hidden sm:inline-flex">
                {roleBadge.label}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}
