import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ListChecks,
  Navigation,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingState,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui';
import {
  DRIVER_ASSIGNED_FILTER_STATUSES,
  getNextDriverStatus,
  isTerminalRideStatus,
  listRidesRequest,
  NEXT_DRIVER_ACTION_LABEL,
  RIDE_STATUS_LABEL,
  rideKeys,
  RideStatusBadge,
  updateRideStatusRequest,
} from '@/features/rides';
import { isApiError } from '@/lib/apiError';
import { cn } from '@/lib/cn';
import { formatCurrency, formatDateTime, formatShortRideId } from '@/lib/format';
import type { DriverTransitionStatus, RideStatus } from '@/types/domain';

type StatusFilter = RideStatus | 'ALL';

export function DriverAssignedPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [pendingRideId, setPendingRideId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'conflict' | 'error';
    message: string;
  } | null>(null);

  const filters =
    statusFilter === 'ALL'
      ? { scope: 'assigned' as const }
      : { scope: 'assigned' as const, status: statusFilter };

  const assignedQuery = useQuery({
    queryKey: rideKeys.list(filters),
    queryFn: ({ signal }) => listRidesRequest(filters, signal),
    refetchInterval: (query) => {
      const rides = query.state.data?.rides ?? [];
      return rides.some((ride) => !isTerminalRideStatus(ride.status)) ? 5_000 : false;
    },
    refetchIntervalInBackground: false,
  });

  const statusMutation = useMutation({
    mutationFn: ({ rideId, status }: { rideId: string; status: DriverTransitionStatus }) =>
      updateRideStatusRequest(rideId, status),
    onMutate: ({ rideId }) => {
      setPendingRideId(rideId);
      setFeedback(null);
    },
    onSuccess: (updatedRide) => {
      setFeedback({
        tone: 'success',
        message: `Ride ${formatShortRideId(updatedRide.id)} updated to ${RIDE_STATUS_LABEL[updatedRide.status]}.`,
      });
      void queryClient.invalidateQueries({ queryKey: rideKeys.all });
    },
    onError: (error) => {
      if (isApiError(error) && (error.status === 409 || error.status === 404)) {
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
    onSettled: () => {
      setPendingRideId(null);
    },
  });

  const rides = assignedQuery.data?.rides ?? [];

  function triggerTransition(rideId: string, nextStatus: DriverTransitionStatus): void {
    if (statusMutation.isPending) {
      return;
    }
    statusMutation.mutate({ rideId, status: nextStatus });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">Assigned Rides</h2>
          <p className="text-sm text-slate-500">
            Active and completed rides assigned to your account. Only valid next lifecycle actions
            are enabled.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void assignedQuery.refetch()}
          isLoading={assignedQuery.isFetching}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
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

      <div
        role="group"
        aria-label="Filter assigned rides by status"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          aria-pressed={statusFilter === 'ALL'}
          onClick={() => setStatusFilter('ALL')}
          className={cn(
            'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
            statusFilter === 'ALL'
              ? 'border-navy-900 bg-navy-900 text-white'
              : 'border-border-strong bg-white text-slate-600 hover:bg-slate-50',
          )}
        >
          All
        </button>
        {DRIVER_ASSIGNED_FILTER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={statusFilter === status}
            onClick={() => setStatusFilter(status)}
            className={cn(
              'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              statusFilter === status
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-border-strong bg-white text-slate-600 hover:bg-slate-50',
            )}
          >
            {RIDE_STATUS_LABEL[status]}
          </button>
        ))}
      </div>

      {assignedQuery.isLoading ? (
        <LoadingState variant="skeleton" rows={4} title="Loading assigned rides" />
      ) : assignedQuery.isError ? (
        <ErrorState
          title="Could not load assigned rides"
          error={assignedQuery.error}
          onRetry={() => void assignedQuery.refetch()}
        />
      ) : rides.length === 0 ? (
        <EmptyState
          icon={<Navigation className="h-6 w-6" aria-hidden="true" />}
          title={
            statusFilter === 'ALL'
              ? 'No assigned rides yet'
              : `No ${RIDE_STATUS_LABEL[statusFilter].toLowerCase()} assignments`
          }
          description={
            statusFilter === 'ALL'
              ? 'Accept a request from Available Rides to start your trip.'
              : 'Try selecting a different status filter.'
          }
          action={
            statusFilter === 'ALL' ? (
              <Link
                to="/driver/available"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-navy-800"
              >
                <ListChecks className="h-4 w-4" aria-hidden="true" />
                <span>Browse Available Rides</span>
              </Link>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setStatusFilter('ALL')}>
                Show all assigned rides
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="hidden lg:block">
            <TableContainer>
              <Table className="min-w-0">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Booking</TableHeaderCell>
                    <TableHeaderCell>Route</TableHeaderCell>
                    <TableHeaderCell>Customer</TableHeaderCell>
                    <TableHeaderCell numeric>Est. Fare</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell className="text-right">Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rides.map((ride) => {
                    const nextStatus = getNextDriverStatus(ride.status);
                    const isUpdating = statusMutation.isPending && pendingRideId === ride.id;
                    return (
                      <TableRow key={ride.id}>
                        <TableCell className="whitespace-nowrap">
                          <Link
                            to={`/driver/rides/${ride.id}`}
                            className="font-mono text-xs font-medium text-brand-600 hover:text-brand-700"
                            title={ride.id}
                          >
                            {formatShortRideId(ride.id)}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-56">
                          <p className="truncate font-medium text-navy-900" title={ride.pickup}>
                            {ride.pickup}
                          </p>
                          <p className="truncate text-xs text-slate-500" title={ride.destination}>
                            → {ride.destination}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <p className="text-sm text-slate-700">{ride.customer.name}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {formatDateTime(ride.requestedAt)}
                          </p>
                        </TableCell>
                        <TableCell numeric className="font-medium whitespace-nowrap text-navy-900">
                          {formatCurrency(ride.estimatedFare)}
                        </TableCell>
                        <TableCell>
                          <RideStatusBadge status={ride.status} size="sm" />
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {nextStatus && (
                              <Button
                                size="sm"
                                variant="secondary"
                                isLoading={isUpdating}
                                disabled={statusMutation.isPending}
                                onClick={() => triggerTransition(ride.id, nextStatus)}
                              >
                                {NEXT_DRIVER_ACTION_LABEL[nextStatus]}
                              </Button>
                            )}
                            <Link
                              to={`/driver/rides/${ride.id}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                            >
                              <span>Details</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          <div className="space-y-3 lg:hidden">
            {rides.map((ride) => {
              const nextStatus = getNextDriverStatus(ride.status);
              const isUpdating = statusMutation.isPending && pendingRideId === ride.id;
              return (
                <Card key={ride.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-slate-500" title={ride.id}>
                        {formatShortRideId(ride.id)}
                      </span>
                      <RideStatusBadge status={ride.status} size="sm" />
                    </div>
                    <div className="space-y-1 text-sm">
                      <p className="font-medium text-navy-900">{ride.pickup}</p>
                      <p className="text-slate-600">→ {ride.destination}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>{ride.customer.name}</span>
                      <span className="tabular-nums">{formatDateTime(ride.requestedAt)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                      <span className="text-sm font-semibold text-navy-900 tabular-nums">
                        {formatCurrency(ride.estimatedFare)}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/driver/rides/${ride.id}`}
                          className="inline-flex h-8 items-center rounded-md border border-border-strong bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Details
                        </Link>
                        {nextStatus && (
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={isUpdating}
                            disabled={statusMutation.isPending}
                            onClick={() => triggerTransition(ride.id, nextStatus)}
                          >
                            {NEXT_DRIVER_ACTION_LABEL[nextStatus]}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
