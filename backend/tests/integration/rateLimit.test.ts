import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectDatabase, env } from '../../src/config/index.js';
import { DEFAULT_LOGIN_RATE_LIMIT_MAX } from '../../src/middleware/index.js';
import { assertNoSensitiveFields } from '../setup.js';

afterAll(async () => {
  await disconnectDatabase();
});

describe('Login rate limiting', () => {
  it('enforces the default production login limit and returns a safe 429 envelope', async () => {
    const app = createApp();
    const fakeEmail = `ratelimit-${randomUUID()}@fleetflow.test`;

    for (let attempt = 1; attempt <= DEFAULT_LOGIN_RATE_LIMIT_MAX; attempt += 1) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: fakeEmail, password: 'invalid-password' });
      expect(res.status).toBe(401);
    }

    const blockedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: fakeEmail, password: 'invalid-password' });

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.success).toBe(false);
    expect(blockedRes.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(blockedRes.body.error.requestId).toBeTruthy();
    expect(blockedRes.headers['retry-after']).toBeDefined();
    assertNoSensitiveFields(blockedRes.text, [env.jwtSecret]);

    const spoofedIpRes = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.99')
      .send({ email: fakeEmail, password: 'invalid-password' });

    expect(spoofedIpRes.status).toBe(429);
    expect(spoofedIpRes.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('supports isolated custom threshold configuration without affecting other app instances', async () => {
    const strictApp = createApp({ loginRateLimit: { windowMs: 60_000, limit: 2 } });
    const fakeEmail = `ratelimit-custom-${randomUUID()}@fleetflow.test`;

    expect(
      (await request(strictApp).post('/api/auth/login').send({ email: fakeEmail, password: 'x' }))
        .status,
    ).toBe(401);
    expect(
      (await request(strictApp).post('/api/auth/login').send({ email: fakeEmail, password: 'x' }))
        .status,
    ).toBe(401);
    expect(
      (await request(strictApp).post('/api/auth/login').send({ email: fakeEmail, password: 'x' }))
        .status,
    ).toBe(429);
  });
});
