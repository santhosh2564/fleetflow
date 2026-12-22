import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, CheckCircle2, ListChecks, RefreshCw, User } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui';
import {
  acceptRideRequest,
  isActiveRideStatus,
  listRidesRequest,
  rideKeys,
  RideStatusBadge,
} from '@/features/rides';
import { isApiError } from '@/lib/apiError';
import { formatCurrency, formatDateTime, formatShortRideId } from '@/lib/format';
import type { RideDto } from '@/types/domain';

export function DriverAvailablePage() {
  const queryClient = useQueryClient();
  const [selectedRide, setSelectedRide] = useState<RideDto | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: 'success' | 'conflict' | 'error';
    message: string;
    acceptedRideId?: string;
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
      return rides.some((ride) => isActiveRideStatus(ride.status)) ? 5_000 : false;
    },
    refetchIntervalInBackground: false,
  });

  const acceptMutation = useMutation({
    mutationFn: (rideId: string) => acceptRideRequest(rideId),
    onSuccess: (acceptedRide) => {
      setSelectedRide(null);
      setModalError(null);
      setBanner({
        tone: 'success',
        message: `Ride ${formatShortRideId(acceptedRide.id)} accepted. Head to pickup when ready.`,
        acceptedRideId: acceptedRide.id,
      });
      void queryClient.invalidateQueries({ queryKey: rideKeys.all });
    },
    onError: (error) => {
      const message = isApiError(error)
        ? error.message
        : 'Unable to accept this ride. Please try again.';

      if (isApiError(error) && (error.status === 409 || error.status === 404)) {
        // Close confirmation dialog and refresh queue immediately on lost race / active-ride conflict.
        setSelectedRide(null);
        setModalError(null);
        setBanner({ tone: 'conflict', message });
        void queryClient.invalidateQueries({ queryKey: rideKeys.all });
        return;
      }

      setModalError(message);
    },
  });

  const availableRides = availableQuery.data?.rides ?? [];
  const activeRide = (assignedQuery.data?.rides ?? []).find((ride) =>
    isActiveRideStatus(ride.status),
  );

  function openAcceptModal(ride: RideDto): void {
    setModalError(null);
    setBanner(null);
    setSelectedRide(ride);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">Available Rides</h2>
          <p className="text-sm text-slate-500">
            Unassigned REQUESTED rides. Auto-refreshes every 5 seconds.
          </p>
        </div>

        <Button
          variant="outline"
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
      </div>

      {activeRide && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              You already have an active ride (
              <span className="font-mono font-medium">{formatShortRideId(activeRide.id)}</span>).
              Complete or wait for cancellation before accepting another request.
            </span>
          </div>
          <Link
            to={`/driver/rides/${activeRide.id}`}
            className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-md border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 hover:bg-amber-50"
          >
            <span>Open Active Ride</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {banner && (
        <div
          role={banner.tone === 'success' ? 'status' : 'alert'}
          className={
            banner.tone === 'success'
              ? 'flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between'
              : banner.tone === 'conflict'
                ? 'flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900'
                : 'flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800'
          }
        >
          <div className="flex items-start gap-2.5">
            {banner.tone === 'success' ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  banner.tone === 'conflict' ? 'text-amber-600' : 'text-rose-600'
                }`}
                aria-hidden="true"
              />
            )}
            <span>{banner.message}</span>
          </div>
          {banner.acceptedRideId && (
            <Link
              to={`/driver/rides/${banner.acceptedRideId}`}
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-md bg-emerald-700 px-3 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <span>Manage Ride</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      {availableQuery.isLoading ? (
        <LoadingState variant="skeleton" rows={4} title="Loading available rides" />
      ) : availableQuery.isError ? (
        <ErrorState
          title="Could not load available rides"
          error={availableQuery.error}
          onRetry={() => void availableQuery.refetch()}
        />
      ) : availableRides.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-6 w-6" aria-hidden="true" />}
          title="No available rides right now"
          description="New customer REQUESTED bookings will appear here automatically every 5 seconds."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void availableQuery.refetch()}
              isLoading={availableQuery.isFetching}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Check again
            </Button>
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
                    <TableHeaderCell>Requested</TableHeaderCell>
                    <TableHeaderCell>Customer</TableHeaderCell>
                    <TableHeaderCell numeric>Est. Fare</TableHeaderCell>
                    <TableHeaderCell className="text-right">Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {availableRides.map((ride) => (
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
                      <TableCell className="max-w-60">
                        <p className="truncate font-medium text-navy-900" title={ride.pickup}>
                          {ride.pickup}
                        </p>
                        <p className="truncate text-xs text-slate-500" title={ride.destination}>
                          → {ride.destination}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap text-slate-600 tabular-nums">
                        {formatDateTime(ride.requestedAt)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{ride.customer.name}</TableCell>
                      <TableCell numeric className="font-medium whitespace-nowrap text-navy-900">
                        {formatCurrency(ride.estimatedFare)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/driver/rides/${ride.id}`}
                            className="text-xs font-medium text-slate-600 hover:text-navy-900"
                          >
                            Details
                          </Link>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={acceptMutation.isPending || Boolean(activeRide)}
                            onClick={() => openAcceptModal(ride)}
                          >
                            Accept Ride
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          <div className="space-y-3 lg:hidden">
            {availableRides.map((ride) => (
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {ride.customer.name}
                    </span>
                    <span className="tabular-nums">{formatDateTime(ride.requestedAt)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                    <p className="text-sm font-semibold text-navy-900 tabular-nums">
                      {formatCurrency(ride.estimatedFare)}
                    </p>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/driver/rides/${ride.id}`}
                        className="inline-flex h-8 items-center rounded-md border border-border-strong bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Details
                      </Link>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={acceptMutation.isPending || Boolean(activeRide)}
                        onClick={() => openAcceptModal(ride)}
                      >
                        Accept Ride
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <Modal
        open={selectedRide !== null}
        onClose={() => {
          if (!acceptMutation.isPending) {
            setSelectedRide(null);
            setModalError(null);
          }
        }}
        title="Accept this ride?"
        description="Acceptance is atomic — if another driver claims it first, your queue will refresh automatically."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={acceptMutation.isPending}
              onClick={() => {
                setSelectedRide(null);
                setModalError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="sm"
              isLoading={acceptMutation.isPending}
              disabled={acceptMutation.isPending || !selectedRide}
              onClick={() => {
                if (!selectedRide || acceptMutation.isPending) {
                  return;
                }
                acceptMutation.mutate(selectedRide.id);
              }}
            >
              {acceptMutation.isPending ? 'Accepting...' : 'Confirm acceptance'}
            </Button>
          </>
        }
      >
        {selectedRide && (
          <div className="space-y-3">
            {modalError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span>{modalError}</span>
              </div>
            )}
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Booking</dt>
                <dd className="font-mono font-medium text-navy-900">
                  {formatShortRideId(selectedRide.id)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Customer</dt>
                <dd className="font-medium text-navy-900">{selectedRide.customer.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Route</dt>
                <dd className="mt-0.5 font-medium text-navy-900">
                  {selectedRide.pickup} → {selectedRide.destination}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Pickup Time</dt>
                <dd className="text-slate-700 tabular-nums">
                  {formatDateTime(selectedRide.requestedAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-border pt-2">
                <dt className="text-slate-500">Estimated Fare</dt>
                <dd className="font-semibold text-navy-900 tabular-nums">
                  {formatCurrency(selectedRide.estimatedFare)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>
    </div>
  );
}
