import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { Cart } from '../../src/models/Cart.js';
import { CartItem } from '../../src/models/CartItem.js';
import { Product } from '../../src/models/Product.js';
import { User } from '../../src/models/User.js';
import { addItem, changeQuantity } from '../../src/services/cartItems.service.js';
import { AppError } from '../../src/utils/AppError.js';

async function createUser(suffix) {
  return User.create({ name: `User ${suffix}`, email: `svc${suffix}@example.com`, passwordHash: 'hash' });
}

async function incrementWithRetry(cartId, userId, itemId) {
  for (;;) {
    const freshCart = await Cart.findById(cartId);
    try {
      return await changeQuantity(freshCart, userId, itemId, {
        delta: 1,
        expectedVersion: freshCart.version,
      });
    } catch (err) {
      if (err instanceof AppError && err.code === 'CART_VERSION_CONFLICT') {
        continue;
      }
      throw err;
    }
  }
}

describe('cartItems service concurrency', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('50 parallel atomic increments (each retried on version conflict) raise quantity by exactly 50', async () => {
    const user = await createUser('a');
    const cart = await Cart.create({
      name: 'Groceries',
      ownerId: user._id,
      members: [{ userId: user._id, role: 'owner' }],
    });
    const product = await Product.create({
      name: 'Rice',
      category: 'pantry',
      pricePaise: 5000,
      stock: 100,
    });
    const item = await CartItem.create({
      cartId: cart._id,
      productId: product._id,
      addedBy: user._id,
      quantity: 1,
      status: 'approved',
    });

    await Promise.all(
      Array.from({ length: 50 }, () => incrementWithRetry(cart._id, user._id, item._id))
    );

    const finalItem = await CartItem.findById(item._id);
    expect(finalItem.quantity).toBe(51);
  }, 30000);

  it('10 parallel adds of the same product converge on exactly one CartItem document', async () => {
    const user = await createUser('b');
    const cart = await Cart.create({
      name: 'Groceries',
      ownerId: user._id,
      members: [{ userId: user._id, role: 'owner' }],
    });
    const product = await Product.create({
      name: 'Beans',
      category: 'pantry',
      pricePaise: 3000,
      stock: 100,
    });

    const attempts = Array.from({ length: 10 }, async () => {
      const freshCart = await Cart.findById(cart._id);
      return addItem(freshCart, user._id, {
        productId: product._id,
        quantity: 1,
        expectedVersion: freshCart.version,
      });
    });

    await Promise.allSettled(attempts);

    const count = await CartItem.countDocuments({ cartId: cart._id, productId: product._id });
    expect(count).toBe(1);
  }, 30000);

  // Documents the v1 (FastAPI) bug on purpose: read the document, mutate the
  // in-memory field, then save() — a classic read-modify-write race. Run in
  // parallel, this reliably loses updates, which is exactly why the real
  // service functions above use atomic $inc/$setOnInsert instead of this
  // pattern.
  it('a naive read-modify-write increment loses updates under concurrency (v1 bug, not app code)', async () => {
    const user = await createUser('c');
    const cart = await Cart.create({
      name: 'Groceries',
      ownerId: user._id,
      members: [{ userId: user._id, role: 'owner' }],
    });
    const product = await Product.create({
      name: 'Oats',
      category: 'pantry',
      pricePaise: 2000,
      stock: 100,
    });
    const item = await CartItem.create({
      cartId: cart._id,
      productId: product._id,
      addedBy: user._id,
      quantity: 1,
      status: 'approved',
    });

    async function naiveIncrement() {
      const doc = await CartItem.findById(item._id);
      await new Promise((resolve) => setTimeout(resolve, 5));
      doc.quantity += 1;
      await doc.save();
    }

    await Promise.all(Array.from({ length: 10 }, () => naiveIncrement()));

    const finalItem = await CartItem.findById(item._id);
    expect(finalItem.quantity).toBeLessThan(1 + 10);
  }, 30000);
});
