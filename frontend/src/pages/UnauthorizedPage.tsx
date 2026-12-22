import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { ROLE_BADGE_VARIANT, ROLE_HOME_ROUTE, ROLE_LABEL, useAuth } from '@/features/auth';

export function UnauthorizedPage() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut(): Promise<void> {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-md text-center shadow-card">
        <CardContent className="space-y-4 py-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wider text-rose-600 uppercase">403</p>
            <h1 className="text-xl font-semibold text-navy-900">Access denied</h1>
            <p className="text-sm text-slate-600">
              {isAuthenticated && user ? (
                <>
                  Your account does not have permission to view this workspace. You are currently
                  signed in as{' '}
                  <span className="font-medium text-navy-900">{ROLE_LABEL[user.role]}</span>.
                </>
              ) : (
                'You do not have permission to access this page. Please sign in with an authorized account.'
              )}
            </p>
          </div>

          {isAuthenticated && user && (
            <div className="flex justify-center">
              <Badge variant={ROLE_BADGE_VARIANT[user.role]} size="sm" dot>
                {user.email} · {user.role}
              </Badge>
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
            {isAuthenticated && user ? (
              <>
                <Link
                  to={ROLE_HOME_ROUTE[user.role]}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Go to my dashboard</span>
                </Link>
                <Button
                  variant="outline"
                  onClick={() => void handleSignOut()}
                  leftIcon={<LogOut className="h-4 w-4" />}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
              >
                <span>Go to sign in</span>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
