import { randomUUID } from 'node:crypto';
import { Prisma, RideStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectDatabase, prisma } from '../../src/config/index.js';
import { ridesRepository } from '../../src/modules/rides/rides.repository.js';
import { calculateEstimatedFare } from '../../src/utils/index.js';
import { type IsolatedTestUser, TestUserRegistry } from '../setup.js';

const app = createApp({ loginRateLimit: { limit: 1000 } });
const users = new TestUserRegistry();

let customerA: IsolatedTestUser;
let customerB: IsolatedTestUser;
let driverA: IsolatedTestUser;
let driverB: IsolatedTestUser;
let driverC: IsolatedTestUser;
let admin: IsolatedTestUser;

let customerAToken: string;
let customerBToken: string;
let driverAToken: string;
let driverBToken: string;
let driverCToken: string;
let adminToken: string;

function futureIso(offsetMinutes = 90): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    pickup: 'Verification Pickup Point',
    destination: 'Verification Destination Hub',
    estimatedDistance: 18.4,
    requestedAt: futureIso(120),
    notes: null,
    ...overrides,
  };
}

async function login(user: IsolatedTestUser): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: user.email, password: user.password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

async function createRide(token: string, overrides: Record<string, unknown> = {}): Promise<string> {
  const res = await request(app)
    .post('/api/rides')
    .set('Authorization', `Bearer ${token}`)
    .send(makePayload(overrides));
  expect(res.status).toBe(201);
  return res.body.data.ride.id as string;
}

beforeAll(async () => {
  [customerA, customerB, driverA, driverB, driverC, admin] = await Promise.all([
    users.createUser(UserRole.CUSTOMER, { name: 'Verify Customer A' }),
    users.createUser(UserRole.CUSTOMER, { name: 'Verify Customer B' }),
    users.createUser(UserRole.DRIVER, { name: 'Verify Driver A' }),
    users.createUser(UserRole.DRIVER, { name: 'Verify Driver B' }),
    users.createUser(UserRole.DRIVER, { name: 'Verify Driver C' }),
    users.createUser(UserRole.ADMIN, { name: 'Verify Admin' }),
  ]);

  [customerAToken, customerBToken, driverAToken, driverBToken, driverCToken, adminToken] =
    await Promise.all([
      login(customerA),
      login(customerB),
      login(driverA),
      login(driverB),
      login(driverC),
      login(admin),
    ]);
});

afterAll(async () => {
  await users.cleanup();
  await disconnectDatabase();
});

