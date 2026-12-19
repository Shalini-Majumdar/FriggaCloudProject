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
});
