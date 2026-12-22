import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowLeft,
  CarFront,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { Button, Card, CardContent, Input, PageLoader } from '@/components/ui';
import { isApiError } from '@/lib/apiError';
import { type LoginFormValues, loginFormSchema } from './loginSchema';
import { getSafeReturnPath, ROLE_HOME_ROUTE } from './roleRoutes';
import { useAuth } from './useAuth';

interface LoginLocationState {
  from?: string;
}

export function LoginPage() {
  const { user, isAuthenticated, isInitializing, authNotice, login, clearAuthNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const locationState = location.state as LoginLocationState | null;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  if (isInitializing) {
    return <PageLoader label="Checking session..." />;
  }

  if (isAuthenticated && user) {
    return <Navigate to={ROLE_HOME_ROUTE[user.role]} replace />;
  }

  async function onSubmit(values: LoginFormValues): Promise<void> {
    if (isSubmitting) {
      return;
    }

    setSubmitError(null);
    clearAuthNotice();

    try {
      const authenticatedUser = await login({
        email: values.email,
        password: values.password,
      });

      const targetPath = getSafeReturnPath(locationState?.from, authenticatedUser.role);
      navigate(targetPath, { replace: true });
    } catch (error) {
      if (isApiError(error)) {
        if (error.status === 400 && error.details.length > 0) {
          for (const detail of error.details) {
            if (detail.path === 'body.email') {
              setError('email', { type: 'server', message: detail.message });
            } else if (detail.path === 'body.password') {
              setError('password', { type: 'server', message: detail.message });
            }
          }
        }
        setSubmitError(error.message);
      } else {
        setSubmitError('Unable to sign in right now. Please try again.');
      }
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-border bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-brand-500"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white shadow-xs">
              <CarFront className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight text-navy-900">FleetFlow</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to overview</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full items-stretch gap-8 lg:grid-cols-12">
          <section className="hidden flex-col justify-between rounded-2xl bg-navy-900 p-8 text-white shadow-card lg:col-span-5 lg:flex">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/40 bg-brand-600/20 px-3 py-1 text-xs font-medium text-brand-100">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Role-based Access
              </span>
              <h1 className="text-2xl font-semibold tracking-tight">
                Sign in to your FleetFlow workspace
              </h1>
              <p className="text-sm leading-relaxed text-slate-300">
                Access your assigned customer, driver, or operations administrator portal. Account
                permissions are verified by the backend on every request.
              </p>
            </div>

            <div className="space-y-3 border-t border-navy-700/80 pt-6 text-xs text-slate-300">
              <p className="font-semibold tracking-wider text-slate-400 uppercase">
                Supported Workspaces
              </p>
              <ul className="space-y-2">
                <li className="flex items-center justify-between rounded-lg bg-navy-800/70 px-3 py-2">
                  <span className="font-medium text-white">Customer Portal</span>
                  <span className="text-slate-400">CUSTOMER</span>
                </li>
                <li className="flex items-center justify-between rounded-lg bg-navy-800/70 px-3 py-2">
                  <span className="font-medium text-white">Driver Console</span>
                  <span className="text-slate-400">DRIVER</span>
                </li>
                <li className="flex items-center justify-between rounded-lg bg-navy-800/70 px-3 py-2">
                  <span className="font-medium text-white">Admin Control</span>
                  <span className="text-slate-400">ADMIN</span>
                </li>
              </ul>
            </div>
          </section>

          <section className="flex items-center justify-center lg:col-span-7">
            <Card className="w-full max-w-md border-border shadow-card">
              <CardContent className="space-y-6 p-6 sm:p-8">
                <div className="space-y-1.5">
                  <h2 className="text-xl font-semibold tracking-tight text-navy-900">Sign in</h2>
                  <p className="text-sm text-slate-500">
                    Enter your registered email address and password to continue.
                  </p>
                </div>

                {authNotice && !submitError && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>{authNotice}</span>
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                      aria-hidden="true"
                    />
                    <span>{submitError}</span>
                  </div>
                )}

                <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <Input
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    placeholder="you@fleetflow.demo"
                    required
                    disabled={isSubmitting}
                    leftIcon={<Mail className="h-4 w-4" />}
                    error={errors.email?.message}
                    {...register('email')}
                  />

                  <Input
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    disabled={isSubmitting}
                    leftIcon={<Lock className="h-4 w-4" />}
                    error={errors.password?.message}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        disabled={isSubmitting}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    }
                    {...register('password')}
                  />

                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    isLoading={isSubmitting}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Signing in...' : 'Sign in'}
                  </Button>
                </form>

                <div className="rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-xs text-slate-500">
                  Demo accounts are provisioned via the backend seed script. Sessions are stored in
                  this browser tab and cleared when you sign out or close the tab.
                </div>
              </CardContent>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
