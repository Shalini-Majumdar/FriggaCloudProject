import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import styles from './OrderPayPage.module.css';

export default function OrderPayPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient
      .get(`/orders/${orderId}`)
      .then((data) => setOrder(data.order))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, [orderId]);

  async function handlePay(outcome) {
    setSubmitting(true);
    try {
      await apiClient.post(`/orders/${orderId}/pay`, { outcome });
      navigate(`/orders/${orderId}`, { replace: true });
    } catch (err) {
      addToast(err.message ?? 'Could not record payment', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;
  if (!order) return null;

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Checkout</p>
        <h1>Pay for order</h1>
      </header>

      <div className={styles.layout}>
        <section className={styles.items}>
          <h2>Order items</h2>
          <ul>
            {order.items.map((item) => (
              <li key={`${item.productId}`}>
                <span>
                  {item.name} <span className={styles.quantity}>× {item.quantity}</span>
                </span>
                <strong>{formatMoney(item.unitPricePaise * item.quantity)}</strong>
              </li>
            ))}
          </ul>
        </section>

        <aside className={styles.summary}>
          <h2>Order summary</h2>
          <div className={styles.total}>
            <span>Total</span>
            <strong>{formatMoney(order.totalPaise)}</strong>
          </div>
          {order.status === 'pending_payment' ? (
            <div className={styles.paymentActions}>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handlePay('success')}
              >
                {submitting ? 'Processing…' : 'Pay (simulate success)'}
              </button>
              <button
                className={styles.failureButton}
                type="button"
                disabled={submitting}
                onClick={() => handlePay('failure')}
              >
                Simulate failure
              </button>
            </div>
          ) : (
            <p className={styles.decided}>This order has already been decided ({order.status}).</p>
          )}
          <p className={styles.note}>Payment is simulated; no payment details are collected.</p>
        </aside>
      </div>
    </div>
  );
}
