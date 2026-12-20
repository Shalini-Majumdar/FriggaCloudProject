import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/formatMoney.js';
import Dialog from './Dialog.jsx';
import ErrorState from './ErrorState.jsx';
import Loading from './Loading.jsx';

export default function AddToCartDialog({ product, onClose }) {
  const { addToast } = useToast();
  const [carts, setCarts] = useState(null);
  const [error, setError] = useState(null);
  const [cartId, setCartId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [submitting, setSubmitting] = useState(false);

  // Loaded on every opening, so expectedVersion is the current one even if
  // the cart changed since the shop page was opened.
  const loadCarts = useCallback(async () => {
    setError(null);
    try {
      const data = await apiClient.get('/carts');
      setCarts(data.carts);
      setCartId((current) => current || (data.carts[0]?._id ?? ''));
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    loadCarts();
  }, [loadCarts]);

  async function handleSubmit(event) {
    event.preventDefault();
    const cart = carts.find((c) => c._id === cartId);

    setSubmitting(true);
    try {
      await apiClient.post(`/carts/${cartId}/items`, {
        productId: product._id,
        quantity: Number(quantity),
        expectedVersion: cart.version,
      });
      addToast(`Added ${product.name} to ${cart.name}`, 'info');
      onClose();
    } catch (err) {
      if (err.code === 'CART_VERSION_CONFLICT') {
        addToast('Someone else just changed this cart. Please try again.', 'error');
        await loadCarts();
      } else {
        addToast(err.message ?? 'Could not add to cart', 'error');
      }
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      title="Add to cart"
      submitLabel={submitting ? 'Adding…' : 'Add'}
      submitDisabled={submitting || !cartId}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <div>
        <strong>{product.name}</strong> · {formatMoney(product.pricePaise)} each
      </div>

      {error && <ErrorState error={error} onRetry={loadCarts} />}
      {!error && carts === null && <Loading />}
      {carts?.length === 0 && (
        <div>
          You don&apos;t have any carts yet. <Link to="/carts">Create one first</Link>
        </div>
      )}
      {carts?.length > 0 && (
        <>
          <label>
            Which cart?
            <select value={cartId} onChange={(event) => setCartId(event.target.value)}>
              {carts.map((cart) => (
                <option key={cart._id} value={cart._id}>
                  {cart.members.length > 1 ? `${cart.name} (shared)` : cart.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Quantity
            <input
              type="number"
              required
              min="1"
              max={product.stock}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
        </>
      )}
    </Dialog>
  );
}
