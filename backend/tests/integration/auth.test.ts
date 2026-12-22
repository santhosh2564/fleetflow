import { randomBytes, randomUUID } from 'node:crypto';
import { UserRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectDatabase, env, prisma } from '../../src/config/index.js';
import { JWT_ALGORITHM } from '../../src/utils/index.js';
import { assertNoSensitiveFields, type IsolatedTestUser, TestUserRegistry } from '../setup.js';

const app = createApp({ loginRateLimit: { limit: 1000 } });
const users = new TestUserRegistry();

let customer: IsolatedTestUser;
let driver: IsolatedTestUser;
let admin: IsolatedTestUser;

beforeAll(async () => {
  [customer, driver, admin] = await Promise.all([
    users.createUser(UserRole.CUSTOMER, { name: 'Auth Test Customer' }),
    users.createUser(UserRole.DRIVER, { name: 'Auth Test Driver' }),
    users.createUser(UserRole.ADMIN, { name: 'Auth Test Admin' }),
  ]);
});

afterAll(async () => {
  await users.cleanup();
  await disconnectDatabase();
});

describe('POST /api/auth/login', () => {
  it.each([
    ['customer', () => customer],
    ['driver', () => driver],
    ['admin', () => admin],
  ])('logs in valid %s credentials and never returns passwordHash', async (_label, getUser) => {
    const target = getUser();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: target.email, password: target.password });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tokenType).toBe('Bearer');
    expect(typeof res.body.data.accessToken).toBe('string');
    expect(res.body.data.expiresIn).toBe(env.jwtExpiresIn);
    expect(typeof res.body.data.expiresInSeconds).toBe('number');
    expect(Number.isNaN(Date.parse(res.body.data.expiresAt))).toBe(false);
    expect(res.body.data.user).toEqual({
      id: target.id,
      name: target.name,
      email: target.email,
      role: target.role,
    });
    assertNoSensitiveFields(res.text, [env.jwtSecret, target.password]);
  });

  it('normalizes mixed-case and whitespace-padded email input', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: `  ${customer.email.toUpperCase()}  `,
        password: customer.password,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(customer.email);
  });

  it('rejects incorrect password with generic 401 message', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: customer.email, password: `wrong-${randomBytes(8).toString('hex')}` });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');
    assertNoSensitiveFields(res.text, [env.jwtSecret, customer.password]);
  });

  it('rejects unknown email with the same generic 401 message', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: `unknown-${randomUUID()}@fleetflow.test`,
        password: 'some-random-password',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it('rejects missing email with 400 validation error', async () => {
    const res = await request(app).post('/api/auth/login').send({ password: customer.password });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    assertNoSensitiveFields(res.text, [env.jwtSecret, customer.password]);
  });

  it('rejects invalid email format with 400 validation error', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: customer.password });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects missing password with 400 validation error', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: customer.email });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unexpected role field in login payload', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: customer.email, password: customer.password, role: 'ADMIN' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 on malformed JSON without leaking secrets or stack traces', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{invalid-json');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it('rejects empty body, missing body, non-string payloads, and oversized fields', async () => {
    const emptyBodyRes = await request(app).post('/api/auth/login').send({});
    const noBodyRes = await request(app).post('/api/auth/login');
    const objectInjectionRes = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: '' }, password: { $gt: '' } });
    const longEmailRes = await request(app)
      .post('/api/auth/login')
      .send({ email: `${'a'.repeat(245)}@example.com`, password: 'valid-password' });
    const longPasswordRes = await request(app)
      .post('/api/auth/login')
      .send({ email: customer.email, password: 'x'.repeat(129) });

    for (const res of [
      emptyBodyRes,
      noBodyRes,
      objectInjectionRes,
      longEmailRes,
      longPasswordRes,
    ]) {
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      assertNoSensitiveFields(res.text, [env.jwtSecret]);
    }
  });
});

