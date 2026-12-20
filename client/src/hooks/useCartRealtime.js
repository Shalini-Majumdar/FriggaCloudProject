import { useEffect, useRef, useState } from 'react';
import { useRealtime } from '../context/RealtimeContext.jsx';

export function useCartRealtime(cartId, { version, onStaleUpdate, onActivity }) {
  const { socket, connectionStatus } = useRealtime();
  const [viewers, setViewers] = useState([]);
  const versionRef = useRef(version);

  useEffect(() => {
    versionRef.current = version;
  }, [version]);

  useEffect(() => {
    if (!socket || !cartId) return undefined;

    let hasJoined = false;

    // The server forgets a socket's rooms when the connection drops, so join
    // on every connect. After a rejoin, refetch what was missed while offline.
    function joinCart() {
      socket.emit('cart:join', cartId, (response) => {
        if (!response.ok) return;
        if (hasJoined) onStaleUpdate?.();
        hasJoined = true;
      });
    }

    if (socket.connected) joinCart();
    socket.on('connect', joinCart);

    function handleCartUpdated(payload) {
      if (payload.cartId === cartId && payload.version > versionRef.current) {
        onStaleUpdate?.(payload);
      }
    }

    function handleActivityNew(payload) {
      if (payload.cartId === cartId) {
        onActivity?.(payload.activity);
      }
    }

    function handlePresenceUpdate(payload) {
      if (payload.cartId === cartId) {
        setViewers(payload.viewers);
      }
    }

    socket.on('cart:updated', handleCartUpdated);
    socket.on('activity:new', handleActivityNew);
    socket.on('presence:update', handlePresenceUpdate);

    return () => {
      socket.emit('cart:leave', cartId);
      socket.off('connect', joinCart);
      socket.off('cart:updated', handleCartUpdated);
      socket.off('activity:new', handleActivityNew);
      socket.off('presence:update', handlePresenceUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, cartId]);

  return { viewers, connectionStatus };
}
