import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { startTestDb, stopTestDb } from '../helpers/db.js';

describe('rate limiting on auth routes', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  it('allows up to max requests and rejects the next one with 429', async () => {
    const app = createApp({
      clientOrigin: 'http://localhost:5173',
      rateLimit: { windowMs: 60_000, max: 20 },
    });

    const body = { email: 'nobody@example.com', password: 'whatever' };

    for (let i = 0; i < 20; i += 1) {
      const res = await request(app).post('/api/auth/login').send(body);
      expect(res.status).not.toBe(429);
    }

    const res = await request(app).post('/api/auth/login').send(body);

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  async function loginStatuses(trustProxyHops, forwardedIps) {
    const app = createApp({
      clientOrigin: 'http://localhost:5173',
      rateLimit: { windowMs: 60_000, max: 1 },
      trustProxyHops,
    });
    const statuses = [];
    for (const ip of forwardedIps) {
      const res = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: 'nobody@example.com', password: 'whatever' });
      statuses.push(res.status);
    }
    return statuses;
  }

  it('counts visitors separately behind a trusted proxy', async () => {
    expect(await loginStatuses(1, ['1.1.1.1', '2.2.2.2', '1.1.1.1'])).toEqual([401, 401, 429]);
  });

  it('ignores a faked forwarded address when no proxy is trusted', async () => {
    expect(await loginStatuses(0, ['1.1.1.1', '2.2.2.2'])).toEqual([401, 429]);
  });
});
