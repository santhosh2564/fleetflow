import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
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
  Modal,
} from '@/components/ui';
import {
  canCustomerCancelRide,
  cancelRideRequest,
  getRideDetailRequest,
  isTerminalRideStatus,
  rideKeys,
  RideStatusBadge,
  RideStatusTimeline,
} from '@/features/rides';
import { isApiError } from '@/lib/apiError';
import { formatCurrency, formatDateTime, formatDistance, formatShortRideId } from '@/lib/format';

export function CustomerRideDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: rideKeys.detail(id ?? ''),
    queryFn: ({ signal }) => getRideDetailRequest(id ?? '', signal),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.ride.status;
      return status && !isTerminalRideStatus(status) ? 5_000 : false;
    },
    refetchIntervalInBackground: false,
  });

  const cancelMutation = useMutation({
    mutationFn: (rideId: string) => cancelRideRequest(rideId),
    onSuccess: () => {
      setCancelModalOpen(false);
      setCancelError(null);
      void queryClient.invalidateQueries({ queryKey: rideKeys.all });
    },
    onError: (error) => {
      const message = isApiError(error)
        ? error.message
        : 'Unable to cancel this ride. Please try again.';
      setCancelError(message);

      // Refresh immediately on 409 conflicts (e.g., driver moved ride to STARTED) or 403/404.
      if (isApiError(error) && (error.status === 409 || error.status === 404)) {
        void queryClient.invalidateQueries({ queryKey: rideKeys.all });
      }
    },
  });

  if (!id) {
    return (
      <EmptyState
        title="Missing ride ID"
        description="Please select a ride from your bookings list."
        action={
          <Link
            to="/customer/bookings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            Back to My Rides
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
    if (isApiError(error) && error.status === 403) {
      return (
        <Card className="mx-auto max-w-lg text-center">
          <CardContent className="space-y-4 py-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-navy-900">Access denied</h2>
            <p className="text-sm text-slate-600">
              You do not have permission to view this ride. Customers can only access their own
              bookings.
            </p>
            <Link
              to="/customer/bookings"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to My Rides</span>
            </Link>
          </CardContent>
        </Card>
      );
    }

    if (isApiError(error) && (error.status === 404 || error.status === 400)) {
      return (
        <EmptyState
          title={error.status === 400 ? 'Invalid ride identifier' : 'Ride not found'}
          description={
            error.status === 400
              ? 'The booking ID in the URL is not a valid FleetFlow ride reference.'
              : 'This ride booking could not be found.'
          }
          action={
            <Link
              to="/customer/bookings"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to My Rides</span>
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

  const isTerminal = isTerminalRideStatus(ride.status);
  const canCancel = canCustomerCancelRide(ride.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/customer/bookings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-white px-3 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>My Rides</span>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-navy-900">
                Ride {formatShortRideId(ride.id)}
              </h2>
              <RideStatusBadge status={ride.status} />
            </div>
            <p className="text-xs text-slate-500">
              {isTerminal
                ? 'Final status reached — live polling stopped.'
                : 'Auto-refreshing every 5 seconds for live updates.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void detailQuery.refetch()}
            isLoading={detailQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          {canCancel && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setCancelError(null);
                setCancelModalOpen(true);
              }}
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
            >
              Cancel Ride
            </Button>
          )}
        </div>
      </div>

      {cancelError && !cancelModalOpen && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{cancelError}</span>
        </div>
      )}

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
              <CardDescription>
                Chronological audit log of every status change for this booking.
              </CardDescription>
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
              <CardDescription>Calculated by the server at booking time.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-navy-900 tabular-nums">
                {formatCurrency(ride.estimatedFare)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Distance snapshot: {formatDistance(ride.estimatedDistance)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assigned Driver</CardTitle>
            </CardHeader>
            <CardContent>
              {ride.driver ? (
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                    <UserCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {ride.driver.name}
                    </p>
                    <p className="text-xs text-slate-500">Assigned FleetFlow driver</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  {ride.status === 'CANCELLED'
                    ? 'No driver was assigned before this ride was cancelled.'
                    : 'Waiting for an available driver to accept this request.'}
                </p>
              )}
            </CardContent>
          </Card>

          {!canCancel && !isTerminal && (
            <Card className="border-amber-200 bg-amber-50/50">
              <CardContent className="p-4 text-xs text-amber-900">
                This ride has already started and can no longer be cancelled.
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={cancelModalOpen}
        onClose={() => {
          if (!cancelMutation.isPending) {
            setCancelModalOpen(false);
          }
        }}
        title="Cancel this ride?"
        description="Cancellations are final and permitted only before the driver starts the trip."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={cancelMutation.isPending}
              onClick={() => setCancelModalOpen(false)}
            >
              Keep ride
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={cancelMutation.isPending}
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(ride.id)}
            >
              {cancelMutation.isPending ? 'Cancelling...' : 'Confirm cancellation'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {cancelError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{cancelError}</span>
            </div>
          )}
          <p className="text-sm text-slate-600">
            Are you sure you want to cancel booking{' '}
            <span className="font-mono font-medium text-navy-900">
              {formatShortRideId(ride.id)}
            </span>{' '}
            ({ride.pickup} → {ride.destination})?
          </p>
        </div>
      </Modal>
    </div>
  );
}
