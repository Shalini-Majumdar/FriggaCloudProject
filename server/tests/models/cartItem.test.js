import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { CartItem } from '../../src/models/CartItem.js';

describe('CartItem', () => {
  beforeAll(async () => {
    await startTestDb();
    await CartItem.init();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('rejects a duplicate cartId + productId combination', async () => {
    const cartId = new mongoose.Types.ObjectId();
    const productId = new mongoose.Types.ObjectId();
    const addedBy = new mongoose.Types.ObjectId();

    await CartItem.create({ cartId, productId, addedBy, quantity: 1 });

    await expect(
      CartItem.create({ cartId, productId, addedBy, quantity: 2 })
    ).rejects.toThrow(/duplicate key/i);
  });
});
