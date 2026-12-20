import { Server } from 'socket.io';
import { verifyAccessToken } from '../services/auth.service.js';
import { getCartForMember } from '../services/carts.service.js';
import { setIo } from './notifier.js';
import {
  addViewer,
  removeViewer,
  removeSocketEverywhere,
  getViewers,
  getCartIdsForSocket,
} from './presence.js';

export function createSocketServer(httpServer, { clientOrigin }) {
  const io = new Server(httpServer, {
    cors: { origin: clientOrigin },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      next(new Error('Authentication required'));
      return;
    }

    try {
      socket.data.user = await verifyAccessToken(token);
      next();
    } catch {
      next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('cart:join', async (cartId, callback) => {
      try {
        await getCartForMember(cartId, socket.data.user._id);
        socket.join(`cart:${cartId}`);
        addViewer(cartId, socket.data.user._id, socket.data.user.name, socket.id);
        io.to(`cart:${cartId}`).emit('presence:update', {
          cartId: String(cartId),
          viewers: getViewers(cartId),
        });
        callback?.({ ok: true });
      } catch (error) {
        callback?.({ ok: false, error: error.message });
      }
    });

    socket.on('cart:leave', (cartId) => {
      socket.leave(`cart:${cartId}`);
      removeViewer(cartId, socket.data.user._id, socket.id);
      io.to(`cart:${cartId}`).emit('presence:update', {
        cartId: String(cartId),
        viewers: getViewers(cartId),
      });
    });

    socket.on('disconnect', () => {
      const cartIds = getCartIdsForSocket(socket.id);
      removeSocketEverywhere(socket.id);
      for (const cartId of cartIds) {
        io.to(`cart:${cartId}`).emit('presence:update', {
          cartId: String(cartId),
          viewers: getViewers(cartId),
        });
      }
    });
  });

  setIo(io);
  return io;
}
