import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useCart } from '../hooks/useCart.js';
import { useCartRealtime } from '../hooks/useCartRealtime.js';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import styles from './CartDetailPage.module.css';

const ACTIVITY_PHRASES = {
  cart_created: 'created the cart',
  cart_renamed: 'renamed the cart',
  member_added: 'added a member',
  member_removed: 'removed a member',
  item_added: 'added an item',
  quantity_changed: 'changed a quantity',
  item_approved: 'approved an item',
  item_removed: 'removed an item',
  checkout_started: 'started checkout',
  order_paid: 'paid for an order',
  order_failed: 'had a payment fail',
  proposal_accepted: 'accepted a proposal',
  proposal_rejected: 'rejected a proposal',
};

function describeActivity(activity) {
  const who = activity.actorId?.name ?? 'Someone';
  const what = ACTIVITY_PHRASES[activity.type] ?? activity.type;
  return `${who} ${what}`;
}

function ItemRow({ item, isOwnItem, onChangeQuantity, onApprove, onRemove }) {
  const lineTotal = item.quantity * item.productId.pricePaise;

  return (
    <li className={styles.itemRow}>
      <span className={styles.itemName}>{item.productId.name}</span>
      <span className={styles.itemPrice}>{formatMoney(item.productId.pricePaise)}</span>
      <span className={styles.quantityControls}>
        <button
          type="button"
          disabled={item.quantity <= 1}
          onClick={() => onChangeQuantity(item._id, -1)}
        >
          -
        </button>
        {item.quantity}
        <button type="button" onClick={() => onChangeQuantity(item._id, 1)}>
          +
        </button>
      </span>
      <span className={styles.itemTotal}>{formatMoney(lineTotal)}</span>
      <span className={styles.addedBy}>added by {item.addedBy?.name}</span>
      <span className={styles.itemActions}>
        {item.status === 'pending' && isOwnItem && (
          <span className={styles.waiting}>Waiting for another member to approve</span>
        )}
        {item.status === 'pending' && !isOwnItem && (
          <button type="button" onClick={() => onApprove(item._id)}>
            Approve
          </button>
        )}
        <button type="button" onClick={() => onRemove(item._id)}>
          {item.status === 'pending' ? 'Reject' : 'Remove'}
        </button>
      </span>
    </li>
  );
}

export default function CartDetailPage() {
  const { cartId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [checkingOut, setCheckingOut] = useState(false);
  const {
    cart,
    items,
    approvedTotalPaise,
    pendingTotalPaise,
    meta,
    loading,
    error,
    changeQuantity,
    approveItem,
    removeItem,
    renameCart,
    addMember,
    refetchCart,
    refetchItems,
  } = useCart(cartId);

  const [activity, setActivity] = useState([]);
  const [renameName, setRenameName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');

  const { viewers, connectionStatus } = useCartRealtime(cartId, {
    version: meta.version,
    onStaleUpdate: () => {
      refetchCart();
      refetchItems();
    },
    onActivity: (entry) => setActivity((prev) => [entry, ...prev]),
  });

  useEffect(() => {
    if (cart) setRenameName(cart.name);
  }, [cart?.name]);

  useEffect(() => {
    apiClient.get(`/carts/${cartId}/activity`, { params: { limit: 20 } }).then((data) => {
      setActivity(data.activity);
    });
  }, [cartId, items]);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;
  if (!cart) return null;

  const isOwner = String(cart.ownerId) === String(user?._id);
  const approvedItems = items.filter((item) => item.status === 'approved');
  const pendingItems = items.filter((item) => item.status === 'pending');

  async function handleRename(event) {
    event.preventDefault();
    await renameCart({ name: renameName });
  }

  async function handleAddMember(event) {
    event.preventDefault();
    await addMember(memberEmail);
    setMemberEmail('');
  }

  async function handleCheckout() {
    setCheckingOut(true);
    try {
      const data = await apiClient.post(`/carts/${cartId}/checkout`, {
        expectedVersion: meta.version,
        idempotencyKey: crypto.randomUUID(),
      });
      navigate(`/orders/${data.order._id}/pay`);
    } catch (err) {
      addToast(err.message ?? 'Could not start checkout', 'error');
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className={styles.page}>
      {cart.status === 'checking_out' && cart.checkoutLock && (
        <div className={styles.banner}>
          {cart.checkoutLock.userId === user?._id
            ? 'You are checking out…'
            : 'Someone is checking out this cart…'}
        </div>
      )}

      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            {cart.members.length > 1 ? 'Shared cart' : 'Personal cart'}
          </p>
          <h1>{cart.name}</h1>
          {cart.description && <p className={styles.description}>{cart.description}</p>}
          <p className={styles.members}>Members: {cart.members.map((m) => m.name).join(', ')}</p>
          <p className={styles.presenceBar}>
            <span className={`${styles.connectionDot} ${styles[connectionStatus]}`} />
            {connectionStatus === 'connected'
              ? `Live — viewing now: ${viewers.map((v) => v.name).join(', ') || 'just you'}`
              : 'Reconnecting…'}
          </p>
        </div>
      </header>

      {isOwner && (
        <div className={styles.manageForms}>
          <form className={styles.manageForm} onSubmit={handleRename}>
            <input value={renameName} onChange={(event) => setRenameName(event.target.value)} />
            <button type="submit">Rename</button>
          </form>
          <form className={styles.manageForm} onSubmit={handleAddMember}>
            <input
              type="email"
              placeholder="Add member by email"
              value={memberEmail}
              onChange={(event) => setMemberEmail(event.target.value)}
            />
            <button type="submit">Add member</button>
          </form>
        </div>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h2>Approved</h2>
          <span>{approvedItems.length} item(s)</span>
        </div>
        {approvedItems.length === 0 ? (
          <EmptyState message="No approved items yet." />
        ) : (
          <ul className={styles.itemList}>
            {approvedItems.map((item) => (
              <ItemRow
                key={item._id}
                item={item}
                isOwnItem={item.addedBy?._id === user?._id}
                onChangeQuantity={changeQuantity}
                onApprove={approveItem}
                onRemove={removeItem}
              />
            ))}
          </ul>
        )}
        <div className={styles.totalRow}>
          <span>Approved total</span>
          <strong>{formatMoney(approvedTotalPaise)}</strong>
        </div>
        {cart.status === 'open' && approvedItems.length > 0 && (
          <button
            className={styles.checkoutButton}
            type="button"
            disabled={checkingOut}
            onClick={handleCheckout}
          >
            {checkingOut ? 'Starting checkout…' : 'Checkout'}
          </button>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h2>Pending</h2>
          <span>{pendingItems.length} item(s)</span>
        </div>
        {pendingItems.length === 0 ? (
          <EmptyState message="No pending items." />
        ) : (
          <ul className={styles.itemList}>
            {pendingItems.map((item) => (
              <ItemRow
                key={item._id}
                item={item}
                isOwnItem={item.addedBy?._id === user?._id}
                onChangeQuantity={changeQuantity}
                onApprove={approveItem}
                onRemove={removeItem}
              />
            ))}
          </ul>
        )}
        {pendingItems.length > 0 && (
          <div className={styles.totalRow}>
            <span>Pending total</span>
            <strong>{formatMoney(pendingTotalPaise)}</strong>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2>Activity</h2>
        <ul className={styles.activityList}>
          {activity.map((entry) => (
            <li key={entry._id}>{describeActivity(entry)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
