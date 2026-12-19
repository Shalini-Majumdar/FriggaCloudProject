import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { Product } from '../../src/models/Product.js';

describe('Product', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('rejects a non-integer pricePaise', async () => {
    await expect(
      Product.create({ name: 'Milk', category: 'dairy', pricePaise: 10.5, stock: 5 })
    ).rejects.toThrow();
  });

  it('rejects a negative stock', async () => {
    await expect(
      Product.create({ name: 'Milk', category: 'dairy', pricePaise: 100, stock: -1 })
    ).rejects.toThrow();
  });
});
