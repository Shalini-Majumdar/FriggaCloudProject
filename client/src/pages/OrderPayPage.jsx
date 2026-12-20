import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';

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
    <div>
      <h1>Pay for order</h1>
      <ul>
        {order.items.map((item) => (
          <li key={`${item.productId}`}>
            {item.name} × {item.quantity} — {formatMoney(item.unitPricePaise * item.quantity)}
          </li>
        ))}
      </ul>
      <p>
        <strong>Total: {formatMoney(order.totalPaise)}</strong>
      </p>

      {order.status === 'pending_payment' ? (
        <div>
          <button type="button" disabled={submitting} onClick={() => handlePay('success')}>
            Pay (simulate success)
          </button>
          <button type="button" disabled={submitting} onClick={() => handlePay('failure')}>
            Simulate failure
          </button>
        </div>
      ) : (
        <p>This order has already been decided ({order.status}).</p>
      )}
    </div>
  );
}
