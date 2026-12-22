import { LogOut, UserCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Badge, Button } from '@/components/ui';
import { ROLE_BADGE_VARIANT, ROLE_LABEL, useAuth } from '@/features/auth';

export function HeaderSignOutButton() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  if (!isAuthenticated || !user) {
    return null;
  }

  async function handleSignOut(): Promise<void> {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex items-center gap-2">
      <div className="hidden items-center gap-2 rounded-lg border border-border bg-surface-muted px-2.5 py-1 md:flex">
        <UserCircle2 className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span className="max-w-36 truncate text-xs font-medium text-navy-900">{user.name}</span>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => void handleSignOut()}
        leftIcon={<LogOut className="h-3.5 w-3.5" />}
        title="Signs you out on this browser session"
      >
        Sign out
      </Button>
    </div>
  );
}

export function SidebarAccountFooter({ onAfterSignOut }: { onAfterSignOut?: () => void }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  if (!isAuthenticated || !user) {
    return null;
  }

  async function handleSignOut(): Promise<void> {
    onAfterSignOut?.();
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="space-y-3 border-t border-navy-700/80 px-4 py-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium text-white">{user.name}</p>
          <Badge variant={ROLE_BADGE_VARIANT[user.role]} size="sm" className="shrink-0">
            {ROLE_LABEL[user.role]}
          </Badge>
        </div>
        <p className="truncate text-xs text-slate-400">{user.email}</p>
      </div>

      <button
        type="button"
        onClick={() => void handleSignOut()}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-navy-700 bg-navy-800/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-navy-800 hover:text-white"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </div>
  );
}