describe('GET /api/auth/me and JWT authentication', () => {
  it('returns 401 when token is missing', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it.each([
    'Basic dXNlcjpwYXNz',
    'Bearer',
    'Bearer  double-space-token',
    'Bearer not a single token',
    'Bearer malformed-token-value',
  ])('returns 401 for malformed authorization header: %s', async (header) => {
    const res = await request(app).get('/api/auth/me').set('Authorization', header);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it('returns 401 for valid-signature tokens missing exp or not yet valid (nbf)', async () => {
    const missingExpToken = jwt.sign({ role: UserRole.CUSTOMER }, env.jwtSecret, {
      algorithm: JWT_ALGORITHM,
      subject: customer.id,
    });
    const futureNbfToken = jwt.sign({ role: UserRole.CUSTOMER }, env.jwtSecret, {
      algorithm: JWT_ALGORITHM,
      subject: customer.id,
      expiresIn: '1h',
      notBefore: '10m',
    });

    const missingExpRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${missingExpToken}`);
    const futureNbfRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${futureNbfToken}`);

    expect(missingExpRes.status).toBe(401);
    expect(missingExpRes.body.error.code).toBe('INVALID_TOKEN');
    expect(futureNbfRes.status).toBe(401);
    expect(futureNbfRes.body.error.code).toBe('INVALID_TOKEN');
  });

  it('returns 401 for token signed with wrong secret', async () => {
    const forgedToken = jwt.sign(
      { role: UserRole.ADMIN },
      'wrong-secret-key-that-is-at-least-32-bytes',
      {
        algorithm: JWT_ALGORITHM,
        subject: admin.id,
        expiresIn: '1h',
      },
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${forgedToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it('returns 401 for expired token', async () => {
    const now = Math.floor(Date.now() / 1000);
    const expiredToken = jwt.sign(
      { role: UserRole.CUSTOMER, iat: now - 120, exp: now - 60 },
      env.jwtSecret,
      { algorithm: JWT_ALGORITHM, subject: customer.id },
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
    assertNoSensitiveFields(res.text, [env.jwtSecret]);
  });

  it('resolves valid token to the matching database user without passwordHash', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: driver.email, password: driver.password });

    const token = loginRes.body.data.accessToken as string;
    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.user).toEqual({
      id: driver.id,
      name: driver.name,
      email: driver.email,
      role: driver.role,
    });
    assertNoSensitiveFields(meRes.text, [env.jwtSecret, driver.password]);
  });

  it('rejects a valid token once the user account is deleted from PostgreSQL', async () => {
    const ephemeral = await users.createUser(UserRole.CUSTOMER, { name: 'Deleted User Test' });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: ephemeral.email, password: ephemeral.password });

    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.accessToken as string;

    await users.deleteUserById(ephemeral.id);

    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(401);
    expect(meRes.body.success).toBe(false);
    expect(meRes.body.error.code).toBe('UNAUTHORIZED');
    assertNoSensitiveFields(meRes.text, [env.jwtSecret, ephemeral.password]);
  });

  it('uses authoritative database role instead of stale JWT role claim', async () => {
    const mutableUser = await users.createUser(UserRole.ADMIN, { name: 'Role Demoted Test' });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: mutableUser.email, password: mutableUser.password });

    const token = loginRes.body.data.accessToken as string;
    await prisma.user.update({
      where: { id: mutableUser.id },
      data: { role: UserRole.CUSTOMER },
    });

    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.role).toBe(UserRole.CUSTOMER);
  });
});

describe('POST /api/auth/logout and health preservation', () => {
  it('returns an honest stateless client logout contract', async () => {
    const res = await request(app).post('/api/auth/logout');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.serverRevoked).toBe(false);
  });

  it('preserves Sprint 1 GET /api/health endpoint', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('enforces CORS origin allowlist without reflecting disallowed origins', async () => {
    const allowedOrigin = env.corsOrigins[0] ?? 'http://localhost:5173';
    const disallowedOrigin = 'https://evil.example.com';

    const allowedRes = await request(app).get('/api/health').set('Origin', allowedOrigin);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(allowedRes.headers['access-control-allow-credentials']).toBeUndefined();
    expect(allowedRes.headers['access-control-expose-headers']).toContain('Retry-After');

    const deniedRes = await request(app).get('/api/health').set('Origin', disallowedOrigin);
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.body.error.code).toBe('CORS_ORIGIN_DENIED');
    expect(deniedRes.body.error.message).toBe('Origin is not allowed by CORS.');
    expect(deniedRes.text).not.toContain(disallowedOrigin);
    expect(deniedRes.headers['access-control-allow-origin']).toBeUndefined();

    const nullOriginRes = await request(app).get('/api/health').set('Origin', 'null');
    expect(nullOriginRes.status).toBe(403);
    expect(nullOriginRes.body.error.code).toBe('CORS_ORIGIN_DENIED');
  });
});
