import { randomUUID } from 'node:crypto';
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
let customerBToken: string;
let driverAToken: string;
let driverBToken: string;
let adminToken: string;

function futureIso(offsetMinutes = 60): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function validRidePayload(overrides: Record<string, unknown> = {}) {
  return {
    pickup: 'Central Station Gate 1',
    destination: 'Innovation Park Tower A',
    estimatedDistance: 12.5,
    requestedAt: futureIso(120),
    notes: 'Meet near the west entrance.',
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

async function createRideAs(
  token: string,
  overrides: Record<string, unknown> = {},
  idempotencyKey?: string,
) {
  let req = request(app).post('/api/rides').set('Authorization', `Bearer ${token}`);
  if (idempotencyKey !== undefined) {
    req = req.set('Idempotency-Key', idempotencyKey);
  }
  return req.send(validRidePayload(overrides));
}

beforeAll(async () => {
  [customerA, customerB, driverA, driverB, admin] = await Promise.all([
    users.createUser(UserRole.CUSTOMER, { name: 'Ride Customer A' }),
    users.createUser(UserRole.CUSTOMER, { name: 'Ride Customer B' }),
    users.createUser(UserRole.DRIVER, { name: 'Ride Driver A' }),
    users.createUser(UserRole.DRIVER, { name: 'Ride Driver B' }),
    users.createUser(UserRole.ADMIN, { name: 'Ride Admin' }),
  ]);

  [customerAToken, customerBToken, driverAToken, driverBToken, adminToken] = await Promise.all([
    login(customerA),
    login(customerB),
    login(driverA),
    login(driverB),
    login(admin),
  ]);
});

afterAll(async () => {
  await users.cleanup();
  await disconnectDatabase();
});

describe('Authentication and role gates on /api/rides', () => {
  it('rejects unauthenticated requests to all six ride endpoints with 401', async () => {
    const id = randomUUID();
    const responses = await Promise.all([
      request(app).post('/api/rides').send(validRidePayload()),
      request(app).get('/api/rides'),
      request(app).get(`/api/rides/${id}`),
      request(app).post(`/api/rides/${id}/accept`),
      request(app).patch(`/api/rides/${id}/status`).send({ status: RideStatus.DRIVER_ARRIVING }),
      request(app).post(`/api/rides/${id}/cancel`),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });

  it('prevents non-customers from creating or cancelling and non-drivers from accepting or updating status', async () => {
    const rideRes = await createRideAs(customerAToken);
    expect(rideRes.status).toBe(201);
    const rideId = rideRes.body.data.ride.id as string;

    const driverCreate = await createRideAs(driverAToken);
    const adminCreate = await createRideAs(adminToken);
    const customerAccept = await request(app)
      .post(`/api/rides/${rideId}/accept`)
      .set('Authorization', `Bearer ${customerAToken}`);
    const adminAccept = await request(app)
      .post(`/api/rides/${rideId}/accept`)
      .set('Authorization', `Bearer ${adminToken}`);
    const customerStatus = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ status: RideStatus.DRIVER_ARRIVING });
    const driverCancel = await request(app)
      .post(`/api/rides/${rideId}/cancel`)
      .set('Authorization', `Bearer ${driverAToken}`);
    const adminCancel = await request(app)
      .post(`/api/rides/${rideId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);

    for (const res of [
      driverCreate,
      adminCreate,
      customerAccept,
      adminAccept,
      customerStatus,
      driverCancel,
      adminCancel,
    ]) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });
});

describe('POST /api/rides — creation, server fare, validation, and idempotency', () => {
  it('creates a valid booking with server-calculated fare and initial history row', async () => {
    const distance = 12.5;
    const expectedFare = Number(calculateEstimatedFare(distance).toFixed(2));
    const res = await createRideAs(customerAToken, { estimatedDistance: distance });

    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.success).toBe(true);
    expect(res.body.data.idempotentReplay).toBe(false);

    const ride = res.body.data.ride;
    expect(ride.customerId).toBe(customerA.id);
    expect(ride.driverId).toBeNull();
    expect(ride.status).toBe(RideStatus.REQUESTED);
    expect(ride.estimatedDistance).toBe(distance);
    expect(ride.estimatedFare).toBe(expectedFare);
    expect(ride.customer).toEqual({ id: customerA.id, name: customerA.name });
    expect(ride.customer.email).toBeUndefined();
    expect(ride.driver).toBeNull();
    assertNoSensitiveFields(res.text, [env.jwtSecret]);

    const history = await prisma.rideStatusHistory.findMany({
      where: { rideId: ride.id },
      orderBy: { timestamp: 'asc' },
    });
    expect(history).toHaveLength(1);
    expect(history[0]?.previousStatus).toBeNull();
    expect(history[0]?.newStatus).toBe(RideStatus.REQUESTED);
    expect(history[0]?.changedBy).toBe(customerA.id);
  });

  it('rejects missing fields, invalid values, past dates, and client-supplied fare/role/id fields', async () => {
    const badPayloads = [
      {},
      validRidePayload({ pickup: 'ab' }),
      validRidePayload({ destination: 'Central Station Gate 1' }),
      validRidePayload({ estimatedDistance: 0 }),
      validRidePayload({ estimatedDistance: -3 }),
      validRidePayload({ estimatedDistance: 12.345 }),
      validRidePayload({ estimatedDistance: 1001 }),
      validRidePayload({ requestedAt: '2026-12-22T10:00:00' }),
      validRidePayload({ requestedAt: new Date(Date.now() - 10 * 60_000).toISOString() }),
      validRidePayload({ notes: 'n'.repeat(501) }),
      validRidePayload({ estimatedFare: 1 }),
      validRidePayload({ status: RideStatus.COMPLETED }),
      validRidePayload({ customerId: customerB.id }),
      validRidePayload({ driverId: driverA.id }),
    ];

    for (const payload of badPayloads) {
      const res = await request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const badHeaderRes = await createRideAs(customerAToken, {}, 'bad key with spaces!');
    expect(badHeaderRes.status).toBe(400);
    expect(badHeaderRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('deduplicates sequential and concurrent retries with the same Idempotency-Key', async () => {
    const key = `idem-${randomUUID()}`;
    const payload = validRidePayload({ pickup: 'Harbor Pier 4', destination: 'Airport T2' });

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${customerAToken}`)
        .set('Idempotency-Key', key)
        .send(payload),
      request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${customerAToken}`)
        .set('Idempotency-Key', key)
        .send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 201]);
    expect(r1.body.data.ride.id).toBe(r2.body.data.ride.id);

    const replayRes = await request(app)
      .post('/api/rides')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('Idempotency-Key', key)
      .send(payload);
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.data.idempotentReplay).toBe(true);
    expect(replayRes.body.data.ride.id).toBe(r1.body.data.ride.id);

    const countInDb = await prisma.ride.count({
      where: { customerId: customerA.id, idempotencyKey: key },
    });
    expect(countInDb).toBe(1);

    const mismatchRes = await request(app)
      .post('/api/rides')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('Idempotency-Key', key)
      .send({ ...payload, estimatedDistance: 99 });
    expect(mismatchRes.status).toBe(409);
    expect(mismatchRes.body.error.code).toBe('CONFLICT_IDEMPOTENCY_KEY_REUSED');
  });

  it('rejects concurrent and sequential mismatched idempotency key reuse with 409 without creating extra rides', async () => {
    const key = `idem-mismatch-${randomUUID()}`;
    const originalPayload = validRidePayload({
      pickup: 'Metro Central North',
      destination: 'Airport Terminal 1',
      estimatedDistance: 10.5,
    });
    const mismatchedPayload = {
      ...originalPayload,
      estimatedDistance: 22.0,
    };

    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${customerAToken}`)
        .set('Idempotency-Key', key)
        .send(originalPayload),
      request(app)
        .post('/api/rides')
        .set('Authorization', `Bearer ${customerAToken}`)
        .set('Idempotency-Key', key)
        .send(mismatchedPayload),
    ]);

    const sortedStatuses = [resA.status, resB.status].sort();
    expect(sortedStatuses).toEqual([201, 409]);

    const conflictRes = resA.status === 409 ? resA : resB;
    const winnerRes = resA.status === 201 ? resA : resB;
    expect(conflictRes.body.error.code).toBe('CONFLICT_IDEMPOTENCY_KEY_REUSED');

    const followUpMismatch = await request(app)
      .post('/api/rides')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('Idempotency-Key', key)
      .send({
        ...(winnerRes.body.data.ride.estimatedDistance === 10.5
          ? mismatchedPayload
          : originalPayload),
      });
    expect(followUpMismatch.status).toBe(409);
    expect(followUpMismatch.body.error.code).toBe('CONFLICT_IDEMPOTENCY_KEY_REUSED');

    const persistedCount = await prisma.ride.count({
      where: { customerId: customerA.id, idempotencyKey: key },
    });
    expect(persistedCount).toBe(1);
  });
});

