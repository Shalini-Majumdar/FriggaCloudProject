import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

const validUser = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'correct-horse',
};

describe('auth routes', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  describe('POST /api/auth/register', () => {
    it('registers a user and returns a user + token, no passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send(validUser);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(validUser.email);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user).not.toHaveProperty('passwordHash');
    });

    it('rejects a duplicate email with 409 EMAIL_TAKEN', async () => {
      await request(app).post('/api/auth/register').send(validUser);
      const res = await request(app).post('/api/auth/register').send(validUser);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_TAKEN');
    });

    it('rejects an invalid body with 400 VALIDATION_ERROR and details', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'A', email: 'not-an-email', password: 'short' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(validUser);
    });

    it('logs in with correct credentials and returns a token', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: validUser.email, password: validUser.password });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toEqual(expect.any(String));
    });

    it('rejects a wrong password with 401 INVALID_CREDENTIALS', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: validUser.email, password: 'wrong-password' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects an unknown email with the identical 401 INVALID_CREDENTIALS', async () => {
      const wrongPasswordRes = await request(app)
        .post('/api/auth/login')
        .send({ email: validUser.email, password: 'wrong-password' });

      const unknownEmailRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'wrong-password' });

      expect(unknownEmailRes.status).toBe(401);
      expect(unknownEmailRes.body).toEqual(wrongPasswordRes.body);
    });
  });

  describe('GET /api/auth/me', () => {
    it('rejects a request with no token with 401 UNAUTHENTICATED', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects a tampered token with 401 UNAUTHENTICATED', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(validUser);
      const { token } = registerRes.body.data;
      const tampered = jwt.sign(
        jwt.decode(token),
        'a-completely-different-secret-value-32chars'
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tampered}`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('returns the user for a valid token, with no passwordHash', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(validUser);
      const { token } = registerRes.body.data;

      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe(validUser.email);
      expect(res.body.data.user).not.toHaveProperty('passwordHash');
    });
  });
});
