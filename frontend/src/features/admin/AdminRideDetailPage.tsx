import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, MapPin, Navigation, RefreshCw, User, UserCheck } from 'lucide-react';
import { Link, useParams } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui';
import {
  getRideDetailRequest,
  isTerminalRideStatus,
  rideKeys,
  RideStatusBadge,
  RideStatusTimeline,
} from '@/features/rides';
import { isApiError } from '@/lib/apiError';
import { formatCurrency, formatDateTime, formatDistance, formatShortRideId } from '@/lib/format';

export function AdminRideDetailPage() {
  const { id } = useParams<{ id: string }>();

  const detailQuery = useQuery({
    queryKey: rideKeys.detail(id ?? ''),
    queryFn: ({ signal }) => getRideDetailRequest(id ?? '', signal),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.ride.status;
      return status && !isTerminalRideStatus(status) ? 15_000 : false;
    },
    refetchIntervalInBackground: false,
  });

  if (!id) {
    return (
      <EmptyState
        title="Missing ride ID"
        description="Please choose a ride from the All Rides table."
        action={
          <Link
            to="/admin/bookings"
            className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            Back to All Rides
          </Link>
        }
      />
    );
  }

  if (detailQuery.isLoading) {
    return <LoadingState variant="skeleton" rows={5} title="Loading ride details" />;
  }

  if (detailQuery.isError) {
    const error = detailQuery.error;
    if (isApiError(error) && (error.status === 404 || error.status === 400)) {
      return (
        <EmptyState
          title={error.status === 400 ? 'Invalid ride identifier' : 'Ride not found'}
          description="The requested booking could not be located."
          action={
            <Link
              to="/admin/bookings"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to All Rides</span>
            </Link>
          }
        />
      );
    }

    return (
      <ErrorState
        title="Could not load ride details"
        error={error}
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const ride = detailQuery.data?.ride;
  const statusHistory = detailQuery.data?.statusHistory ?? [];
  if (!ride) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/admin/bookings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-white px-3 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All Rides</span>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-navy-900">
                Ride {formatShortRideId(ride.id)}
              </h2>
              <RideStatusBadge status={ride.status} />
            </div>
            <p className="text-xs text-slate-500">
              {isTerminalRideStatus(ride.status)
                ? 'Final status reached.'
                : 'Auto-refreshing every 15 seconds.'}
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void detailQuery.refetch()}
          isLoading={detailQuery.isFetching}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Trip Details</CardTitle>
              <CardDescription className="font-mono text-xs break-all">
                ID: {ride.id}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Pickup</p>
                    <p className="mt-0.5 text-sm font-medium text-navy-900">{ride.pickup}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Navigation className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Destination</p>
                    <p className="mt-0.5 text-sm font-medium text-navy-900">{ride.destination}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">
                      Requested Pickup
                    </p>
                    <p className="mt-0.5 text-sm text-slate-700 tabular-nums">
                      {formatDateTime(ride.requestedAt)}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase">
                    Estimated Distance
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-navy-900 tabular-nums">
                    {formatDistance(ride.estimatedDistance)}
                  </p>
                </div>
              </div>

              {ride.notes && (
                <div className="rounded-lg border border-border bg-surface-muted p-3.5 text-sm">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Notes</p>
                  <p className="mt-1 text-slate-700">{ride.notes}</p>
                </div>
              )}

              <div className="grid gap-3 border-t border-border pt-4 text-xs text-slate-500 sm:grid-cols-2">
                <p className="tabular-nums">Created: {formatDateTime(ride.createdAt)}</p>
                <p className="tabular-nums sm:text-right">
                  Updated: {formatDateTime(ride.updatedAt)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status History</CardTitle>
              <CardDescription>Complete chronological audit log for this booking.</CardDescription>
            </CardHeader>
            <CardContent>
              <RideStatusTimeline items={statusHistory} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Estimated Fare</CardTitle>
              <CardDescription>
                {ride.status === 'COMPLETED'
                  ? 'Included in completed-ride revenue.'
                  : 'Not counted in completed-ride revenue.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-navy-900 tabular-nums">
                {formatCurrency(ride.estimatedFare)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Server snapshot ({formatDistance(ride.estimatedDistance)})
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy-900">
                    {ride.customer.name}
                  </p>
                  {ride.customer.email && (
                    <p className="truncate text-xs text-slate-500">{ride.customer.email}</p>
                  )}
                  <p className="mt-1 font-mono text-[11px] break-all text-slate-400">
                    {ride.customer.id}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assigned Driver</CardTitle>
            </CardHeader>
            <CardContent>
              {ride.driver ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                    <UserCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {ride.driver.name}
                    </p>
                    {ride.driver.email && (
                      <p className="truncate text-xs text-slate-500">{ride.driver.email}</p>
                    )}
                    <p className="mt-1 font-mono text-[11px] break-all text-slate-400">
                      {ride.driver.id}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">No driver assigned to this ride.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
