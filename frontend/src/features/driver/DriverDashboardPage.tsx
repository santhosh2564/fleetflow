import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ListChecks,
  Navigation,
  RefreshCw,
  User,
} from 'lucide-react';
import { useState } from 'react';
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
  getNextDriverStatus,
  isActiveRideStatus,
  isTerminalRideStatus,
  listRidesRequest,
  NEXT_DRIVER_ACTION_LABEL,
  RIDE_STATUS_LABEL,
  rideKeys,
  RideStatusBadge,
  updateRideStatusRequest,
} from '@/features/rides';
import { isApiError } from '@/lib/apiError';
import { formatCurrency, formatDateTime, formatShortRideId } from '@/lib/format';
import type { DriverTransitionStatus } from '@/types/domain';

export function DriverDashboardPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'conflict' | 'error';
    message: string;
  } | null>(null);

  const availableQuery = useQuery({
    queryKey: rideKeys.list({ scope: 'available' }),
    queryFn: ({ signal }) => listRidesRequest({ scope: 'available' }, signal),
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
  });

  const assignedQuery = useQuery({
    queryKey: rideKeys.list({ scope: 'assigned' }),
    queryFn: ({ signal }) => listRidesRequest({ scope: 'assigned' }, signal),
    refetchInterval: (query) => {
      const rides = query.state.data?.rides ?? [];
      return rides.some((ride) => !isTerminalRideStatus(ride.status)) ? 5_000 : false;
    },
    refetchIntervalInBackground: false,
  });

  const statusMutation = useMutation({
    mutationFn: ({ rideId, status }: { rideId: string; status: DriverTransitionStatus }) =>
      updateRideStatusRequest(rideId, status),
    onSuccess: (updatedRide) => {
      setFeedback({
        tone: 'success',
        message: `Ride ${formatShortRideId(updatedRide.id)} updated to ${RIDE_STATUS_LABEL[updatedRide.status]}.`,
      });
      void queryClient.invalidateQueries({ queryKey: rideKeys.all });
    },
    onError: (error) => {
      if (isApiError(error) && error.status === 409) {
        setFeedback({ tone: 'conflict', message: error.message });
        void queryClient.invalidateQueries({ queryKey: rideKeys.all });
        return;
      }
      setFeedback({
        tone: 'error',
        message: isApiError(error)
          ? error.message
          : 'Unable to update ride status. Please try again.',
      });
    },
  });

  if (availableQuery.isLoading || assignedQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <LoadingState key={idx} variant="skeleton" rows={1} title="Loading summary" />
          ))}
        </div>
        <LoadingState variant="skeleton" rows={3} title="Loading driver queue" />
      </div>
    );
  }

  if (availableQuery.isError || assignedQuery.isError) {
    return (
      <ErrorState
        title="Could not load driver workspace"
        error={availableQuery.error ?? assignedQuery.error}
        onRetry={() => {
          void availableQuery.refetch();
          void assignedQuery.refetch();
        }}
      />
    );
  }

  const availableRides = availableQuery.data?.rides ?? [];
  const assignedRides = assignedQuery.data?.rides ?? [];
  const activeRide = assignedRides.find((ride) => isActiveRideStatus(ride.status));
  const completedCount = assignedRides.filter((ride) => ride.status === 'COMPLETED').length;
  const nextStatus = activeRide ? getNextDriverStatus(activeRide.status) : null;
  const previewAvailable = availableRides.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="py-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Available Requests</p>
            <p className="mt-2 text-2xl font-semibold text-navy-900 tabular-nums">
              {availableRides.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Open REQUESTED rides</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Active Trip</p>
            <p className="mt-2 text-2xl font-semibold text-navy-900">
              {activeRide ? formatShortRideId(activeRide.id) : 'None'}
            </p>
            <p className="mt-1 text-xs text-slate-500">Max 1 active ride per driver</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">Completed Rides</p>
            <p className="mt-2 text-2xl font-semibold text-navy-900 tabular-nums">
              {completedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Completed driver assignments</p>
          </CardContent>
        </Card>
      </div>

      {feedback && (
        <div
          role={feedback.tone === 'success' ? 'status' : 'alert'}
          className={
            feedback.tone === 'success'
              ? 'flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900'
              : feedback.tone === 'conflict'
                ? 'flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900'
                : 'flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800'
          }
        >
          {feedback.tone === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <AlertCircle
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                feedback.tone === 'conflict' ? 'text-amber-600' : 'text-rose-600'
              }`}
              aria-hidden="true"
            />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {activeRide ? (
        <Card className="border-indigo-200 bg-indigo-50/40">
          <CardHeader className="border-indigo-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <CardTitle>Active Assignment</CardTitle>
                <CardDescription>
                  Booking {formatShortRideId(activeRide.id)} · auto-refreshes every 5s
                </CardDescription>
              </div>
              <RideStatusBadge status={activeRide.status} />
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 text-sm">
              <p className="font-medium text-navy-900">
                {activeRide.pickup}{' '}
                <span className="text-slate-400" aria-hidden="true">
                  →
                </span>{' '}
                {activeRide.destination}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {activeRide.customer.name}
                </span>
                <span className="tabular-nums">{formatDateTime(activeRide.requestedAt)}</span>
                <span className="font-semibold text-navy-900 tabular-nums">
                  {formatCurrency(activeRide.estimatedFare)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {nextStatus && (
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={statusMutation.isPending}
                  disabled={statusMutation.isPending}
                  onClick={() => {
                    if (statusMutation.isPending) {
                      return;
                    }
                    statusMutation.mutate({ rideId: activeRide.id, status: nextStatus });
                  }}
                >
                  {NEXT_DRIVER_ACTION_LABEL[nextStatus]}
                </Button>
              )}
              <Link
                to={`/driver/rides/${activeRide.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-white px-3 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
              >
                <span>Details</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={<Navigation className="h-6 w-6" aria-hidden="true" />}
          title="No active trip right now"
          description="Browse available REQUESTED rides to accept your next assignment."
          action={
            <Link
              to="/driver/available"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-navy-800"
            >
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              <span>View Available Rides</span>
            </Link>
          }
        />
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Available Queue Preview</CardTitle>
              <CardDescription>
                {availableRides.length === 0
                  ? 'No unassigned ride requests right now.'
                  : `Showing ${previewAvailable.length} of ${availableRides.length} open requests`}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void availableQuery.refetch();
                  void assignedQuery.refetch();
                }}
                isLoading={availableQuery.isFetching || assignedQuery.isFetching}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Refresh
              </Button>
              <Link
                to="/driver/available"
                className="text-sm font-medium text-brand-600 hover:text-brand-700"
              >
                Open queue
              </Link>
            </div>
          </div>
        </CardHeader>
        {previewAvailable.length > 0 && (
          <CardContent className="divide-y divide-border p-0">
            {previewAvailable.map((ride) => (
              <Link
                key={ride.id}
                to={`/driver/rides/${ride.id}`}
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
                  <p className="text-xs text-slate-500">
                    Customer: {ride.customer.name} ·{' '}
                    <span className="tabular-nums">{formatDateTime(ride.requestedAt)}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                  <span className="text-sm font-semibold text-navy-900 tabular-nums">
                    {formatCurrency(ride.estimatedFare)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-600">
                    <span>Review</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
