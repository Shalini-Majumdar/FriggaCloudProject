let io = null;

export function setIo(ioInstance) {
  io = ioInstance;
}

export function emitCartUpdated({ cartId, snapshot }) {
  if (!io) return;
  io.to(`cart:${cartId}`).emit('cart:updated', { cartId: String(cartId), ...snapshot });
}

export function emitActivityCreated({ cartId, activity }) {
  if (!io) return;
  io.to(`cart:${cartId}`).emit('activity:new', { cartId: String(cartId), activity });
}

export async function emitMemberRemoved({ cartId, userId }) {
  if (!io) return;
  const room = `cart:${cartId}`;
  const sockets = await io.in(room).fetchSockets();
  for (const socket of sockets) {
    if (String(socket.data.user?._id) === String(userId)) {
      socket.leave(room);
    }
  }
}
