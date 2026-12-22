import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarPlus, ClipboardList, RefreshCw, UserCheck } from 'lucide-react';
import { Link } from 'react-router';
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
  isActiveRideStatus,
  isTerminalRideStatus,
  listRidesRequest,
  rideKeys,
  RideStatusBadge,
} from '@/features/rides';
import { formatCurrency, formatDateTime, formatShortRideId } from '@/lib/format';

export function CustomerDashboardPage() {
  const ridesQuery = useQuery({
    queryKey: rideKeys.list(),
    queryFn: ({ signal }) => listRidesRequest({}, signal),
    refetchInterval: (query) => {
      const rides = query.state.data?.rides ?? [];
      return rides.some((ride) => !isTerminalRideStatus(ride.status)) ? 5_000 : false;
    },
    refetchIntervalInBackground: false,
  });

  if (ridesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <LoadingState key={idx} variant="skeleton" rows={1} title="Loading summary" />
          ))}
        </div>
        <LoadingState variant="skeleton" rows={3} title="Loading recent rides" />
      </div>
    );
  }

  if (ridesQuery.isError) {
    return (
      <ErrorState
        title="Could not load your rides"
        error={ridesQuery.error}
        onRetry={() => void ridesQuery.refetch()}
      />
    );
  }

  const rides = ridesQuery.data?.rides ?? [];
  const totalBookings = ridesQuery.data?.total ?? 0;
  const activeRide = rides.find(
    (ride) => isActiveRideStatus(ride.status) || ride.status === 'REQUESTED',
  );
  const completedCount = rides.filter((ride) => ride.status === 'COMPLETED').length;
  const recentRides = rides.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="py-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Current Ride</p>
            <p className="mt-2 text-2xl font-semibold text-navy-900">
              {activeRide ? formatShortRideId(activeRide.id) : 'None'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {activeRide ? 'Active or awaiting driver' : 'No pending ride right now'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Total Bookings</p>
            <p className="mt-2 text-2xl font-semibold text-navy-900 tabular-nums">
              {totalBookings}
            </p>
            <p className="mt-1 text-xs text-slate-500">All rides placed by your account</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Completed Trips</p>
            <p className="mt-2 text-2xl font-semibold text-navy-900 tabular-nums">
              {completedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Finished rides on record</p>
          </CardContent>
        </Card>
      </div>

      {activeRide && (
        <Card className="border-brand-200 bg-brand-50/40">
          <CardHeader className="border-brand-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <CardTitle>Current Ride Status</CardTitle>
                <CardDescription>
                  Booking {formatShortRideId(activeRide.id)} · auto-refreshes every 5s
                </CardDescription>
              </div>
              <RideStatusBadge status={activeRide.status} />
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2 text-sm">
              <p className="font-medium text-navy-900">
                {activeRide.pickup}{' '}
                <span className="text-slate-400" aria-hidden="true">
                  →
                </span>{' '}
                {activeRide.destination}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="tabular-nums">{formatDateTime(activeRide.requestedAt)}</span>
                <span className="font-medium text-navy-900 tabular-nums">
                  {formatCurrency(activeRide.estimatedFare)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {activeRide.driver ? activeRide.driver.name : 'Awaiting driver assignment'}
                </span>
              </div>
            </div>

            <Link
              to={`/customer/bookings/${activeRide.id}`}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
            >
              <span>Track Ride</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      )}

      {rides.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title="No rides yet"
          description="Request your first ride to get started. Your server-calculated fare and live status timeline will appear here."
          action={
            <Link
              to="/customer/book"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Create Ride</span>
            </Link>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Recent Rides</CardTitle>
                <CardDescription>Your latest {recentRides.length} bookings</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void ridesQuery.refetch()}
                  isLoading={ridesQuery.isFetching}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Refresh
                </Button>
                <Link
                  to="/customer/bookings"
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  View all
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {recentRides.map((ride) => (
              <Link
                key={ride.id}
                to={`/customer/bookings/${ride.id}`}
                className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">
                      {formatShortRideId(ride.id)}
                    </span>
                    <RideStatusBadge status={ride.status} size="sm" />
                  </div>
                  <p className="truncate text-sm font-medium text-navy-900">
                    {ride.pickup} → {ride.destination}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatDateTime(ride.requestedAt)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                  <span className="text-sm font-semibold text-navy-900 tabular-nums">
                    {formatCurrency(ride.estimatedFare)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-600">
                    <span>Details</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
