import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarPlus, ClipboardList, RefreshCw } from 'lucide-react';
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
  ALL_RIDE_STATUSES,
  isTerminalRideStatus,
  listRidesRequest,
  RIDE_STATUS_LABEL,
  rideKeys,
  RideStatusBadge,
} from '@/features/rides';
import { cn } from '@/lib/cn';
import { formatCurrency, formatDateTime, formatShortRideId } from '@/lib/format';
import type { RideStatus } from '@/types/domain';

type StatusFilter = RideStatus | 'ALL';

export function CustomerBookingsPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const filters = statusFilter === 'ALL' ? {} : { status: statusFilter };

  const ridesQuery = useQuery({
    queryKey: rideKeys.list(filters),
    queryFn: ({ signal }) => listRidesRequest(filters, signal),
    refetchInterval: (query) => {
      const rides = query.state.data?.rides ?? [];
      return rides.some((ride) => !isTerminalRideStatus(ride.status)) ? 5_000 : false;
    },
    refetchIntervalInBackground: false,
  });

  const rides = ridesQuery.data?.rides ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">My Rides</h2>
          <p className="text-sm text-slate-500">
            Track your bookings, view server-calculated fares, and inspect status history.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void ridesQuery.refetch()}
            isLoading={ridesQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Link
            to="/customer/book"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Ride</span>
          </Link>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter rides by status"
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
        {ALL_RIDE_STATUSES.map((status) => (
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

      {ridesQuery.isLoading ? (
        <LoadingState variant="skeleton" rows={4} title="Loading your rides" />
      ) : ridesQuery.isError ? (
        <ErrorState
          title="Could not load rides"
          error={ridesQuery.error}
          onRetry={() => void ridesQuery.refetch()}
        />
      ) : rides.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title={
            statusFilter === 'ALL'
              ? 'You have not booked any rides yet'
              : `No ${RIDE_STATUS_LABEL[statusFilter].toLowerCase()} rides`
          }
          description={
            statusFilter === 'ALL'
              ? 'Create a ride request to view your booking history and track live updates.'
              : 'Try choosing a different status filter or create a new ride request.'
          }
          action={
            statusFilter === 'ALL' ? (
              <Link
                to="/customer/book"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>Create Ride</span>
              </Link>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setStatusFilter('ALL')}>
                Show all rides
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Booking ID</TableHeaderCell>
                    <TableHeaderCell>Pickup</TableHeaderCell>
                    <TableHeaderCell>Destination</TableHeaderCell>
                    <TableHeaderCell>Requested</TableHeaderCell>
                    <TableHeaderCell numeric>Fare</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell className="text-right">Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rides.map((ride) => (
                    <TableRow key={ride.id}>
                      <TableCell>
                        <span
                          className="font-mono text-xs font-medium text-slate-600"
                          title={ride.id}
                        >
                          {formatShortRideId(ride.id)}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-44 truncate font-medium text-navy-900">
                        {ride.pickup}
                      </TableCell>
                      <TableCell className="max-w-44 truncate">{ride.destination}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {formatDateTime(ride.requestedAt)}
                      </TableCell>
                      <TableCell numeric className="font-medium text-navy-900">
                        {formatCurrency(ride.estimatedFare)}
                      </TableCell>
                      <TableCell>
                        <RideStatusBadge status={ride.status} size="sm" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          to={`/customer/bookings/${ride.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                        >
                          <span>Details</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          <div className="space-y-3 md:hidden">
            {rides.map((ride) => (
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
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="text-slate-500 tabular-nums">
                        {formatDateTime(ride.requestedAt)}
                      </p>
                      <p className="text-sm font-semibold text-navy-900 tabular-nums">
                        {formatCurrency(ride.estimatedFare)}
                      </p>
                    </div>
                    <Link
                      to={`/customer/bookings/${ride.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-white px-3 font-medium text-brand-600 hover:bg-slate-50"
                    >
                      <span>Details</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
