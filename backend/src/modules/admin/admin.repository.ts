import { type Prisma, RideStatus, type UserRole } from '@prisma/client';
import { prisma } from '../../config/index.js';

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
  _count: {
    customerRides: number;
    driverRides: number;
  };
}

export interface AdminMetricsAggregate {
  groupedCounts: Array<{ status: RideStatus; count: number }>;
  completedRevenue: Prisma.Decimal | null;
}

const ADMIN_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  _count: {
    select: {
      customerRides: true,
      driverRides: true,
    },
  },
} satisfies Prisma.UserSelect;

export async function getRideMetricsAggregate(
  where: Prisma.RideWhereInput,
): Promise<AdminMetricsAggregate> {
  const [groups, revenueAgg] = await prisma.$transaction([
    prisma.ride.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
      orderBy: { status: 'asc' },
    }),
    prisma.ride.aggregate({
      where: {
        ...where,
        status: RideStatus.COMPLETED,
      },
      _sum: { estimatedFare: true },
    }),
  ]);

  return {
    groupedCounts: groups.map((group) => {
      const count =
        typeof group._count === 'object' && group._count !== null && '_all' in group._count
          ? (group._count._all ?? 0)
          : 0;
      return {
        status: group.status,
        count,
      };
    }),
    completedRevenue: revenueAgg._sum.estimatedFare,
  };
}

export async function findAdminUsers(role?: UserRole): Promise<AdminUserRow[]> {
  return prisma.user.findMany({
    where: role ? { role } : undefined,
    select: ADMIN_USER_SELECT,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
}

export const adminRepository = {
  getRideMetricsAggregate,
  findAdminUsers,
};
