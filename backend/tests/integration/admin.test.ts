import { RideStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectDatabase, env, prisma } from '../../src/config/index.js';
import { calculateEstimatedFare } from '../../src/utils/index.js';
import { assertNoSensitiveFields, type IsolatedTestUser, TestUserRegistry } from '../setup.js';

const app = createApp({ loginRateLimit: { limit: 1000 } });
const users = new TestUserRegistry();

let customerA: IsolatedTestUser;
let customerB: IsolatedTestUser;
let driverA: IsolatedTestUser;
let driverB: IsolatedTestUser;
let admin: IsolatedTestUser;

let customerAToken: string;
let driverAToken: string;
let adminToken: string;

const createdRideIds: string[] = [];

async function login(user: IsolatedTestUser): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: user.email, password: user.password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

async function seedTestRide(options: {
  customerId: string;
  driverId: string | null;
  pickup: string;
  destination: string;
  distanceKm: number;
  status: RideStatus;
  requestedAt: string;
}): Promise<string> {
  const ride = await prisma.ride.create({
    data: {
      customerId: options.customerId,
      driverId: options.driverId,
      pickup: options.pickup,
      destination: options.destination,
      estimatedDistance: options.distanceKm.toFixed(2),
      estimatedFare: calculateEstimatedFare(options.distanceKm),
      status: options.status,
      requestedAt: new Date(options.requestedAt),
    },
    select: { id: true },
  });
  await prisma.rideStatusHistory.create({
    data: {
      rideId: ride.id,
      previousStatus: null,
      newStatus: options.status,
      changedBy: options.customerId,
    },
  });
  createdRideIds.push(ride.id);
  return ride.id;
}

beforeAll(async () => {
  [customerA, customerB, driverA, driverB, admin] = await Promise.all([
    users.createUser(UserRole.CUSTOMER, { name: 'AdminSuite Customer Alpha' }),
    users.createUser(UserRole.CUSTOMER, { name: 'AdminSuite Customer Beta' }),
    users.createUser(UserRole.DRIVER, { name: 'AdminSuite Driver One' }),
    users.createUser(UserRole.DRIVER, { name: 'AdminSuite Driver Two' }),
    users.createUser(UserRole.ADMIN, { name: 'AdminSuite Admin' }),
  ]);

  [customerAToken, driverAToken, adminToken] = await Promise.all([
    login(customerA),
    login(driverA),
    login(admin),
  ]);

  // Seed isolated rides strictly in 2028-03-10..11 UTC so metrics never collide with demo data.
  await seedTestRide({
    customerId: customerA.id,
    driverId: null,
    pickup: 'Alpha Search Harbor',
    destination: 'North Terminal',
    distanceKm: 10, // 200.00
    status: RideStatus.REQUESTED,
    requestedAt: '2028-03-10T08:00:00.000Z',
  });
  await seedTestRide({
    customerId: customerA.id,
    driverId: driverA.id,
    pickup: 'Central Depot',
    destination: 'West Market',
    distanceKm: 6, // 140.00
    status: RideStatus.ACCEPTED,
    requestedAt: '2028-03-10T10:00:00.000Z',
  });
  await seedTestRide({
    customerId: customerB.id,
    driverId: driverB.id,
    pickup: 'South Bridge',
    destination: 'Medical Campus',
    distanceKm: 8, // 170.00
    status: RideStatus.DRIVER_ARRIVING,
    requestedAt: '2028-03-10T12:00:00.000Z',
  });
  await seedTestRide({
    customerId: customerA.id,
    driverId: driverA.id,
    pickup: 'Lakeside Park',
    destination: 'Airport Hub',
    distanceKm: 12.5, // 237.50 (completed #1)
    status: RideStatus.COMPLETED,
    requestedAt: '2028-03-10T15:00:00.000Z',
  });
  await seedTestRide({
    customerId: customerB.id,
    driverId: driverB.id,
    pickup: 'East Station',
    destination: 'Old Quarter',
    distanceKm: 4.2, // 113.00 (completed #2)
    status: RideStatus.COMPLETED,
    requestedAt: '2028-03-10T23:59:59.000Z',
  });
  await seedTestRide({
    customerId: customerB.id,
    driverId: null,
    pickup: 'Cancelled Plaza',
    destination: 'Sunset Hill',
    distanceKm: 20, // 350.00 (cancelled, excluded from revenue)
    status: RideStatus.CANCELLED,
    requestedAt: '2028-03-10T18:00:00.000Z',
  });
  // Next day UTC (must be excluded when dateTo=2028-03-10)
  await seedTestRide({
    customerId: customerA.id,
    driverId: driverA.id,
    pickup: 'Next Day Ride',
    destination: 'Next Day Drop',
    distanceKm: 15, // 275.00
    status: RideStatus.COMPLETED,
    requestedAt: '2028-03-11T00:00:00.000Z',
  });
});

afterAll(async () => {
  await users.cleanup();
  await disconnectDatabase();
});

