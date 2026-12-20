import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

async function register(name, email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password: 'password123' });
  return res.body.data.token;
}

describe('GET /api/users', () => {
  let token;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    token = await register('Asha', 'asha@example.com');
    await register('Sohini', 'first@example.com');
    await register('Priya', 'sohan@example.com');
    await register('Ben', 'ben@example.com');
  });

  function search(term) {
    return request(app)
      .get('/api/users')
      .query({ search: term })
      .set({ Authorization: `Bearer ${token}` });
  }

  it('matches part of a name and returns only id, name and a masked email', async () => {
    const res = await search('SOH');

    expect(res.status).toBe(200);
    expect(res.body.data.users).toEqual([
      { _id: expect.any(String), name: 'Sohini', maskedEmail: 'f•••@example.com' },
    ]);
  });

  it('matches an email only when it is typed in full', async () => {
    const full = await search('Sohan@Example.com');
    expect(full.body.data.users.map((user) => user.name)).toEqual(['Priya']);

    const partial = await search('sohan@');
    expect(partial.body.data.users).toEqual([]);
  });

  it('never returns the caller', async () => {
    const res = await search('asha');
    expect(res.body.data.users).toEqual([]);
  });

  it('treats regex characters as plain text', async () => {
    const res = await search('.*');
    expect(res.status).toBe(200);
    expect(res.body.data.users).toEqual([]);
  });

  it('rejects an empty search', async () => {
    expect((await search(' ')).status).toBe(400);
  });

  it('requires authentication', async () => {
    expect((await request(app).get('/api/users?search=ben')).status).toBe(401);
  });
});
