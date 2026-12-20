const cartViewers = new Map();

export function addViewer(cartId, userId, name, socketId) {
  const key = String(cartId);
  const userKey = String(userId);

  if (!cartViewers.has(key)) {
    cartViewers.set(key, new Map());
  }
  const viewers = cartViewers.get(key);

  if (!viewers.has(userKey)) {
    viewers.set(userKey, { userId: userKey, name, socketIds: new Set() });
  }
  viewers.get(userKey).socketIds.add(socketId);
}

export function removeViewer(cartId, userId, socketId) {
  const key = String(cartId);
  const userKey = String(userId);
  const viewers = cartViewers.get(key);
  if (!viewers) return;

  const viewer = viewers.get(userKey);
  if (!viewer) return;

  viewer.socketIds.delete(socketId);
  if (viewer.socketIds.size === 0) {
    viewers.delete(userKey);
  }
  if (viewers.size === 0) {
    cartViewers.delete(key);
  }
}

export function removeSocketEverywhere(socketId) {
  for (const [cartId, viewers] of cartViewers) {
    for (const userKey of [...viewers.keys()]) {
      removeViewer(cartId, userKey, socketId);
    }
  }
}

export function getViewers(cartId) {
  const viewers = cartViewers.get(String(cartId));
  if (!viewers) return [];
  return [...viewers.values()].map(({ userId, name }) => ({ userId, name }));
}

export function getCartIdsForSocket(socketId) {
  const cartIds = [];
  for (const [cartId, viewers] of cartViewers) {
    for (const viewer of viewers.values()) {
      if (viewer.socketIds.has(socketId)) {
        cartIds.push(cartId);
        break;
      }
    }
  }
  return cartIds;
}
