import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { Product } from '../../src/models/Product.js';
import { seedProducts } from '../../src/scripts/seed.js';

describe('seedProducts', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('leaves the same product count when run twice', async () => {
    await seedProducts();
    const firstCount = await Product.countDocuments();

    await seedProducts();
    const secondCount = await Product.countDocuments();

    expect(secondCount).toBe(firstCount);
    expect(firstCount).toBeGreaterThan(0);
  });
});