describe('Independent booking, authorization, and admin visibility checks', () => {
  it('rejects missing pickup, missing destination, and invalid ISO dates', async () => {
    const noPickup = { ...makePayload() };
    delete (noPickup as { pickup?: unknown }).pickup;
    const noDestination = { ...makePayload() };
    delete (noDestination as { destination?: unknown }).destination;

    const cases = [
      noPickup,
      noDestination,
      makePayload({ requestedAt: 'not-a-date' }),
      makePayload({ requestedAt: '2027-02-30T10:00:00Z' }),
      makePayload({ estimatedDistance: 0 }),
      makePayload({ estimatedDistance: -10 }),
    ];

    for (const payload of cases) {
      const res = await request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('creates separate rides when Idempotency-Key is omitted and computes exact server fare', async () => {
    const res1 = await request(app)
      .post('/api/rides')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send(makePayload({ estimatedDistance: 18.4 }));
    const res2 = await request(app)
      .post('/api/rides')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send(makePayload({ estimatedDistance: 18.4 }));

    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);
    expect(res1.body.data.ride.id).not.toBe(res2.body.data.ride.id);
    expect(res1.body.data.ride.estimatedFare).toBe(Number(calculateEstimatedFare(18.4).toFixed(2)));
    expect(res1.body.data.ride.estimatedFare).toBe(326);
  });

  it('allows admin to view rides across multiple customers', async () => {
    const rideAId = await createRide(customerAToken, { pickup: 'Admin View A' });
    const rideBId = await createRide(customerBToken, { pickup: 'Admin View B' });

    const adminList = await request(app)
      .get('/api/rides')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    const ids = (adminList.body.data.rides as Array<{ id: string }>).map((r) => r.id);
    expect(ids).toContain(rideAId);
    expect(ids).toContain(rideBId);
  });
});

describe('Independent lifecycle, terminal-state, and concurrency checks', () => {
  it('rejects all illegal transitions from REQUESTED, DRIVER_ARRIVING, COMPLETED, and CANCELLED', async () => {
    const requestedId = await createRide(customerAToken, { pickup: 'Illegal From Requested' });

    for (const target of [RideStatus.DRIVER_ARRIVING, RideStatus.STARTED, RideStatus.COMPLETED]) {
      const res = await request(app)
        .patch(`/api/rides/${requestedId}/status`)
        .set('Authorization', `Bearer ${driverAToken}`)
        .send({ status: target });
      // Unassigned driver hits 403 because ride is not assigned to driverAToken
      expect(res.status).toBe(403);
    }

    // Cancel from REQUESTED -> verify terminal immutability
    expect(
      (
        await request(app)
          .post(`/api/rides/${requestedId}/cancel`)
          .set('Authorization', `Bearer ${customerAToken}`)
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/rides/${requestedId}/accept`)
          .set('Authorization', `Bearer ${driverAToken}`)
      ).status,
    ).toBe(409);

    const cancelledHistory = await prisma.rideStatusHistory.findMany({
      where: { rideId: requestedId },
    });
    expect(cancelledHistory).toHaveLength(2);

    // Progress another ride to DRIVER_ARRIVING and test self-transition, skip, and double-accept
    const activeId = await createRide(customerAToken, { pickup: 'Terminal And Self Check' });
    expect(
      (
        await request(app)
          .post(`/api/rides/${activeId}/accept`)
          .set('Authorization', `Bearer ${driverCToken}`)
      ).status,
    ).toBe(200);

    // Double accept by same driver -> 409 CONFLICT_RIDE_ALREADY_ACCEPTED, no extra history
    const selfDoubleAccept = await request(app)
      .post(`/api/rides/${activeId}/accept`)
      .set('Authorization', `Bearer ${driverCToken}`);
    expect(selfDoubleAccept.status).toBe(409);
    expect(selfDoubleAccept.body.error.code).toBe('CONFLICT_RIDE_ALREADY_ACCEPTED');

    expect(
      (
        await request(app)
          .patch(`/api/rides/${activeId}/status`)
          .set('Authorization', `Bearer ${driverCToken}`)
          .send({ status: RideStatus.DRIVER_ARRIVING })
      ).status,
    ).toBe(200);

    // Self-transition and skip rejected with 409
    expect(
      (
        await request(app)
          .patch(`/api/rides/${activeId}/status`)
          .set('Authorization', `Bearer ${driverCToken}`)
          .send({ status: RideStatus.DRIVER_ARRIVING })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/rides/${activeId}/status`)
          .set('Authorization', `Bearer ${driverCToken}`)
          .send({ status: RideStatus.COMPLETED })
      ).status,
    ).toBe(409);

    expect(
      (
        await request(app)
          .patch(`/api/rides/${activeId}/status`)
          .set('Authorization', `Bearer ${driverCToken}`)
          .send({ status: RideStatus.STARTED })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/rides/${activeId}/status`)
          .set('Authorization', `Bearer ${driverCToken}`)
          .send({ status: RideStatus.COMPLETED })
      ).status,
    ).toBe(200);

    // Completed ride cannot be re-accepted, re-transitioned, or cancelled
    expect(
      (
        await request(app)
          .post(`/api/rides/${activeId}/accept`)
          .set('Authorization', `Bearer ${driverCToken}`)
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/rides/${activeId}/status`)
          .set('Authorization', `Bearer ${driverCToken}`)
          .send({ status: RideStatus.STARTED })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .post(`/api/rides/${activeId}/cancel`)
          .set('Authorization', `Bearer ${customerAToken}`)
      ).status,
    ).toBe(409);

    const completedHistory = await prisma.rideStatusHistory.findMany({
      where: { rideId: activeId },
    });
    expect(completedHistory).toHaveLength(5);
  });

  it('serializes concurrent accept (3 drivers) and leaves losing rides with zero extra history', async () => {
    const rideId = await createRide(customerAToken, {
      pickup: 'Three Driver Race',
    });

    const results = await Promise.all([
      request(app)
        .post(`/api/rides/${rideId}/accept`)
        .set('Authorization', `Bearer ${driverAToken}`),
      request(app)
        .post(`/api/rides/${rideId}/accept`)
        .set('Authorization', `Bearer ${driverBToken}`),
      request(app)
        .post(`/api/rides/${rideId}/accept`)
        .set('Authorization', `Bearer ${driverCToken}`),
    ]);

    const winners = results.filter((r) => r.status === 200);
    const losers = results.filter((r) => r.status === 409);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(2);

    const winnerDriverId = winners[0]?.body.data.ride.driverId as string;
    const dbRide = await prisma.ride.findUniqueOrThrow({ where: { id: rideId } });
    expect(dbRide.status).toBe(RideStatus.ACCEPTED);
    expect(dbRide.driverId).toBe(winnerDriverId);

    const historyRows = await prisma.rideStatusHistory.findMany({
      where: { rideId },
      orderBy: { timestamp: 'asc' },
    });
    expect(historyRows).toHaveLength(2);
    expect(historyRows[1]?.previousStatus).toBe(RideStatus.REQUESTED);
    expect(historyRows[1]?.newStatus).toBe(RideStatus.ACCEPTED);
    expect(historyRows[1]?.changedBy).toBe(winnerDriverId);

    // Concurrent cancel vs STARTED race on the accepted ride moved to DRIVER_ARRIVING
    const winnerToken =
      winnerDriverId === driverA.id
        ? driverAToken
        : winnerDriverId === driverB.id
          ? driverBToken
          : driverCToken;
    expect(
      (
        await request(app)
          .patch(`/api/rides/${rideId}/status`)
          .set('Authorization', `Bearer ${winnerToken}`)
          .send({ status: RideStatus.DRIVER_ARRIVING })
      ).status,
    ).toBe(200);

    const [cancelRes, startRes] = await Promise.all([
      request(app)
        .post(`/api/rides/${rideId}/cancel`)
        .set('Authorization', `Bearer ${customerAToken}`),
      request(app)
        .patch(`/api/rides/${rideId}/status`)
        .set('Authorization', `Bearer ${winnerToken}`)
        .send({ status: RideStatus.STARTED }),
    ]);

    expect([cancelRes.status, startRes.status].sort()).toEqual([200, 409]);

    const finalRide = await prisma.ride.findUniqueOrThrow({ where: { id: rideId } });
    const finalHistory = await prisma.rideStatusHistory.findMany({
      where: { rideId },
      orderBy: [{ timestamp: 'asc' }, { id: 'asc' }],
    });
    expect(finalHistory).toHaveLength(4);
    expect(finalHistory[3]?.previousStatus).toBe(RideStatus.DRIVER_ARRIVING);
    expect(finalHistory[3]?.newStatus).toBe(finalRide.status);

    // Clean up if STARTED won so driver is freed before revenue test
    if (finalRide.status === RideStatus.STARTED) {
      expect(
        (
          await request(app)
            .patch(`/api/rides/${rideId}/status`)
            .set('Authorization', `Bearer ${winnerToken}`)
            .send({ status: RideStatus.COMPLETED })
        ).status,
      ).toBe(200);
    }
  });
});