describe('GET /api/rides and GET /api/rides/:id — scoping, filters, and ownership', () => {
  it('enforces customer isolation, driver queue scoping, admin filters, and email minimization', async () => {
    const rideARes = await createRideAs(customerAToken, {
      pickup: 'Scope Customer A Pickup',
      requestedAt: '2027-06-15T23:59:59.000Z',
    });
    const rideBRes = await createRideAs(customerBToken, {
      pickup: 'Scope Customer B Pickup',
      requestedAt: '2027-06-16T00:00:00.000Z',
    });
    const rideAId = rideARes.body.data.ride.id as string;
    const rideBId = rideBRes.body.data.ride.id as string;

    // Customer A list contains own ride, never Customer B's
    const custAList = await request(app)
      .get('/api/rides')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(custAList.status).toBe(200);
    const custAIds = (custAList.body.data.rides as Array<{ id: string }>).map((r) => r.id);
    expect(custAIds).toContain(rideAId);
    expect(custAIds).not.toContain(rideBId);

    // Customer B cannot read Customer A's ride detail
    const crossCustomerGet = await request(app)
      .get(`/api/rides/${rideAId}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    expect(crossCustomerGet.status).toBe(403);

    // Non-admin restricted query params rejected with 403
    const custFilter = await request(app)
      .get(`/api/rides?customerId=${customerB.id}`)
      .set('Authorization', `Bearer ${customerAToken}`);
    const drvFilter = await request(app)
      .get(`/api/rides?driverId=${driverA.id}`)
      .set('Authorization', `Bearer ${driverAToken}`);
    expect(custFilter.status).toBe(403);
    expect(drvFilter.status).toBe(403);

    // Driver available queue sees REQUESTED rides and rejects invalid status combo
    const drvAvail = await request(app)
      .get('/api/rides?scope=available')
      .set('Authorization', `Bearer ${driverAToken}`);
    expect(drvAvail.status).toBe(200);
    const availIds = (drvAvail.body.data.rides as Array<{ id: string }>).map((r) => r.id);
    expect(availIds).toContain(rideAId);

    const drvBadCombo = await request(app)
      .get('/api/rides?scope=available&status=COMPLETED')
      .set('Authorization', `Bearer ${driverAToken}`);
    expect(drvBadCombo.status).toBe(400);

    // Driver can inspect unassigned REQUESTED ride detail (without customer email)
    const drvAvailDetail = await request(app)
      .get(`/api/rides/${rideAId}`)
      .set('Authorization', `Bearer ${driverAToken}`);
    expect(drvAvailDetail.status).toBe(200);
    expect(drvAvailDetail.body.data.ride.customer.email).toBeUndefined();

    // Admin sees both rides with emails and half-open UTC date range works
    const adminDateFilter = await request(app)
      .get(`/api/rides?dateFrom=2027-06-15&dateTo=2027-06-15&customerId=${customerA.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDateFilter.status).toBe(200);
    expect(adminDateFilter.body.data.total).toBe(1);
    expect(adminDateFilter.body.data.rides[0].id).toBe(rideAId);
    expect(adminDateFilter.body.data.rides[0].customer.email).toBe(customerA.email);

    const badDateRange = await request(app)
      .get('/api/rides?dateFrom=2027-06-20&dateTo=2027-06-15')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badDateRange.status).toBe(400);

    const invalidDate = await request(app)
      .get('/api/rides?dateFrom=2027-02-31')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidDate.status).toBe(400);

    const invalidUuid = await request(app)
      .get('/api/rides/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidUuid.status).toBe(400);

    const missingRide = await request(app)
      .get(`/api/rides/${randomUUID()}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingRide.status).toBe(404);
  });
});

describe('Concurrency, lifecycle transitions, ownership, and cancellation', () => {
  it('allows exactly one driver to accept the same ride concurrently', async () => {
    const rideRes = await createRideAs(customerAToken, { pickup: 'Race Pickup 1' });
    const rideId = rideRes.body.data.ride.id as string;

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/rides/${rideId}/accept`)
        .set('Authorization', `Bearer ${driverAToken}`),
      request(app)
        .post(`/api/rides/${rideId}/accept`)
        .set('Authorization', `Bearer ${driverBToken}`),
    ]);

    const sortedStatuses = [resA.status, resB.status].sort();
    expect(sortedStatuses).toEqual([200, 409]);

    const winnerRes = resA.status === 200 ? resA : resB;
    const loserRes = resA.status === 409 ? resA : resB;
    expect(loserRes.body.error.code).toBe('CONFLICT_RIDE_NOT_AVAILABLE');

    const winnerId = winnerRes.body.data.ride.driverId as string;
    const otherToken = winnerId === driverA.id ? driverBToken : driverAToken;

    // Loser driver cannot read or mutate winner's assigned ride
    const crossDriverGet = await request(app)
      .get(`/api/rides/${rideId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    const crossDriverPatch = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ status: RideStatus.DRIVER_ARRIVING });
    expect(crossDriverGet.status).toBe(403);
    expect(crossDriverPatch.status).toBe(403);

    // Exactly one ACCEPTED history row exists
    const acceptedHistory = await prisma.rideStatusHistory.findMany({
      where: { rideId, newStatus: RideStatus.ACCEPTED },
    });
    expect(acceptedHistory).toHaveLength(1);
    expect(acceptedHistory[0]?.changedBy).toBe(winnerId);

    // Clean up active ride by completing valid lifecycle step-by-step
    const winnerToken = winnerId === driverA.id ? driverAToken : driverBToken;

    // Invalid skips and backward moves rejected
    const skipToCompleted = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: RideStatus.COMPLETED });
    const badEnumAccepted = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: RideStatus.ACCEPTED });
    expect(skipToCompleted.status).toBe(409);
    expect(skipToCompleted.body.error.code).toBe('CONFLICT_INVALID_TRANSITION');
    expect(badEnumAccepted.status).toBe(400);

    // Valid progression: ACCEPTED -> DRIVER_ARRIVING -> STARTED -> COMPLETED
    const arriving = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: RideStatus.DRIVER_ARRIVING });
    expect(arriving.status).toBe(200);
    expect(arriving.body.data.ride.status).toBe(RideStatus.DRIVER_ARRIVING);

    const started = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: RideStatus.STARTED });
    expect(started.status).toBe(200);
    expect(started.body.data.ride.status).toBe(RideStatus.STARTED);

    // Cancel after STARTED must fail with 409
    const lateCancel = await request(app)
      .post(`/api/rides/${rideId}/cancel`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(lateCancel.status).toBe(409);
    expect(lateCancel.body.error.code).toBe('CONFLICT_CANNOT_CANCEL');

    // Backward move rejected
    const backward = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: RideStatus.DRIVER_ARRIVING });
    expect(backward.status).toBe(409);

    const completed = await request(app)
      .patch(`/api/rides/${rideId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: RideStatus.COMPLETED });
    expect(completed.status).toBe(200);
    expect(completed.body.data.ride.status).toBe(RideStatus.COMPLETED);

    // Terminal state cannot be cancelled or re-transitioned
    const cancelCompleted = await request(app)
      .post(`/api/rides/${rideId}/cancel`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(cancelCompleted.status).toBe(409);

    // Verify full chronological status history (5 rows)
    const detail = await request(app)
      .get(`/api/rides/${rideId}`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(detail.status).toBe(200);
    const transitions = (
      detail.body.data.statusHistory as Array<{
        previousStatus: RideStatus | null;
        newStatus: RideStatus;
      }>
    ).map((h) => [h.previousStatus, h.newStatus]);
    expect(transitions).toEqual([
      [null, RideStatus.REQUESTED],
      [RideStatus.REQUESTED, RideStatus.ACCEPTED],
      [RideStatus.ACCEPTED, RideStatus.DRIVER_ARRIVING],
      [RideStatus.DRIVER_ARRIVING, RideStatus.STARTED],
      [RideStatus.STARTED, RideStatus.COMPLETED],
    ]);
  });

  it('prevents a single driver from accepting two different rides simultaneously', async () => {
    const ride1 = (await createRideAs(customerAToken, { pickup: 'Multi Race 1' })).body.data.ride
      .id as string;
    const ride2 = (await createRideAs(customerBToken, { pickup: 'Multi Race 2' })).body.data.ride
      .id as string;

    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/rides/${ride1}/accept`)
        .set('Authorization', `Bearer ${driverAToken}`),
      request(app)
        .post(`/api/rides/${ride2}/accept`)
        .set('Authorization', `Bearer ${driverAToken}`),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const rejected = r1.status === 409 ? r1 : r2;
    expect(rejected.body.error.code).toBe('CONFLICT_DRIVER_HAS_ACTIVE_RIDE');

    // Cancel the accepted ride to verify driver is immediately freed and cannot be cancelled by wrong customer
    const acceptedId = r1.status === 200 ? ride1 : ride2;
    const ownerToken = acceptedId === ride1 ? customerAToken : customerBToken;
    const otherOwnerToken = acceptedId === ride1 ? customerBToken : customerAToken;

    const wrongOwnerCancel = await request(app)
      .post(`/api/rides/${acceptedId}/cancel`)
      .set('Authorization', `Bearer ${otherOwnerToken}`);
    expect(wrongOwnerCancel.status).toBe(403);

    const cancelOk = await request(app)
      .post(`/api/rides/${acceptedId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(cancelOk.status).toBe(200);
    expect(cancelOk.body.data.ride.status).toBe(RideStatus.CANCELLED);
    // Driver attribution preserved for audit
    expect(cancelOk.body.data.ride.driverId).toBe(driverA.id);

    // Driver A can immediately accept the other ride now
    const unacceptedId = r1.status === 200 ? ride2 : ride1;
    const nextAccept = await request(app)
      .post(`/api/rides/${unacceptedId}/accept`)
      .set('Authorization', `Bearer ${driverAToken}`);
    expect(nextAccept.status).toBe(200);

    // Duplicate cancel on already-cancelled ride returns 409
    const doubleCancel = await request(app)
      .post(`/api/rides/${acceptedId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(doubleCancel.status).toBe(409);
  });

  it('allows customer cancellation in REQUESTED and DRIVER_ARRIVING states', async () => {
    const reqRideId = (await createRideAs(customerAToken, { pickup: 'Cancel Requested' })).body.data
      .ride.id as string;
    const cancelReq = await request(app)
      .post(`/api/rides/${reqRideId}/cancel`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(cancelReq.status).toBe(200);
    expect(cancelReq.body.data.ride.status).toBe(RideStatus.CANCELLED);

    const arrivingRideId = (await createRideAs(customerAToken, { pickup: 'Cancel Arriving' })).body
      .data.ride.id as string;
    expect(
      (
        await request(app)
          .post(`/api/rides/${arrivingRideId}/accept`)
          .set('Authorization', `Bearer ${driverBToken}`)
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/rides/${arrivingRideId}/status`)
          .set('Authorization', `Bearer ${driverBToken}`)
          .send({ status: RideStatus.DRIVER_ARRIVING })
      ).status,
    ).toBe(200);

    const cancelArriving = await request(app)
      .post(`/api/rides/${arrivingRideId}/cancel`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(cancelArriving.status).toBe(200);
    expect(cancelArriving.body.data.ride.status).toBe(RideStatus.CANCELLED);
  });
});
