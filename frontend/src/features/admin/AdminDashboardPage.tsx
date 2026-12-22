import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Ban,
  CheckCircle2,
  ClipboardList,
  Clock3,
  IndianRupee,
  RefreshCw,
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
  Input,
  LoadingState,
} from '@/components/ui';
import {
  ALL_RIDE_STATUSES,
  listRidesRequest,
  RIDE_STATUS_LABEL,
  rideKeys,
  RideStatusBadge,
} from '@/features/rides';
import { formatCurrency, formatDateTime, formatShortRideId } from '@/lib/format';
import { getAdminMetricsRequest } from './admin.api';
import { adminKeys } from './admin.keys';

export function AdminDashboardPage() {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const hasInvalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const filters =
    !hasInvalidRange && (dateFrom || dateTo)
      ? {
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        }
      : {};

  const metricsQuery = useQuery({
    queryKey: adminKeys.metrics(filters),
    queryFn: ({ signal }) => getAdminMetricsRequest(filters, signal),
    enabled: !hasInvalidRange,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const recentRidesQuery = useQuery({
    queryKey: rideKeys.list({ page: 1, limit: 5, ...filters }),
    queryFn: ({ signal }) => listRidesRequest({ page: 1, limit: 5, ...filters }, signal),
    enabled: !hasInvalidRange,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const metrics = metricsQuery.data;
  const recentRides = recentRidesQuery.data?.rides ?? [];

  const kpiCards = metrics
    ? [
        {
          label: 'Total Rides',
          value: String(metrics.totalRides),
          note: dateFrom || dateTo ? 'Within selected UTC date range' : 'All bookings on platform',
          icon: ClipboardList,
          tone: 'bg-brand-50 text-brand-600',
        },
        {
          label: 'Requested Rides',
          value: String(metrics.requestedRides),
          note: 'Awaiting driver acceptance',
          icon: Clock3,
          tone: 'bg-amber-50 text-amber-600',
        },
        {
          label: 'Active Rides',
          value: String(metrics.activeRides),
          note: 'Accepted, arriving, or started',
          icon: Activity,
          tone: 'bg-indigo-50 text-indigo-600',
        },
        {
          label: 'Completed Rides',
          value: String(metrics.completedRides),
          note: 'Successfully finished trips',
          icon: CheckCircle2,
          tone: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'Cancelled Rides',
          value: String(metrics.cancelledRides),
          note: 'Excluded from revenue',
          icon: Ban,
          tone: 'bg-rose-50 text-rose-600',
        },
        {
          label: 'Completed Revenue',
          value: formatCurrency(metrics.totalCompletedRevenue),
          note: 'Server sum of completed rides only',
          icon: IndianRupee,
          tone: 'bg-emerald-50 text-emerald-700',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 sm:max-w-lg">
            <Input
              label="Pickup date from (UTC)"
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
            <Input
              label="Pickup date to (UTC)"
              type="date"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
              error={hasInvalidRange ? 'End date must be on or after start date.' : undefined}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(dateFrom || dateTo) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
              >
                Clear dates
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={hasInvalidRange}
              isLoading={metricsQuery.isFetching || recentRidesQuery.isFetching}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => {
                void metricsQuery.refetch();
                void recentRidesQuery.refetch();
              }}
            >
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {metricsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <LoadingState key={idx} variant="skeleton" rows={1} title="Loading metrics" />
          ))}
        </div>
      ) : metricsQuery.isError ? (
        <ErrorState
          title="Could not load platform metrics"
          error={metricsQuery.error}
          onRetry={() => void metricsQuery.refetch()}
        />
      ) : (
        metrics && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {kpiCards.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.label}>
                    <CardContent className="flex items-start justify-between gap-4 py-5">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase">
                          {item.label}
                        </p>
                        <p className="mt-2 text-2xl font-semibold text-navy-900 tabular-nums">
                          {item.value}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">{item.note}</p>
                      </div>
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.tone}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Status Breakdown</CardTitle>
                <CardDescription>
                  Server-aggregated ride counts across every lifecycle status. Auto-refreshes every
                  15 seconds.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {ALL_RIDE_STATUSES.map((status) => (
                    <div
                      key={status}
                      className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3.5 py-2.5"
                    >
                      <RideStatusBadge status={status} size="sm" />
                      <span className="text-base font-semibold text-navy-900 tabular-nums">
                        {metrics.statusBreakdown[status]}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Rides</CardTitle>
              <CardDescription>Latest bookings across the platform</CardDescription>
            </div>
            <Link
              to="/admin/bookings"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              <span>View all rides</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>

        {recentRidesQuery.isLoading ? (
          <CardContent>
            <LoadingState variant="skeleton" rows={3} title="Loading recent rides" />
          </CardContent>
        ) : recentRidesQuery.isError ? (
          <CardContent>
            <ErrorState
              title="Could not load recent rides"
              error={recentRidesQuery.error}
              onRetry={() => void recentRidesQuery.refetch()}
            />
          </CardContent>
        ) : recentRides.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
              title="No rides found"
              description={
                dateFrom || dateTo
                  ? 'No bookings match the selected UTC date range.'
                  : 'Bookings will appear here as customers submit requests.'
              }
            />
          </CardContent>
        ) : (
          <CardContent className="divide-y divide-border p-0">
            {recentRides.map((ride) => (
              <Link
                key={ride.id}
                to={`/admin/bookings/${ride.id}`}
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
                    Customer: {ride.customer.name} · Driver:{' '}
                    {ride.driver ? ride.driver.name : 'Unassigned'} ·{' '}
                    <span className="tabular-nums">
                      {RIDE_STATUS_LABEL[ride.status]} · {formatDateTime(ride.requestedAt)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                  <span className="text-sm font-semibold text-navy-900 tabular-nums">
                    {formatCurrency(ride.estimatedFare)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-600">
                    <span>Inspect</span>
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
