import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router';
import { Card, CardContent } from '@/components/ui';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <Card className="w-full max-w-md text-center">
        <CardContent className="py-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 text-xs font-semibold tracking-wider text-brand-600 uppercase">404</p>
          <h1 className="mt-1 text-xl font-semibold text-navy-900">Page not found</h1>
          <p className="mt-2 text-sm text-slate-500">
            The route you requested does not exist in this FleetFlow workspace.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Overview</span>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
