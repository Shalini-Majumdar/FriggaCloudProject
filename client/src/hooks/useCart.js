import { useCallback, useEffect, useState } from 'react';
import apiClient from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

export function useCart(cartId) {
  const { addToast } = useToast();
  const [cart, setCart] = useState(null);
  const [items, setItems] = useState([]);
  const [approvedTotalPaise, setApprovedTotalPaise] = useState(0);
  const [pendingTotalPaise, setPendingTotalPaise] = useState(0);
  const [meta, setMeta] = useState({ version: 0, status: 'open', checkoutLock: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refetchCart = useCallback(async () => {
    const data = await apiClient.get(`/carts/${cartId}`);
    setCart(data.cart);
    setMeta({ version: data.cart.version, status: data.cart.status, checkoutLock: data.cart.checkoutLock });
  }, [cartId]);

  const refetchItems = useCallback(async () => {
    const snapshot = await apiClient.get(`/carts/${cartId}/items`);
    applySnapshot(snapshot);
  }, [cartId]);

  function applySnapshot(snapshot) {
    setItems(snapshot.items);
    setApprovedTotalPaise(snapshot.approvedTotalPaise);
    setPendingTotalPaise(snapshot.pendingTotalPaise);
    setMeta({ version: snapshot.version, status: snapshot.status, checkoutLock: snapshot.checkoutLock });
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [cartData, snapshot] = await Promise.all([
          apiClient.get(`/carts/${cartId}`),
          apiClient.get(`/carts/${cartId}/items`),
        ]);
        if (cancelled) return;
        setCart(cartData.cart);
        applySnapshot(snapshot);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [cartId]);

  async function runMutation(fn) {
    try {
      return await fn();
    } catch (err) {
      if (err.code === 'CART_VERSION_CONFLICT') {
        addToast('Someone else changed this cart — showing the latest', 'error');
        await Promise.all([refetchCart(), refetchItems()]);
      } else if (err.code === 'CART_LOCKED') {
        addToast('Checkout is in progress for this cart', 'error');
      } else {
        addToast(err.message ?? 'Something went wrong', 'error');
      }
      throw err;
    }
  }

  const addItem = (productId, quantity) =>
    runMutation(async () => {
      const snapshot = await apiClient.post(`/carts/${cartId}/items`, {
        productId,
        quantity,
        expectedVersion: meta.version,
      });
      applySnapshot(snapshot);
      return snapshot;
    });

  const changeQuantity = (itemId, delta) =>
    runMutation(async () => {
      const snapshot = await apiClient.patch(`/carts/${cartId}/items/${itemId}/quantity`, {
        delta,
        expectedVersion: meta.version,
      });
      applySnapshot(snapshot);
      return snapshot;
    });

  const approveItem = (itemId) =>
    runMutation(async () => {
      const snapshot = await apiClient.post(`/carts/${cartId}/items/${itemId}/approve`, {
        expectedVersion: meta.version,
      });
      applySnapshot(snapshot);
      return snapshot;
    });

  const removeItem = (itemId) =>
    runMutation(async () => {
      const snapshot = await apiClient.delete(`/carts/${cartId}/items/${itemId}`, {
        data: { expectedVersion: meta.version },
      });
      applySnapshot(snapshot);
      return snapshot;
    });

  const renameCart = (fields) =>
    runMutation(async () => {
      await apiClient.patch(`/carts/${cartId}`, { ...fields, expectedVersion: meta.version });
      await refetchCart();
    });

  const addMember = (email) =>
    runMutation(async () => {
      await apiClient.post(`/carts/${cartId}/members`, { email, expectedVersion: meta.version });
      await refetchCart();
    });

  const removeMember = (userId) =>
    runMutation(async () => {
      await apiClient.delete(`/carts/${cartId}/members/${userId}`, {
        data: { expectedVersion: meta.version },
      });
      await refetchCart();
    });

  return {
    cart,
    items,
    approvedTotalPaise,
    pendingTotalPaise,
    meta,
    loading,
    error,
    addItem,
    changeQuantity,
    approveItem,
    removeItem,
    renameCart,
    addMember,
    removeMember,
    refetchCart,
    refetchItems,
    applySnapshot,
  };
}
