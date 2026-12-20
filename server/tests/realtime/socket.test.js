import http from 'http';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createSocketServer } from '../../src/realtime/socket.js';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { User } from '../../src/models/User.js';
import { Cart } from '../../src/models/Cart.js';
import { CartItem } from '../../src/models/CartItem.js';
import { Product } from '../../src/models/Product.js';
import { signToken } from '../../src/utils/jwt.js';

let server;
let baseUrl;

async function createUser(suffix) {
  const user = await User.create({
    name: `Socket User ${suffix}`,
    email: `socket${suffix}@example.com`,
    passwordHash: 'not-used-in-these-tests',
  });
  return { user, token: signToken(user._id) };
}

function connect(token) {
  return ioClient(baseUrl, { auth: token ? { token } : {}, forceNew: true });
}

function waitForEvent(socket, event, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeout);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('realtime sockets', () => {
  beforeAll(async () => {
    await startTestDb();
    const app = createApp({ clientOrigin: 'http://localhost:5173' });
    server = http.createServer(app);
    createSocketServer(server, { clientOrigin: 'http://localhost:5173' });
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${server.address().port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('rejects a connection with no token', async () => {
    const socket = connect(null);
    const error = await waitForEvent(socket, 'connect_error');
    expect(error).toBeInstanceOf(Error);
    socket.close();
  });

  it('acks cart:join with ok:false for a non-member', async () => {
    const { token: ownerToken, user: owner } = await createUser('owner1');
    const { token: outsiderToken } = await createUser('outsider1');
    const cart = await Cart.create({
      name: 'Members only',
      ownerId: owner._id,
      members: [{ userId: owner._id, role: 'owner' }],
    });

    const socket = connect(outsiderToken);
    await waitForEvent(socket, 'connect');

    const ack = await new Promise((resolve) => {
      socket.emit('cart:join', String(cart._id), resolve);
    });

    expect(ack.ok).toBe(false);
    socket.close();
    void ownerToken;
  });

  it('notifies member A with cart:updated when member B changes quantity over REST', async () => {
    const { token: tokenA, user: userA } = await createUser('a');
    const { token: tokenB, user: userB } = await createUser('b');
    const cart = await Cart.create({
      name: 'Shared',
      ownerId: userA._id,
      members: [
        { userId: userA._id, role: 'owner' },
        { userId: userB._id, role: 'member' },
      ],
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
      addedBy: userA._id,
      quantity: 1,
      status: 'approved',
    });

    const socketA = connect(tokenA);
    await waitForEvent(socketA, 'connect');
    await new Promise((resolve) => socketA.emit('cart:join', String(cart._id), resolve));

    const updatedPromise = waitForEvent(socketA, 'cart:updated');

    const restApp = createApp({ clientOrigin: 'http://localhost:5173' });
    await request(restApp)
      .patch(`/api/carts/${cart._id}/items/${item._id}/quantity`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ delta: 1, expectedVersion: cart.version });

    const payload = await updatedPromise;
    expect(payload.cartId).toBe(String(cart._id));
    expect(payload.version).toBe(cart.version + 1);

    socketA.close();
  }, 10000);

  it('presence:update lists both viewers, then drops to one after a disconnect', async () => {
    const { token: tokenA, user: userA } = await createUser('presenceA');
    const { token: tokenB, user: userB } = await createUser('presenceB');
    const cart = await Cart.create({
      name: 'Presence',
      ownerId: userA._id,
      members: [
        { userId: userA._id, role: 'owner' },
        { userId: userB._id, role: 'member' },
      ],
    });

    const socketA = connect(tokenA);
    await waitForEvent(socketA, 'connect');
    await new Promise((resolve) => socketA.emit('cart:join', String(cart._id), resolve));

    const socketB = connect(tokenB);
    await waitForEvent(socketB, 'connect');
    const bothJoinedPromise = waitForEvent(socketA, 'presence:update');
    await new Promise((resolve) => socketB.emit('cart:join', String(cart._id), resolve));
    const bothJoined = await bothJoinedPromise;

    expect(bothJoined.viewers).toHaveLength(2);

    const oneLeftPromise = waitForEvent(socketA, 'presence:update');
    socketB.close();
    const oneLeft = await oneLeftPromise;

    expect(oneLeft.viewers).toHaveLength(1);
    expect(oneLeft.viewers[0].userId).toBe(String(userA._id));

    socketA.close();
  }, 10000);
});
