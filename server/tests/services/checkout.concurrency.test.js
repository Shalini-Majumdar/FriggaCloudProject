import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { Cart } from '../../src/models/Cart.js';
import { CartItem } from '../../src/models/CartItem.js';
import { Product } from '../../src/models/Product.js';
import { User } from '../../src/models/User.js';
import { Order } from '../../src/models/Order.js';
import { checkout, payOrder } from '../../src/services/checkout.service.js';

async function createUser(suffix) {
  return User.create({
    name: `Checkout User ${suffix}`,
    email: `checkout${suffix}@example.com`,
    passwordHash: 'not-used-in-these-tests',
  });
}

async function createCartWithApprovedItem(owner, product, quantity) {
  const cart = await Cart.create({
    name: 'Checkout cart',
    ownerId: owner._id,
    members: [{ userId: owner._id, role: 'owner' }],
  });
  await CartItem.create({
    cartId: cart._id,
    productId: product._id,
    addedBy: owner._id,
    quantity,
    status: 'approved',
  });
  return cart;
}

describe('checkout concurrency', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('two simultaneous checkouts on the same cart: one succeeds, the other gets 409 CART_LOCKED', async () => {
    const owner = await createUser('lock1');
    const product = await Product.create({
      name: 'Rice',
      category: 'pantry',
      pricePaise: 5000,
      stock: 100,
    });
    const cart = await createCartWithApprovedItem(owner, product, 2);

    const results = await Promise.allSettled([
      checkout(cart, owner._id, { expectedVersion: cart.version, idempotencyKey: 'key-a' }),
      checkout(cart, owner._id, { expectedVersion: cart.version, idempotencyKey: 'key-b' }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.code).toBe('CART_LOCKED');
  });

  it('two carts buying the last unit of the same product: one succeeds, the other 409 OUT_OF_STOCK, stock ends at 0', async () => {
    const owner1 = await createUser('stock1');
    const owner2 = await createUser('stock2');
    const product = await Product.create({
      name: 'Limited Edition Tea',
      category: 'beverages',
      pricePaise: 10000,
      stock: 1,
    });
    const cartA = await createCartWithApprovedItem(owner1, product, 1);
    const cartB = await createCartWithApprovedItem(owner2, product, 1);

    const results = await Promise.allSettled([
      checkout(cartA, owner1._id, { expectedVersion: cartA.version, idempotencyKey: 'key-a2' }),
      checkout(cartB, owner2._id, { expectedVersion: cartB.version, idempotencyKey: 'key-b2' }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.code).toBe('OUT_OF_STOCK');

    const finalProduct = await Product.findById(product._id);
    expect(finalProduct.stock).toBe(0);
  });

  it('the same idempotencyKey sent twice returns the same order, only one document created', async () => {
    const owner = await createUser('idem1');
    const product = await Product.create({
      name: 'Beans',
      category: 'pantry',
      pricePaise: 3000,
      stock: 50,
    });
    const cart = await createCartWithApprovedItem(owner, product, 2);

    const first = await checkout(cart, owner._id, {
      expectedVersion: cart.version,
      idempotencyKey: 'repeat-key',
    });
    const second = await checkout(cart, owner._id, {
      expectedVersion: cart.version,
      idempotencyKey: 'repeat-key',
    });

    expect(String(second._id)).toBe(String(first._id));
    expect(await Order.countDocuments({ idempotencyKey: 'repeat-key' })).toBe(1);
  });

  it('a failed payment restores stock and unlocks the cart', async () => {
    const owner = await createUser('fail1');
    const product = await Product.create({
      name: 'Milk',
      category: 'dairy',
      pricePaise: 6000,
      stock: 10,
    });
    const cart = await createCartWithApprovedItem(owner, product, 3);

    const order = await checkout(cart, owner._id, {
      expectedVersion: cart.version,
      idempotencyKey: 'fail-key',
    });

    expect((await Product.findById(product._id)).stock).toBe(7);

    const paidOrder = await payOrder(order._id, owner._id, { outcome: 'failure' });

    expect(paidOrder.status).toBe('failed');
    expect((await Product.findById(product._id)).stock).toBe(10);

    const finalCart = await Cart.findById(cart._id);
    expect(finalCart.status).toBe('open');
    expect(finalCart.checkoutLock).toBeFalsy();
  });

  it('an expired lock can be taken over: the stale order fails and its stock is restored before the new decrement', async () => {
    const owner = await createUser('expired1');
    const product = await Product.create({
      name: 'Oats',
      category: 'pantry',
      pricePaise: 4000,
      stock: 10,
    });
    const cart = await createCartWithApprovedItem(owner, product, 3);

    const staleOrder = await checkout(cart, owner._id, {
      expectedVersion: cart.version,
      idempotencyKey: 'stale-key',
    });

    expect((await Product.findById(product._id)).stock).toBe(7);

    await Cart.updateOne(
      { _id: cart._id },
      { $set: { 'checkoutLock.expiresAt': new Date(Date.now() - 1000) } }
    );

    const freshCart = await Cart.findById(cart._id);
    const newOrder = await checkout(freshCart, owner._id, {
      expectedVersion: freshCart.version,
      idempotencyKey: 'fresh-key',
    });

    expect(String(newOrder._id)).not.toBe(String(staleOrder._id));

    const finalStaleOrder = await Order.findById(staleOrder._id);
    expect(finalStaleOrder.status).toBe('failed');

    // stock: restored to 10 by the takeover, then re-decremented by 3 for
    // the new order -> 7, never double-decremented to 4.
    expect((await Product.findById(product._id)).stock).toBe(7);
  });

  it("a later price change doesn't alter a stored order's unit price", async () => {
    const owner = await createUser('price1');
    const product = await Product.create({
      name: 'Coffee',
      category: 'beverages',
      pricePaise: 20000,
      stock: 10,
    });
    const cart = await createCartWithApprovedItem(owner, product, 1);

    const order = await checkout(cart, owner._id, {
      expectedVersion: cart.version,
      idempotencyKey: 'price-key',
    });
    expect(order.items[0].unitPricePaise).toBe(20000);

    await Product.updateOne({ _id: product._id }, { $set: { pricePaise: 50000 } });

    const reloadedOrder = await Order.findById(order._id);
    expect(reloadedOrder.items[0].unitPricePaise).toBe(20000);
  });
});
