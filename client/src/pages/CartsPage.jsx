import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/formatMoney.js';
import CartFormDialog from '../components/CartFormDialog.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import styles from './CartsPage.module.css';

const AVATAR_COLORS = ['#5e35b1', '#8e24aa', '#1e88e5', '#00897b', '#d81b60'];

function CartCard({ cart, isOwner, onEdit, onDelete }) {
  const isShared = cart.members.length > 1;

  return (
    <article className={`${styles.card} ${isShared ? styles.sharedCard : ''}`}>
      <div className={styles.cardTop}>
        <div>
          <h2>
            <Link to={`/carts/${cart._id}`}>{cart.name}</Link>
          </h2>
          {cart.description && <p>{cart.description}</p>}
        </div>
        {isOwner && (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.edit}
              aria-label={`Edit ${cart.name}`}
              onClick={() => onEdit(cart)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M12.146.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1 0 .708l-10 10a.5.5 0 0 1-.168.11l-5 2a.5.5 0 0 1-.65-.65l2-5a.5.5 0 0 1 .11-.168zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207zm1.586 3L10.5 3.207 4 9.707V10h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293zm-9.761 5.175-.106.106-1.528 3.821 3.821-1.528.106-.106A.5.5 0 0 1 5 12.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.468-.325" />
              </svg>
            </button>
            <button
              type="button"
              className={styles.delete}
              aria-label={`Delete ${cart.name}`}
              onClick={() => onDelete(cart)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z" />
                <path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <div className={styles.cardBottom}>
        <strong className={styles.total}>{formatMoney(cart.approvedTotalPaise)}</strong>
        {isShared && (
          <>
            <span className={styles.sharedStatus}>Shared</span>
            <ul className={styles.members} aria-label="Members">
              {cart.members.map((member, index) => (
                <li
                  key={member.userId}
                  title={member.role === 'owner' ? `${member.name} (owner)` : member.name}
                  aria-label={member.name}
                  style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
                >
                  {member.name?.slice(0, 2).toUpperCase()}
                </li>
              ))}
            </ul>
          </>
        )}
        <time dateTime={cart.createdAt}>{cart.createdAt?.slice(0, 10)}</time>
      </div>
    </article>
  );
}

export default function CartsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [carts, setCarts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // null when closed, {} when creating, { cart } when editing.
  const [dialog, setDialog] = useState(null);

  const closeDialog = useCallback(() => setDialog(null), []);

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

  // Every change bumps the cart version, so requests run one at a time and
  // each sends the version returned by the one before it.
  async function updateMembers(cart, friends) {
    const friendIds = new Set(friends.map((friend) => friend._id));
    const memberIds = new Set(cart.members.map((member) => member.userId));
    const removed = cart.members.filter((m) => m.role !== 'owner' && !friendIds.has(m.userId));
    const added = friends.filter((friend) => !memberIds.has(friend._id));
    let { version } = cart;

    for (const member of removed) {
      const data = await apiClient.delete(`/carts/${cart._id}/members/${member.userId}`, {
        data: { expectedVersion: version },
      });
      version = data.cart.version;
    }
    for (const friend of added) {
      const data = await apiClient.post(`/carts/${cart._id}/members`, {
        email: friend.email,
        expectedVersion: version,
      });
      version = data.cart.version;
    }
  }

  async function createCart({ name, description, friends }) {
    const { cart } = await apiClient.post('/carts', {
      name,
      description: description || undefined,
    });
    try {
      await updateMembers(cart, friends);
    } catch (err) {
      addToast(`Cart created, but not shared with everyone: ${err.message}`, 'error');
    }
  }

  async function editCart(cart, { name, description, friends }) {
    let current = cart;
    if (name !== cart.name || description !== (cart.description ?? '')) {
      const data = await apiClient.patch(`/carts/${cart._id}`, {
        name,
        description,
        expectedVersion: cart.version,
      });
      current = data.cart;
    }
    await updateMembers(current, friends);
  }

  async function handleSubmit(values) {
    try {
      if (dialog.cart) {
        await editCart(dialog.cart, values);
      } else {
        await createCart(values);
      }
    } catch (err) {
      addToast(
        err.code === 'CART_VERSION_CONFLICT'
          ? 'Someone else changed this cart — showing the latest'
          : (err.message ?? 'Could not save cart'),
        'error'
      );
      // A failed create changed nothing, so keep what was typed. A failed
      // edit may be half applied, so show the cart's real state instead.
      if (!dialog.cart) return;
    }
    closeDialog();
    load();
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
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <h1>Your Carts</h1>
          <p>Manage and organize your shopping collections</p>
        </div>
        <button type="button" onClick={() => setDialog({})}>
          New Cart
        </button>
      </header>

      {loading && <Loading />}
      {error && !loading && <ErrorState error={error} onRetry={load} />}
      {!loading && !error && carts.length === 0 && (
        <EmptyState message="You don't have any carts yet." />
      )}
      {!loading && !error && (
        <div className={styles.list}>
          {carts.map((cart) => (
            <CartCard
              key={cart._id}
              cart={cart}
              isOwner={String(cart.ownerId) === String(user?._id)}
              onEdit={(selected) => setDialog({ cart: selected })}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {dialog && (
        <CartFormDialog cart={dialog.cart} onClose={closeDialog} onSubmit={handleSubmit} />
      )}
    </div>
  );
}
