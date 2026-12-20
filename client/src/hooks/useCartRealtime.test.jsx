import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { useCartRealtime } from './useCartRealtime.js';

const { realtime } = vi.hoisted(() => ({ realtime: {} }));
vi.mock('../context/RealtimeContext.jsx', () => ({ useRealtime: () => realtime }));

function createFakeSocket() {
  const handlers = new Map();
  return {
    connected: false,
    on: (event, handler) => handlers.set(event, handler),
    off: (event) => handlers.delete(event),
    emit: vi.fn((event, cartId, ack) => ack?.({ ok: true })),
    connect() {
      this.connected = true;
      handlers.get('connect')?.();
    },
  };
}

describe('useCartRealtime', () => {
  beforeEach(() => {
    realtime.socket = createFakeSocket();
    realtime.connectionStatus = 'connected';
  });

  afterEach(cleanup);

  function countJoins() {
    return realtime.socket.emit.mock.calls.filter(([event]) => event === 'cart:join').length;
  }

  it('joins once on the first connect without refetching', () => {
    const onStaleUpdate = vi.fn();
    renderHook(() => useCartRealtime('cart', { version: 1, onStaleUpdate }));
    expect(countJoins()).toBe(0);

    realtime.socket.connect();

    expect(countJoins()).toBe(1);
    expect(onStaleUpdate).not.toHaveBeenCalled();
  });

  it('rejoins and refetches after a reconnect', () => {
    const onStaleUpdate = vi.fn();
    realtime.socket.connected = true;
    renderHook(() => useCartRealtime('cart', { version: 1, onStaleUpdate }));

    realtime.socket.connect();

    expect(countJoins()).toBe(2);
    expect(onStaleUpdate).toHaveBeenCalledTimes(1);
  });
});
