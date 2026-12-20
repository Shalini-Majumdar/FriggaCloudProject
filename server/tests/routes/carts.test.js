import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { Product } from '../../src/models/Product.js';
import { CartItem } from '../../src/models/CartItem.js';
import { Proposal } from '../../src/models/Proposal.js';
import { Message } from '../../src/models/Message.js';
import { Activity } from '../../src/models/Activity.js';
import { Order } from '../../src/models/Order.js';
import { Cart } from '../../src/models/Cart.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

async function registerUser(suffix) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: `User ${suffix}`, email: `user${suffix}@example.com`, password: 'password123' });
  return { token: res.body.data.token, user: res.body.data.user };
}

describe('cart routes', () => {
  let user1;
  let user2;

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
  });

  function auth(token) {
    return { Authorization: `Bearer ${token}` };
  }

  describe('POST /api/carts', () => {
    it('creates a cart with the creator as owner and first member', async () => {
      const res = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });

      expect(res.status).toBe(201);
      expect(res.body.data.cart.name).toBe('Groceries');
      expect(res.body.data.cart.members).toHaveLength(1);
      expect(res.body.data.cart.members[0].role).toBe('owner');
    });
  });

  describe('GET /api/carts', () => {
    it('shows only the caller\'s carts', async () => {
      await request(app).post('/api/carts').set(auth(user1.token)).send({ name: 'Mine' });

      const mineRes = await request(app).get('/api/carts').set(auth(user1.token));
      const otherRes = await request(app).get('/api/carts').set(auth(user2.token));

      expect(mineRes.body.data.carts).toHaveLength(1);
      expect(otherRes.body.data.carts).toHaveLength(0);
    });

    it('reports correct itemCount and approvedTotalPaise for approved items', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;

      const product = await Product.create({
        name: 'Rice',
        category: 'pantry',
        pricePaise: 5000,
        stock: 10,
      });
      const pendingProduct = await Product.create({
        name: 'Beans',
        category: 'pantry',
        pricePaise: 3000,
        stock: 10,
      });

      await CartItem.create({
        cartId,
        productId: product._id,
        addedBy: user1.user._id,
        quantity: 3,
        status: 'approved',
      });
      await CartItem.create({
        cartId,
        productId: pendingProduct._id,
        addedBy: user1.user._id,
        quantity: 1,
        status: 'pending',
      });

      const res = await request(app).get('/api/carts').set(auth(user1.token));
      const cart = res.body.data.carts.find((c) => c._id === cartId);

      expect(cart.itemCount).toBe(1);
      expect(cart.approvedTotalPaise).toBe(15000);
      expect(cart.members[0].name).toBe('User 1');
    });
  });

  describe('GET /api/carts/:cartId', () => {
    it('returns 404 for a non-member', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;

      const res = await request(app).get(`/api/carts/${cartId}`).set(auth(user2.token));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PATCH /api/carts/:cartId', () => {
    it('forbids a non-owner member', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;
      const version = createRes.body.data.cart.version;

      await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ email: 'user2@example.com', expectedVersion: version });

      const res = await request(app)
        .patch(`/api/carts/${cartId}`)
        .set(auth(user2.token))
        .send({ name: 'Renamed', expectedVersion: version + 1 });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('lets the owner rename and bumps the version', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;
      const version = createRes.body.data.cart.version;

      const res = await request(app)
        .patch(`/api/carts/${cartId}`)
        .set(auth(user1.token))
        .send({ name: 'Weekly Groceries', expectedVersion: version });

      expect(res.status).toBe(200);
      expect(res.body.data.cart.name).toBe('Weekly Groceries');
      expect(res.body.data.cart.version).toBe(version + 1);

      const activities = await Activity.find({ cartId, type: 'cart_renamed' });
      expect(activities).toHaveLength(1);
    });

    it('returns 409 CART_VERSION_CONFLICT for a stale version', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;

      const res = await request(app)
        .patch(`/api/carts/${cartId}`)
        .set(auth(user1.token))
        .send({ name: 'Weekly Groceries', expectedVersion: 99 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CART_VERSION_CONFLICT');
    });
  });

  describe('members', () => {
    it('adds a member by email', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;
      const version = createRes.body.data.cart.version;

      const res = await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ email: 'user2@example.com', expectedVersion: version });

      expect(res.status).toBe(201);
      expect(res.body.data.cart.members).toHaveLength(2);

      const nowVisible = await request(app).get(`/api/carts/${cartId}`).set(auth(user2.token));
      expect(nowVisible.status).toBe(200);
    });

    it('adds a member by user id without exposing their email in the activity log', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const { _id: cartId, version } = createRes.body.data.cart;

      const res = await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ userId: user2.user._id, expectedVersion: version });

      expect(res.status).toBe(201);
      expect(res.body.data.cart.members[1].userId).toBe(user2.user._id);

      const activity = await Activity.findOne({ cartId, type: 'member_added' }).lean();
      expect(Object.keys(activity.details)).toEqual(['userId']);
    });

    it.each([
      ['neither email nor user id', {}],
      ['both', { email: 'user2@example.com', userId: '507f1f77bcf86cd799439011' }],
      ['a malformed user id', { userId: 'nope' }],
    ])('rejects adding a member with %s', async (_label, body) => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const { _id: cartId, version } = createRes.body.data.cart;

      const res = await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ ...body, expectedVersion: version });

      expect(res.status).toBe(400);
    });

    it('rejects adding an unknown email with 404', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;
      const version = createRes.body.data.cart.version;

      const res = await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ email: 'nobody@example.com', expectedVersion: version });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('rejects adding an existing member with 409', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;
      let version = createRes.body.data.cart.version;

      const addRes = await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ email: 'user2@example.com', expectedVersion: version });
      version = addRes.body.data.cart.version;

      const res = await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ email: 'user2@example.com', expectedVersion: version });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('MEMBER_EXISTS');
    });

    it('lets a member leave, lets the owner remove someone, and blocks the owner leaving', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;
      let version = createRes.body.data.cart.version;

      const addRes = await request(app)
        .post(`/api/carts/${cartId}/members`)
        .set(auth(user1.token))
        .send({ email: 'user2@example.com', expectedVersion: version });
      version = addRes.body.data.cart.version;

      const ownerLeaveRes = await request(app)
        .delete(`/api/carts/${cartId}/members/${user1.user._id}`)
        .set(auth(user1.token))
        .send({ expectedVersion: version });
      expect(ownerLeaveRes.status).toBe(403);

      const leaveRes = await request(app)
        .delete(`/api/carts/${cartId}/members/${user2.user._id}`)
        .set(auth(user2.token))
        .send({ expectedVersion: version });
      expect(leaveRes.status).toBe(200);
      expect(leaveRes.body.data.cart.members).toHaveLength(1);
    });
  });

  describe('DELETE /api/carts/:cartId', () => {
    it('cascades: deletes items, proposals, messages, activity, but never orders', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;

      const product = await Product.create({
        name: 'Rice',
        category: 'pantry',
        pricePaise: 5000,
        stock: 10,
      });

      await CartItem.create({
        cartId,
        productId: product._id,
        addedBy: user1.user._id,
        quantity: 1,
        status: 'approved',
      });
      await Proposal.create({ cartId, requestedBy: user1.user._id, prompt: 'test' });
      await Message.create({ cartId, senderId: user1.user._id, senderType: 'user', text: 'hi' });
      await Order.create({
        cartId,
        placedBy: user1.user._id,
        items: [
          {
            productId: product._id,
            addedBy: user1.user._id,
            name: 'Rice',
            unitPricePaise: 5000,
            quantity: 1,
          },
        ],
        totalPaise: 5000,
        idempotencyKey: 'test-key-1',
      });

      const res = await request(app).delete(`/api/carts/${cartId}`).set(auth(user1.token));
      expect(res.status).toBe(200);

      expect(await CartItem.countDocuments({ cartId })).toBe(0);
      expect(await Proposal.countDocuments({ cartId })).toBe(0);
      expect(await Message.countDocuments({ cartId })).toBe(0);
      expect(await Activity.countDocuments({ cartId })).toBe(0);
      expect(await Cart.findById(cartId)).toBeNull();
      expect(await Order.countDocuments({ cartId })).toBe(1);
    });

    it('returns 409 CART_LOCKED when the cart is checking out', async () => {
      const createRes = await request(app)
        .post('/api/carts')
        .set(auth(user1.token))
        .send({ name: 'Groceries' });
      const cartId = createRes.body.data.cart._id;

      await Cart.updateOne({ _id: cartId }, { $set: { status: 'checking_out' } });

      const res = await request(app).delete(`/api/carts/${cartId}`).set(auth(user1.token));

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CART_LOCKED');
    });
  });
});
