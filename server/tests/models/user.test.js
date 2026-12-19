import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { User } from '../../src/models/User.js';

describe('User', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('never includes passwordHash in JSON or object output', async () => {
    const user = await User.create({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      passwordHash: 'super-secret-hash',
    });

    expect(JSON.stringify(user)).not.toContain('super-secret-hash');
    expect(user.toObject()).not.toHaveProperty('passwordHash');
    expect(user.toJSON()).not.toHaveProperty('passwordHash');
  });
});
