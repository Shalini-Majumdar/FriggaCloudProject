import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import styles from './CartsPage.module.css';

export default function CartsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [carts, setCarts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  function load() {
    setLoading(true);
    setError(null);
    apiClient
      .get('/carts')
      .then((data) => setCarts(data.carts))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function handleCreate(event) {
    event.preventDefault();
    if (!name.trim()) return;

    setCreating(true);
    try {
      await apiClient.post('/carts', { name, description: description || undefined });
      // Refetch rather than splice the create response in directly: that
      // response's members array isn't enriched with names the way the
      // list endpoint's is, which would show a blank member name until
      // the next reload.
      load();
      setName('');
      setDescription('');
    } catch (err) {
      addToast(err.message ?? 'Could not create cart', 'error');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(cart) {
    if (!window.confirm(`Delete "${cart.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      await apiClient.delete(`/carts/${cart._id}`, { data: { expectedVersion: cart.version } });
      setCarts((prev) => prev.filter((c) => c._id !== cart._id));
    } catch (err) {
      addToast(err.message ?? 'Could not delete cart', 'error');
    }
  }

  return (
    <div>
      <h1>My carts</h1>

      <form className={styles.createForm} onSubmit={handleCreate}>
        <input
          placeholder="Cart name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <input
          placeholder="Description (optional)"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <button type="submit" disabled={creating}>
          Create cart
        </button>
      </form>

      {loading && <Loading />}
      {error && !loading && <ErrorState error={error} onRetry={load} />}
      {!loading && !error && carts.length === 0 && (
        <EmptyState message="You don't have any carts yet." />
      )}

      <div className={styles.grid}>
        {carts.map((cart) => (
          <div key={cart._id} className={styles.card}>
            <h3>
              <Link to={`/carts/${cart._id}`}>{cart.name}</Link>
            </h3>
            {cart.description && <p>{cart.description}</p>}
            <p>Members: {cart.members?.map((m) => m.name).join(', ')}</p>
            <p>{cart.itemCount} approved item(s)</p>
            <p>Total: {formatMoney(cart.approvedTotalPaise)}</p>
            {String(cart.ownerId) === String(user?._id) && (
              <button type="button" onClick={() => handleDelete(cart)}>
                Delete
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