describe('Admin authorization guards', () => {
  it('rejects unauthenticated requests with 401 and non-admins with 403', async () => {
    const [mUnauth, uUnauth, mCust, uCust, mDrv, uDrv] = await Promise.all([
      request(app).get('/api/admin/metrics'),
      request(app).get('/api/admin/users'),
      request(app).get('/api/admin/metrics').set('Authorization', `Bearer ${customerAToken}`),
      request(app).get('/api/admin/users').set('Authorization', `Bearer ${customerAToken}`),
      request(app).get('/api/admin/metrics').set('Authorization', `Bearer ${driverAToken}`),
      request(app).get('/api/admin/users').set('Authorization', `Bearer ${driverAToken}`),
    ]);

    expect(mUnauth.status).toBe(401);
    expect(uUnauth.status).toBe(401);
    expect(mCust.status).toBe(403);
    expect(uCust.status).toBe(403);
    expect(mDrv.status).toBe(403);
    expect(uDrv.status).toBe(403);
  });
});

describe('GET /api/admin/metrics', () => {
  it('computes counts and completed-only revenue accurately within half-open UTC date range', async () => {
    const res = await request(app)
      .get('/api/admin/metrics?dateFrom=2028-03-10&dateTo=2028-03-10')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({
      totalRides: 6,
      requestedRides: 1,
      activeRides: 2,
      completedRides: 2,
      cancelledRides: 1,
      statusBreakdown: {
        REQUESTED: 1,
        ACCEPTED: 1,
        DRIVER_ARRIVING: 1,
        STARTED: 0,
        COMPLETED: 2,
        CANCELLED: 1,
      },
      totalCompletedRevenue: 350.5, // 237.50 + 113.00 only
    });
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it('returns zero counts and 0 revenue for an empty date window and validates query params', async () => {
    const emptyRes = await request(app)
      .get('/api/admin/metrics?dateFrom=2035-01-01&dateTo=2035-01-02')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data.totalRides).toBe(0);
    expect(emptyRes.body.data.totalCompletedRevenue).toBe(0);

    const badRange = await request(app)
      .get('/api/admin/metrics?dateFrom=2028-03-15&dateTo=2028-03-10')
      .set('Authorization', `Bearer ${adminToken}`);
    const badDate = await request(app)
      .get('/api/admin/metrics?dateFrom=2028-02-31')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badRange.status).toBe(400);
    expect(badDate.status).toBe(400);
  });
});

describe('GET /api/admin/users', () => {
  it('returns role-filtered users with ride counts and never exposes passwordHash', async () => {
    const driversRes = await request(app)
      .get('/api/admin/users?role=DRIVER')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(driversRes.status).toBe(200);
    expect(driversRes.headers['cache-control']).toBe('no-store');
    assertNoSensitiveFields(driversRes.text, [env.jwtSecret]);

    const driverOne = (
      driversRes.body.data.users as Array<{
        id: string;
        role: UserRole;
        driverRideCount: number;
      }>
    ).find((u) => u.id === driverA.id);
    expect(driverOne?.role).toBe(UserRole.DRIVER);
    expect(driverOne?.driverRideCount).toBe(3);

    const badRole = await request(app)
      .get('/api/admin/users?role=SUPERUSER')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badRole.status).toBe(400);
  });
});

describe('GET /api/rides — admin search and pagination', () => {
  it('paginates filtered results accurately and supports search by text and UUID', async () => {
    const page1 = await request(app)
      .get('/api/rides?dateFrom=2028-03-10&dateTo=2028-03-10&page=1&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);
    const page2 = await request(app)
      .get('/api/rides?dateFrom=2028-03-10&dateTo=2028-03-10&page=2&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(page1.status).toBe(200);
    expect(page2.status).toBe(200);
    expect(page1.body.data.rides).toHaveLength(2);
    expect(page2.body.data.rides).toHaveLength(2);
    expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 6, totalPages: 3 });

    const ids1 = new Set((page1.body.data.rides as Array<{ id: string }>).map((r) => r.id));
    for (const r of page2.body.data.rides as Array<{ id: string }>) {
      expect(ids1.has(r.id)).toBe(false);
    }

    const searchRes = await request(app)
      .get('/api/rides?search=Alpha Search Harbor')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.total).toBe(1);
    expect(searchRes.body.data.rides[0].pickup).toBe('Alpha Search Harbor');

    const uuidSearch = await request(app)
      .get(`/api/rides?search=${createdRideIds[0]}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(uuidSearch.status).toBe(200);
    expect(uuidSearch.body.data.total).toBe(1);
    expect(uuidSearch.body.data.rides[0].id).toBe(createdRideIds[0]);

    const customerSearchDenied = await request(app)
      .get('/api/rides?search=Alpha')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(customerSearchDenied.status).toBe(403);

    const badLimit = await request(app)
      .get('/api/rides?limit=101')
      .set('Authorization', `Bearer ${adminToken}`);
    const badPage = await request(app)
      .get('/api/rides?page=0')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badLimit.status).toBe(400);
    expect(badPage.status).toBe(400);
  });
});
