import { Prisma, RideStatus, type UserRole } from '@prisma/client';
import { adminRepository } from './admin.repository.js';
import type { AdminMetricsQuery, AdminUsersQuery } from './admin.validators.js';

export interface AdminMetricsResult {
  totalRides: number;
  requestedRides: number;
  activeRides: number;
  completedRides: number;
  cancelledRides: number;
  statusBreakdown: Record<RideStatus, number>;
  totalCompletedRevenue: number;
}

export interface AdminUserSummaryDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  customerRideCount: number;
  driverRideCount: number;
}

export interface AdminUsersResult {
  users: AdminUserSummaryDto[];
  total: number;
}

function buildRequestedAtWhere(query: AdminMetricsQuery): Prisma.RideWhereInput {
  if (!query.dateFrom && !query.dateTo) {
    return {};
  }

  const filter: Prisma.DateTimeFilter = {};
  if (query.dateFrom) {
    filter.gte = new Date(`${query.dateFrom}T00:00:00.000Z`);
  }
  if (query.dateTo) {
    filter.lt = new Date(Date.parse(`${query.dateTo}T00:00:00.000Z`) + 86_400_000);
  }
  return { requestedAt: filter };
}

export async function getMetrics(query: AdminMetricsQuery): Promise<AdminMetricsResult> {
  const where = buildRequestedAtWhere(query);
  const { groupedCounts, completedRevenue } = await adminRepository.getRideMetricsAggregate(where);

  const statusBreakdown: Record<RideStatus, number> = {
    [RideStatus.REQUESTED]: 0,
    [RideStatus.ACCEPTED]: 0,
    [RideStatus.DRIVER_ARRIVING]: 0,
    [RideStatus.STARTED]: 0,
    [RideStatus.COMPLETED]: 0,
    [RideStatus.CANCELLED]: 0,
  };

  let totalRides = 0;
  for (const row of groupedCounts) {
    statusBreakdown[row.status] = row.count;
    totalRides += row.count;
  }

  const requestedRides = statusBreakdown[RideStatus.REQUESTED];
  const activeRides =
    statusBreakdown[RideStatus.ACCEPTED] +
    statusBreakdown[RideStatus.DRIVER_ARRIVING] +
    statusBreakdown[RideStatus.STARTED];
  const completedRides = statusBreakdown[RideStatus.COMPLETED];
  const cancelledRides = statusBreakdown[RideStatus.CANCELLED];
  const totalCompletedRevenue = Number((completedRevenue ?? new Prisma.Decimal(0)).toFixed(2));

  return {
    totalRides,
    requestedRides,
    activeRides,
    completedRides,
    cancelledRides,
    statusBreakdown,
    totalCompletedRevenue,
  };
}

export async function listUsers(query: AdminUsersQuery): Promise<AdminUsersResult> {
  const rows = await adminRepository.findAdminUsers(query.role);
  const users: AdminUserSummaryDto[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    customerRideCount: row._count.customerRides,
    driverRideCount: row._count.driverRides,
  }));

  return {
    users,
    total: users.length,
  };
}

export const adminService = {
  getMetrics,
  listUsers,
};
