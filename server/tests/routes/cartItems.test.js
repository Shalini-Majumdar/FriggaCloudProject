import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { Product } from '../../src/models/Product.js';
import { Activity } from '../../src/models/Activity.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

async function registerUser(suffix) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: `User ${suffix}`, email: `item-user${suffix}@example.com`, password: 'password123' });
  return { token: res.body.data.token, user: res.body.data.user };
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

describe('cart item routes', () => {
  let user1;
  let user2;
  let product;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    user1 = await registerUser(1);
    user2 = await registerUser(2);
    product = await Product.create({
      name: 'Rice',
      category: 'pantry',
      pricePaise: 5000,
      stock: 100,
    });
  });

  async function createCart(token) {
    const res = await request(app).post('/api/carts').set(auth(token)).send({ name: 'Groceries' });
    return res.body.data.cart;
  }

  async function addMemberToCart(cartId, version, email, ownerToken) {
    const res = await request(app)
      .post(`/api/carts/${cartId}/members`)
      .set(auth(ownerToken))
      .send({ email, expectedVersion: version });
    return res.body.data.cart;
  }

  describe('concurrency: 5 parallel requests with the same expectedVersion', () => {
    it('lets exactly 1 succeed, the other 4 get 409, and version rises by exactly 1', async () => {
      const cart = await createCart(user1.token);

      const addRes = await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 5, expectedVersion: cart.version });

      const itemId = addRes.body.data.items[0]._id;
      const versionBefore = addRes.body.data.version;

      const requests = Array.from({ length: 5 }, () =>
        request(app)
          .patch(`/api/carts/${cart._id}/items/${itemId}/quantity`)
          .set(auth(user1.token))
          .send({ delta: 1, expectedVersion: versionBefore })
      );

      const results = await Promise.all(requests);
      const succeeded = results.filter((r) => r.status === 200);
      const conflicted = results.filter((r) => r.status === 409);

      expect(succeeded).toHaveLength(1);
      expect(conflicted).toHaveLength(4);
      conflicted.forEach((r) => expect(r.body.error.code).toBe('CART_VERSION_CONFLICT'));

      const listRes = await request(app)
        .get(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token));
      expect(listRes.body.data.version).toBe(versionBefore + 1);
    });
  });

  describe('snapshot totals', () => {
    it('moves an item from the pending total to the approved total on approval', async () => {
      const cart = await createCart(user1.token);
      const shared = await addMemberToCart(
        cart._id,
        cart.version,
        'item-user2@example.com',
        user1.token
      );

      const addRes = await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 2, expectedVersion: shared.version });
      expect(addRes.body.data).toMatchObject({ approvedTotalPaise: 0, pendingTotalPaise: 10000 });

      const approveRes = await request(app)
        .post(`/api/carts/${cart._id}/items/${addRes.body.data.items[0]._id}/approve`)
        .set(auth(user2.token))
        .send({ expectedVersion: addRes.body.data.version });
      expect(approveRes.body.data).toMatchObject({
        approvedTotalPaise: 10000,
        pendingTotalPaise: 0,
      });
    });
  });

  describe('PATCH /api/carts/:cartId/items/:itemId/quantity', () => {
    it('rejects a decrement at quantity 1 with 400', async () => {
      const cart = await createCart(user1.token);
      const addRes = await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 1, expectedVersion: cart.version });

      const itemId = addRes.body.data.items[0]._id;
      const version = addRes.body.data.version;

      const res = await request(app)
        .patch(`/api/carts/${cart._id}/items/${itemId}/quantity`)
        .set(auth(user1.token))
        .send({ delta: -1, expectedVersion: version });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('QUANTITY_TOO_LOW');
    });
  });

  describe('POST /api/carts/:cartId/items/:itemId/approve', () => {
    it('forbids the adder from approving their own item in a 2-member cart', async () => {
      const cart = await createCart(user1.token);
      const afterAdd = await addMemberToCart(cart._id, cart.version, 'item-user2@example.com', user1.token);

      const addRes = await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 1, expectedVersion: afterAdd.version });

      const itemId = addRes.body.data.items[0]._id;
      expect(addRes.body.data.items[0].status).toBe('pending');
      const version = addRes.body.data.version;

      const selfApprove = await request(app)
        .post(`/api/carts/${cart._id}/items/${itemId}/approve`)
        .set(auth(user1.token))
        .send({ expectedVersion: version });

      expect(selfApprove.status).toBe(403);
      expect(selfApprove.body.error.code).toBe('FORBIDDEN');

      const otherApprove = await request(app)
        .post(`/api/carts/${cart._id}/items/${itemId}/approve`)
        .set(auth(user2.token))
        .send({ expectedVersion: version });

      expect(otherApprove.status).toBe(200);
      expect(otherApprove.body.data.items[0].status).toBe('approved');
    });

    it('auto-approves items in a single-member cart', async () => {
      const cart = await createCart(user1.token);
      const addRes = await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 1, expectedVersion: cart.version });

      expect(addRes.body.data.items[0].status).toBe('approved');
      expect(addRes.body.data.approvedTotalPaise).toBe(5000);
    });
  });

  describe('membership', () => {
    it('returns 404 for a non-member on any item route', async () => {
      const cart = await createCart(user1.token);

      const res = await request(app).get(`/api/carts/${cart._id}/items`).set(auth(user2.token));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('DELETE /api/carts/:cartId/items/:itemId', () => {
    it('removes an item', async () => {
      const cart = await createCart(user1.token);
      const addRes = await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 1, expectedVersion: cart.version });

      const itemId = addRes.body.data.items[0]._id;
      const version = addRes.body.data.version;

      const res = await request(app)
        .delete(`/api/carts/${cart._id}/items/${itemId}`)
        .set(auth(user1.token))
        .send({ expectedVersion: version });

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(0);
    });
  });

  describe('activity logging', () => {
    it('writes exactly one activity entry per mutation', async () => {
      const cart = await createCart(user1.token);

      const addRes = await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 1, expectedVersion: cart.version });
      expect(await Activity.countDocuments({ cartId: cart._id, type: 'item_added' })).toBe(1);

      const itemId = addRes.body.data.items[0]._id;
      let version = addRes.body.data.version;

      const qtyRes = await request(app)
        .patch(`/api/carts/${cart._id}/items/${itemId}/quantity`)
        .set(auth(user1.token))
        .send({ delta: 1, expectedVersion: version });
      expect(await Activity.countDocuments({ cartId: cart._id, type: 'quantity_changed' })).toBe(1);
      version = qtyRes.body.data.version;

      const removeRes = await request(app)
        .delete(`/api/carts/${cart._id}/items/${itemId}`)
        .set(auth(user1.token))
        .send({ expectedVersion: version });
      expect(await Activity.countDocuments({ cartId: cart._id, type: 'item_removed' })).toBe(1);
      expect(removeRes.status).toBe(200);
    });
  });

  describe('GET /api/carts/:cartId/activity', () => {
    it('lists activity entries for the cart, most recent first', async () => {
      const cart = await createCart(user1.token);

      await request(app)
        .post(`/api/carts/${cart._id}/items`)
        .set(auth(user1.token))
        .send({ productId: product._id, quantity: 1, expectedVersion: cart.version });

      const res = await request(app)
        .get(`/api/carts/${cart._id}/activity`)
        .set(auth(user1.token))
        .query({ limit: 10 });

      expect(res.status).toBe(200);
      expect(res.body.data.activity.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.activity[0].type).toBe('item_added');
    });
  });
});
