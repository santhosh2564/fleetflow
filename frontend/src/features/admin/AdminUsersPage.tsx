import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Users } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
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
import { ROLE_BADGE_VARIANT, ROLE_LABEL } from '@/features/auth';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import type { UserRole } from '@/types/domain';
import { getAdminUsersRequest } from './admin.api';
import { adminKeys } from './admin.keys';

type RoleFilter = UserRole | 'ALL';

const roleTabs: Array<{ value: RoleFilter; label: string }> = [
  { value: 'ALL', label: 'All Users' },
  { value: 'DRIVER', label: 'Drivers' },
  { value: 'CUSTOMER', label: 'Customers' },
  { value: 'ADMIN', label: 'Admins' },
];

export function AdminUsersPage() {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');

  const queryRole = roleFilter === 'ALL' ? undefined : roleFilter;
  const usersQuery = useQuery({
    queryKey: adminKeys.users(queryRole),
    queryFn: ({ signal }) => getAdminUsersRequest(queryRole, signal),
    staleTime: 30_000,
  });

  const users = usersQuery.data?.users ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">Drivers &amp; Customers</h2>
          <p className="text-sm text-slate-500">
            Safe directory of registered FleetFlow accounts and ride activity counts.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          isLoading={usersQuery.isFetching}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void usersQuery.refetch()}
        >
          Refresh
        </Button>
      </div>

      <div
        role="group"
        aria-label="Filter users by role"
        className="flex flex-wrap items-center gap-2"
      >
        {roleTabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={roleFilter === tab.value}
            onClick={() => setRoleFilter(tab.value)}
            className={cn(
              'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              roleFilter === tab.value
                ? 'border-navy-900 bg-navy-900 text-white'
                : 'border-border-strong bg-white text-slate-600 hover:bg-slate-50',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {usersQuery.isLoading ? (
        <LoadingState variant="skeleton" rows={4} title="Loading users" />
      ) : usersQuery.isError ? (
        <ErrorState
          title="Could not load users"
          error={usersQuery.error}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title="No users found"
          description="No accounts match the selected role filter."
        />
      ) : (
        <>
          <div className="hidden md:block">
            <TableContainer>
              <Table className="min-w-0">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Name</TableHeaderCell>
                    <TableHeaderCell>Email</TableHeaderCell>
                    <TableHeaderCell>Role</TableHeaderCell>
                    <TableHeaderCell numeric>Customer Rides</TableHeaderCell>
                    <TableHeaderCell numeric>Driver Rides</TableHeaderCell>
                    <TableHeaderCell>Joined</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map((account) => (
                    <TableRow key={account.id}>
                      <TableCell className="font-medium text-navy-900">{account.name}</TableCell>
                      <TableCell className="text-slate-600">{account.email}</TableCell>
                      <TableCell>
                        <Badge variant={ROLE_BADGE_VARIANT[account.role]} size="sm" dot>
                          {ROLE_LABEL[account.role]}
                        </Badge>
                      </TableCell>
                      <TableCell numeric>{account.customerRideCount}</TableCell>
                      <TableCell numeric>{account.driverRideCount}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
                        {formatDateTime(account.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          <div className="space-y-3 md:hidden">
            {users.map((account) => (
              <Card key={account.id}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-navy-900">{account.name}</p>
                    <Badge variant={ROLE_BADGE_VARIANT[account.role]} size="sm" dot>
                      {ROLE_LABEL[account.role]}
                    </Badge>
                  </div>
                  <p className="text-xs break-all text-slate-600">{account.email}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-2 text-xs text-slate-500 tabular-nums">
                    <span>Booked: {account.customerRideCount}</span>
                    <span>Assigned: {account.driverRideCount}</span>
                    <span>Joined: {formatDateTime(account.createdAt)}</span>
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
