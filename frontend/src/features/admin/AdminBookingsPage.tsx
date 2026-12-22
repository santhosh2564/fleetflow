import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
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
  listRidesRequest,
  RIDE_STATUS_LABEL,
  rideKeys,
  RideStatusBadge,
} from '@/features/rides';
import { formatCurrency, formatDateTime, formatShortRideId } from '@/lib/format';
import type { RideStatus } from '@/types/domain';
import { getAdminUsersRequest } from './admin.api';
import { adminKeys } from './admin.keys';

const PAGE_LIMIT = 10;

export function AdminBookingsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RideStatus | ''>('');
  const [driverFilter, setDriverFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = globalThis.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => globalThis.clearTimeout(timer);
  }, [searchInput]);

  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const driversQuery = useQuery({
    queryKey: adminKeys.users('DRIVER'),
    queryFn: ({ signal }) => getAdminUsersRequest('DRIVER', signal),
    staleTime: 60_000,
  });

  const customersQuery = useQuery({
    queryKey: adminKeys.users('CUSTOMER'),
    queryFn: ({ signal }) => getAdminUsersRequest('CUSTOMER', signal),
    staleTime: 60_000,
  });

  const filters = {
    status: statusFilter || undefined,
    driverId: driverFilter || undefined,
    customerId: customerFilter || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    search: debouncedSearch || undefined,
    page,
    limit: PAGE_LIMIT,
  };

  const ridesQuery = useQuery({
    queryKey: rideKeys.list(filters),
    queryFn: ({ signal }) => listRidesRequest(filters, signal),
    enabled: !hasInvalidDateRange,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const hasActiveFilters = Boolean(
    searchInput || statusFilter || driverFilter || customerFilter || dateFrom || dateTo,
  );

  function clearAllFilters(): void {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setDriverFilter('');
    setCustomerFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  const rides = ridesQuery.data?.rides ?? [];
  const total = ridesQuery.data?.total ?? 0;
  const totalPages = ridesQuery.data?.meta?.totalPages ?? 0;
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const rangeEnd = total === 0 ? 0 : Math.min(page * PAGE_LIMIT, total);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">All Rides</h2>
          <p className="text-sm text-slate-500">
            Search, filter, and paginate bookings across all customers and drivers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              leftIcon={<X className="h-3.5 w-3.5" />}
            >
              Clear filters
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={hasInvalidDateRange}
            isLoading={ridesQuery.isFetching}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void ridesQuery.refetch()}
          >
            Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <Input
            label="Search bookings"
            placeholder="Search by pickup, destination, customer, driver, or full booking UUID..."
            value={searchInput}
            leftIcon={<Search className="h-4 w-4" />}
            onChange={(event) => setSearchInput(event.target.value)}
          />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-filter-status"
                className="block text-sm font-medium text-slate-700"
              >
                Status
              </label>
              <select
                id="admin-filter-status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as RideStatus | '');
                  setPage(1);
                }}
                className="block h-10 w-full rounded-lg border border-border-strong bg-white px-3 text-sm text-slate-900 shadow-xs transition-colors hover:border-slate-400 focus-visible:border-brand-500"
              >
                <option value="">All statuses</option>
                {ALL_RIDE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {RIDE_STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-filter-driver"
                className="block text-sm font-medium text-slate-700"
              >
                Driver
              </label>
              <select
                id="admin-filter-driver"
                value={driverFilter}
                onChange={(event) => {
                  setDriverFilter(event.target.value);
                  setPage(1);
                }}
                className="block h-10 w-full rounded-lg border border-border-strong bg-white px-3 text-sm text-slate-900 shadow-xs transition-colors hover:border-slate-400 focus-visible:border-brand-500"
              >
                <option value="">All drivers</option>
                {(driversQuery.data?.users ?? []).map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driver.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-filter-customer"
                className="block text-sm font-medium text-slate-700"
              >
                Customer
              </label>
              <select
                id="admin-filter-customer"
                value={customerFilter}
                onChange={(event) => {
                  setCustomerFilter(event.target.value);
                  setPage(1);
                }}
                className="block h-10 w-full rounded-lg border border-border-strong bg-white px-3 text-sm text-slate-900 shadow-xs transition-colors hover:border-slate-400 focus-visible:border-brand-500"
              >
                <option value="">All customers</option>
                {(customersQuery.data?.users ?? []).map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="From date (UTC)"
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />

            <Input
              label="To date (UTC)"
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
              error={hasInvalidDateRange ? 'Must be on or after from date.' : undefined}
            />
          </div>
        </CardContent>
      </Card>

      {hasInvalidDateRange ? (
        <ErrorState
          title="Invalid date range"
          message="The end date must be on or after the start date."
        />
      ) : ridesQuery.isLoading ? (
        <LoadingState variant="skeleton" rows={5} title="Loading bookings" />
      ) : ridesQuery.isError ? (
        <ErrorState
          title="Could not load bookings"
          error={ridesQuery.error}
          onRetry={() => void ridesQuery.refetch()}
        />
      ) : rides.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title="No matching rides"
          description={
            hasActiveFilters
              ? 'No bookings matched your current search and filter criteria.'
              : 'No bookings have been created yet.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={clearAllFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="hidden lg:block">
            <TableContainer>
              <Table className="min-w-0">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell className="px-3">Booking</TableHeaderCell>
                    <TableHeaderCell className="px-3">Customer</TableHeaderCell>
                    <TableHeaderCell className="px-3">Driver</TableHeaderCell>
                    <TableHeaderCell className="px-3">Route</TableHeaderCell>
                    <TableHeaderCell className="px-3">Schedule</TableHeaderCell>
                    <TableHeaderCell numeric className="px-3">
                      Est. Fare
                    </TableHeaderCell>
                    <TableHeaderCell className="px-3">Status</TableHeaderCell>
                    <TableHeaderCell className="px-3 text-right">Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rides.map((ride) => (
                    <TableRow key={ride.id}>
                      <TableCell className="px-3 whitespace-nowrap">
                        <Link
                          to={`/admin/bookings/${ride.id}`}
                          className="font-mono text-xs font-medium text-brand-600 hover:text-brand-700"
                          title={ride.id}
                        >
                          {formatShortRideId(ride.id)}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-36 px-3">
                        <p
                          className="truncate text-sm font-medium text-navy-900"
                          title={ride.customer.name}
                        >
                          {ride.customer.name}
                        </p>
                        {ride.customer.email && (
                          <p
                            className="truncate text-xs text-slate-500"
                            title={ride.customer.email}
                          >
                            {ride.customer.email}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="max-w-36 px-3">
                        {ride.driver ? (
                          <>
                            <p className="truncate text-sm text-slate-800" title={ride.driver.name}>
                              {ride.driver.name}
                            </p>
                            {ride.driver.email && (
                              <p
                                className="truncate text-xs text-slate-500"
                                title={ride.driver.email}
                              >
                                {ride.driver.email}
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-44 px-3">
                        <p className="truncate font-medium text-navy-900" title={ride.pickup}>
                          {ride.pickup}
                        </p>
                        <p className="truncate text-xs text-slate-500" title={ride.destination}>
                          → {ride.destination}
                        </p>
                      </TableCell>
                      <TableCell className="px-3 whitespace-nowrap tabular-nums">
                        <p className="text-xs text-slate-700" title="Requested pickup time">
                          {formatDateTime(ride.requestedAt)}
                        </p>
                        <p className="text-[11px] text-slate-400" title="Booking created time">
                          Created {formatDateTime(ride.createdAt)}
                        </p>
                      </TableCell>
                      <TableCell
                        numeric
                        className="px-3 font-medium whitespace-nowrap text-navy-900"
                      >
                        {formatCurrency(ride.estimatedFare)}
                      </TableCell>
                      <TableCell className="px-3 whitespace-nowrap">
                        <RideStatusBadge status={ride.status} size="sm" />
                      </TableCell>
                      <TableCell className="px-3 text-right whitespace-nowrap">
                        <Link
                          to={`/admin/bookings/${ride.id}`}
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

          <div className="space-y-3 lg:hidden">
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
                  <div className="grid gap-1 text-xs text-slate-600">
                    <p>
                      <span className="font-medium text-slate-700">Customer:</span>{' '}
                      {ride.customer.name}
                    </p>
                    <p>
                      <span className="font-medium text-slate-700">Driver:</span>{' '}
                      {ride.driver ? ride.driver.name : 'Unassigned'}
                    </p>
                    <p className="tabular-nums">
                      <span className="font-medium text-slate-700">Requested:</span>{' '}
                      {formatDateTime(ride.requestedAt)}
                    </p>
                    <p className="tabular-nums">
                      <span className="font-medium text-slate-700">Created:</span>{' '}
                      {formatDateTime(ride.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="text-sm font-semibold text-navy-900 tabular-nums">
                      {formatCurrency(ride.estimatedFare)}
                    </span>
                    <Link
                      to={`/admin/bookings/${ride.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-white px-3 text-xs font-medium text-brand-600 hover:bg-slate-50"
                    >
                      <span>Details</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-sm sm:flex-row">
            <p className="text-xs text-slate-600 tabular-nums">
              Showing <span className="font-medium text-navy-900">{rangeStart}</span>–
              <span className="font-medium text-navy-900">{rangeEnd}</span> of{' '}
              <span className="font-medium text-navy-900">{total}</span> rides
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || ridesQuery.isFetching}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                Previous
              </Button>
              <span className="px-2 text-xs font-medium text-slate-600 tabular-nums">
                Page {page} of {Math.max(1, totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || ridesQuery.isFetching}
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