describe('Data integrity: transaction rollback, DB constraints, and revenue SQL', () => {
  it('rolls back ride creation and status updates when a transaction fails mid-flight', async () => {
    const markerPickup = `Rollback-${randomUUID()}`;
    const fakeChangedBy = randomUUID();

    // 1. Force FK error on history insert after ride insert inside createRideWithHistory
    await expect(
      prisma.$transaction(async (tx) => {
        const created = await tx.ride.create({
          data: {
            customerId: customerA.id,
            driverId: null,
            pickup: markerPickup,
            destination: 'Rollback Dest',
            estimatedDistance: new Prisma.Decimal('5.00'),
            estimatedFare: calculateEstimatedFare(5),
            status: RideStatus.REQUESTED,
            requestedAt: new Date(Date.now() + 60 * 60_000),
          },
          select: { id: true },
        });
        await tx.rideStatusHistory.create({
          data: {
            rideId: created.id,
            previousStatus: null,
            newStatus: RideStatus.REQUESTED,
            changedBy: fakeChangedBy,
          },
        });
      }),
    ).rejects.toThrow();

    expect(await prisma.ride.count({ where: { pickup: markerPickup } })).toBe(0);

    // 2. Force error after acceptRideAtomically inside a transaction
    const rideId = await createRide(customerAToken, { pickup: 'Rollback Accept Check' });
    await expect(
      prisma.$transaction(async (tx) => {
        const accepted = await ridesRepository.acceptRideAtomically(tx, rideId, driverA.id);
        expect(accepted).not.toBeNull();
        throw new Error('SIMULATED_MID_TX_FAILURE');
      }),
    ).rejects.toThrow('SIMULATED_MID_TX_FAILURE');

    const intactRide = await prisma.ride.findUniqueOrThrow({ where: { id: rideId } });
    expect(intactRide.status).toBe(RideStatus.REQUESTED);
    expect(intactRide.driverId).toBeNull();
    expect(await prisma.rideStatusHistory.count({ where: { rideId } })).toBe(1);
  });

  it('enforces PostgreSQL CHECK constraints against invalid raw writes', async () => {
    const rideId = await createRide(customerAToken, { pickup: 'Check Constraint Ride' });

    await expect(
      prisma.$executeRaw`UPDATE rides SET estimated_distance = -1 WHERE id = ${rideId}::uuid`,
    ).rejects.toThrow();
    await expect(
      prisma.$executeRaw`UPDATE rides SET status = 'ACCEPTED', driver_id = NULL WHERE id = ${rideId}::uuid`,
    ).rejects.toThrow();
    await expect(
      prisma.$executeRaw`
        INSERT INTO ride_status_history (id, ride_id, previous_status, new_status, changed_by)
        VALUES (${randomUUID()}::uuid, ${rideId}::uuid, 'REQUESTED', 'REQUESTED', ${customerA.id}::uuid)
      `,
    ).rejects.toThrow();
  });

  it('computes completed-ride revenue excluding cancelled and incomplete rides', async () => {
    // Use an isolated customer so calculations are exact and independent of seeded demo rides.
    const revCustomer = await users.createUser(UserRole.CUSTOMER, {
      name: 'Revenue Test Customer',
    });
    const revToken = await login(revCustomer);

    // 1. REQUESTED (10 km -> 200.00)
    await createRide(revToken, { estimatedDistance: 10 });

    // 2. CANCELLED (20 km -> 350.00)
    const cancelId = await createRide(revToken, { estimatedDistance: 20 });
    expect(
      (
        await request(app)
          .post(`/api/rides/${cancelId}/cancel`)
          .set('Authorization', `Bearer ${revToken}`)
      ).status,
    ).toBe(200);

    // 3. ACCEPTED (6 km -> 140.00, active/incomplete)
    const acceptedId = await createRide(revToken, { estimatedDistance: 6 });
    expect(
      (
        await request(app)
          .post(`/api/rides/${acceptedId}/accept`)
          .set('Authorization', `Bearer ${driverAToken}`)
      ).status,
    ).toBe(200);

    // 4. COMPLETED #1 (12.5 km -> 237.50)
    const comp1Id = await createRide(revToken, { estimatedDistance: 12.5 });
    expect(
      (
        await request(app)
          .post(`/api/rides/${comp1Id}/accept`)
          .set('Authorization', `Bearer ${driverBToken}`)
      ).status,
    ).toBe(200);
    for (const status of [RideStatus.DRIVER_ARRIVING, RideStatus.STARTED, RideStatus.COMPLETED]) {
      expect(
        (
          await request(app)
            .patch(`/api/rides/${comp1Id}/status`)
            .set('Authorization', `Bearer ${driverBToken}`)
            .send({ status })
        ).status,
      ).toBe(200);
    }

    // 5. COMPLETED #2 (4.2 km -> 113.00)
    const comp2Id = await createRide(revToken, { estimatedDistance: 4.2 });
    expect(
      (
        await request(app)
          .post(`/api/rides/${comp2Id}/accept`)
          .set('Authorization', `Bearer ${driverBToken}`)
      ).status,
    ).toBe(200);
    for (const status of [RideStatus.DRIVER_ARRIVING, RideStatus.STARTED, RideStatus.COMPLETED]) {
      expect(
        (
          await request(app)
            .patch(`/api/rides/${comp2Id}/status`)
            .set('Authorization', `Bearer ${driverBToken}`)
            .send({ status })
        ).status,
      ).toBe(200);
    }

    const agg = await prisma.ride.aggregate({
      where: {
        customerId: revCustomer.id,
        status: RideStatus.COMPLETED,
      },
      _sum: { estimatedFare: true },
      _count: { _all: true },
    });

    expect(agg._count._all).toBe(2);
    expect(Number((agg._sum.estimatedFare ?? new Prisma.Decimal(0)).toFixed(2))).toBe(350.5);
  });
});
