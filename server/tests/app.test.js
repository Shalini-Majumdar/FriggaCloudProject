import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

describe('GET /api/health', () => {
  it('returns the success envelope', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(['connected', 'disconnected']).toContain(res.body.data.db);
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
  });
});

describe('unknown route', () => {
  it('returns the 404 envelope', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
      },
    });
  });
});
