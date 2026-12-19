import express from 'express';
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { AppError } from '../src/utils/AppError.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function buildTestApp() {
  const app = express();

  app.get('/app-error', () => {
    throw new AppError(403, 'FORBIDDEN', 'You cannot do that');
  });

  app.get('/unexpected-error', () => {
    throw new Error('something exploded');
  });

  app.use(errorHandler);

  return app;
}

describe('errorHandler', () => {
  it('returns the AppError status and code', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/app-error');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'You cannot do that',
      },
    });
  });

  it('returns 500 INTERNAL_ERROR with no stack trace for unexpected errors', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/unexpected-error');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\(.*:\d+:\d+\)/);
    expect(res.body.error).not.toHaveProperty('stack');
  });
});
