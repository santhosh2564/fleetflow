import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldAlert,
  User,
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
import { useAuth } from '@/features/auth';
import {
  acceptRideRequest,
  getNextDriverStatus,
  getRideDetailRequest,
  isTerminalRideStatus,
  NEXT_DRIVER_ACTION_LABEL,
  RIDE_STATUS_LABEL,
  rideKeys,
  RideStatusBadge,
  RideStatusTimeline,
  updateRideStatusRequest,
} from '@/features/rides';
import { isApiError } from '@/lib/apiError';
import { formatCurrency, formatDateTime, formatDistance, formatShortRideId } from '@/lib/format';
import type { DriverTransitionStatus } from '@/types/domain';

export function DriverRideDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [acceptModalOpen, setAcceptModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'conflict' | 'error';
    message: string;
  } | null>(null);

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

  const acceptMutation = useMutation({
    mutationFn: (rideId: string) => acceptRideRequest(rideId),
    onSuccess: (accepted) => {
      setAcceptModalOpen(false);
      setFeedback({
        tone: 'success',
        message: `Ride ${formatShortRideId(accepted.id)} accepted and assigned to you.`,
      });
      void queryClient.invalidateQueries({ queryKey: rideKeys.all });
    },
    onError: (error) => {
      setAcceptModalOpen(false);
      const message = isApiError(error)
        ? error.message
        : 'Unable to accept this ride. Please try again.';
      setFeedback({
        tone: isApiError(error) && error.status === 409 ? 'conflict' : 'error',
        message,
      });
      if (isApiError(error) && (error.status === 409 || error.status === 404)) {
        void queryClient.invalidateQueries({ queryKey: rideKeys.all });
      }
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ rideId, status }: { rideId: string; status: DriverTransitionStatus }) =>
      updateRideStatusRequest(rideId, status),
    onSuccess: (updated) => {
      setFeedback({
        tone: 'success',
        message: `Status updated to ${RIDE_STATUS_LABEL[updated.status]}.`,
      });
      void queryClient.invalidateQueries({ queryKey: rideKeys.all });
    },
    onError: (error) => {
      const message = isApiError(error)
        ? error.message
        : 'Unable to update ride status. Please try again.';
      setFeedback({
        tone: isApiError(error) && error.status === 409 ? 'conflict' : 'error',
        message,
      });
      if (isApiError(error) && (error.status === 409 || error.status === 404)) {
        void queryClient.invalidateQueries({ queryKey: rideKeys.all });
      }
    },
  });

  if (!id) {
    return (
      <EmptyState
        title="Missing ride ID"
        description="Please select a ride from Available Rides or Assigned Rides."
        action={
          <Link
            to="/driver/available"
            className="inline-flex h-9 items-center rounded-lg bg-navy-900 px-3.5 text-sm font-medium text-white hover:bg-navy-800"
          >
            Back to Queue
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
              Drivers can only inspect unassigned available rides or rides assigned to their own
              account.
            </p>
            <Link
              to="/driver/available"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Available Rides</span>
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
              to="/driver/available"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Available Rides</span>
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
  const canAccept = ride.status === 'REQUESTED' && ride.driverId === null;
  const isAssignedToMe = Boolean(user && ride.driverId === user.id);
  const nextStatus = isAssignedToMe ? getNextDriverStatus(ride.status) : null;
  const backPath = isAssignedToMe ? '/driver/assigned' : '/driver/available';
  const backLabel = isAssignedToMe ? 'Assigned Rides' : 'Available Rides';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={backPath}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-white px-3 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{backLabel}</span>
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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void detailQuery.refetch()}
            isLoading={detailQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          {canAccept && (
            <Button
              variant="secondary"
              size="sm"
              disabled={acceptMutation.isPending}
              onClick={() => {
                setFeedback(null);
                setAcceptModalOpen(true);
              }}
            >
              Accept Ride
            </Button>
          )}
          {nextStatus && (
            <Button
              variant="secondary"
              size="sm"
              isLoading={statusMutation.isPending}
              disabled={statusMutation.isPending}
              onClick={() => {
                if (statusMutation.isPending) {
                  return;
                }
                setFeedback(null);
                statusMutation.mutate({ rideId: ride.id, status: nextStatus });
              }}
            >
              {NEXT_DRIVER_ACTION_LABEL[nextStatus]}
            </Button>
          )}
        </div>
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
                  <p className="text-xs font-semibold text-slate-500 uppercase">Customer Notes</p>
                  <p className="mt-1 text-slate-700">{ride.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status History</CardTitle>
              <CardDescription>Chronological audit log of every status transition.</CardDescription>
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
              <CardDescription>Server-calculated snapshot.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-navy-900 tabular-nums">
                {formatCurrency(ride.estimatedFare)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Distance: {formatDistance(ride.estimatedDistance)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy-900">
                    {ride.customer.name}
                  </p>
                  <p className="text-xs text-slate-500">Booking customer</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border bg-surface-muted/70">
            <CardContent className="p-4 text-xs text-slate-600">
              Ride cancellations are permitted only for the booking customer before the trip starts.
              Driver lifecycle transitions advance strictly step by step.
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal
        open={acceptModalOpen}
        onClose={() => {
          if (!acceptMutation.isPending) {
            setAcceptModalOpen(false);
          }
        }}
        title="Accept this ride?"
        description="Acceptance is atomic — if another driver accepts first, you will see a conflict message."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={acceptMutation.isPending}
              onClick={() => setAcceptModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="sm"
              isLoading={acceptMutation.isPending}
              disabled={acceptMutation.isPending}
              onClick={() => {
                if (acceptMutation.isPending) {
                  return;
                }
                acceptMutation.mutate(ride.id);
              }}
            >
              {acceptMutation.isPending ? 'Accepting...' : 'Confirm acceptance'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Confirm accepting booking{' '}
          <span className="font-mono font-medium text-navy-900">{formatShortRideId(ride.id)}</span>{' '}
          for <span className="font-medium text-navy-900">{ride.customer.name}</span> ({ride.pickup}{' '}
          → {ride.destination})?
        </p>
      </Modal>
    </div>
  );
}
