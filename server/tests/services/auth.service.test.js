import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { register } from '../../src/services/auth.service.js';
import { User } from '../../src/models/User.js';

describe('auth.service register', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('stores a real bcrypt hash, never the plain password', async () => {
    const plainPassword = 'correct-horse-battery';

    await register({
      name: 'Ada Lovelace',
      email: 'ada.service@example.com',
      password: plainPassword,
    });

    const stored = await User.findOne({ email: 'ada.service@example.com' }).select(
      '+passwordHash'
    );

    expect(stored.passwordHash.startsWith('$2')).toBe(true);
    expect(stored.passwordHash).not.toBe(plainPassword);
  });
});
