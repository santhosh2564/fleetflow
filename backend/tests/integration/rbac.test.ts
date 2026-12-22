import { UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { disconnectDatabase, env, prisma } from '../../src/config/index.js';
import {
  assertNoSensitiveFields,
  createRbacTestApp,
  type IsolatedTestUser,
  TestUserRegistry,
} from '../setup.js';

const app = createRbacTestApp();
const users = new TestUserRegistry();

let customerToken: string;
let driverToken: string;
let adminToken: string;

async function loginAndGetToken(user: IsolatedTestUser): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: user.email, password: user.password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

beforeAll(async () => {
  const [customer, driver, admin] = await Promise.all([
    users.createUser(UserRole.CUSTOMER, { name: 'RBAC Customer' }),
    users.createUser(UserRole.DRIVER, { name: 'RBAC Driver' }),
    users.createUser(UserRole.ADMIN, { name: 'RBAC Admin' }),
  ]);

  [customerToken, driverToken, adminToken] = await Promise.all([
    loginAndGetToken(customer),
    loginAndGetToken(driver),
    loginAndGetToken(admin),
  ]);
});

afterAll(async () => {
  await users.cleanup();
  await disconnectDatabase();
});

describe('RBAC authorization middleware', () => {
  it('rejects unauthenticated access to role-protected routes with 401', async () => {
    const [custRes, drvRes, admRes] = await Promise.all([
      request(app).get('/api/__test__/customer'),
      request(app).get('/api/__test__/driver'),
      request(app).get('/api/__test__/admin'),
    ]);

    expect(custRes.status).toBe(401);
    expect(drvRes.status).toBe(401);
    expect(admRes.status).toBe(401);
  });

  it('prevents CUSTOMER from accessing DRIVER-only and ADMIN-only routes', async () => {
    const allowed = await request(app)
      .get('/api/__test__/customer')
      .set('Authorization', `Bearer ${customerToken}`);
    const driverRes = await request(app)
      .get('/api/__test__/driver')
      .set('Authorization', `Bearer ${customerToken}`);
    const adminRes = await request(app)
      .get('/api/__test__/admin')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(allowed.status).toBe(200);
    expect(driverRes.status).toBe(403);
    expect(adminRes.status).toBe(403);
    expect(driverRes.body.error.code).toBe('FORBIDDEN');
    expect(adminRes.body.error.code).toBe('FORBIDDEN');
    assertNoSensitiveFields(adminRes.text, [env.jwtSecret]);
  });

  it('prevents DRIVER from accessing CUSTOMER-only and ADMIN-only routes', async () => {
    const allowed = await request(app)
      .get('/api/__test__/driver')
      .set('Authorization', `Bearer ${driverToken}`);
    const customerRes = await request(app)
      .get('/api/__test__/customer')
      .set('Authorization', `Bearer ${driverToken}`);
    const adminRes = await request(app)
      .get('/api/__test__/admin')
      .set('Authorization', `Bearer ${driverToken}`);

    expect(allowed.status).toBe(200);
    expect(customerRes.status).toBe(403);
    expect(adminRes.status).toBe(403);
  });

  it('allows ADMIN on ADMIN-only routes and denies explicit non-admin routes', async () => {
    const allowed = await request(app)
      .get('/api/__test__/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    const customerRes = await request(app)
      .get('/api/__test__/customer')
      .set('Authorization', `Bearer ${adminToken}`);
    const driverRes = await request(app)
      .get('/api/__test__/driver')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(allowed.status).toBe(200);
    expect(allowed.body.data.user.role).toBe(UserRole.ADMIN);
    expect(customerRes.status).toBe(403);
    expect(driverRes.status).toBe(403);
  });

  it('ignores frontend-supplied role headers, query params, and body fields', async () => {
    const res = await request(app)
      .post('/api/__test__/admin-action?role=ADMIN')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('X-User-Role', 'ADMIN')
      .set('X-Role', 'ADMIN')
      .send({ role: 'ADMIN', user: { role: 'ADMIN' } });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it('immediately revokes admin route access if the user role is downgraded in PostgreSQL', async () => {
    const tempAdmin = await users.createUser(UserRole.ADMIN, { name: 'Downgraded Admin' });
    const token = await loginAndGetToken(tempAdmin);

    const beforeRes = await request(app)
      .get('/api/__test__/admin')
      .set('Authorization', `Bearer ${token}`);
    expect(beforeRes.status).toBe(200);

    await prisma.user.update({
      where: { id: tempAdmin.id },
      data: { role: UserRole.CUSTOMER },
    });

    const afterRes = await request(app)
      .get('/api/__test__/admin')
      .set('Authorization', `Bearer ${token}`);
    expect(afterRes.status).toBe(403);
    expect(afterRes.body.error.code).toBe('FORBIDDEN');
  });

  it('fails closed when authorize() receives no allowed roles', async () => {
    const res = await request(app)
      .get('/api/__test__/deny-all')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
