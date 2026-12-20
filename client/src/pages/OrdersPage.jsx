import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/client.js';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import styles from './OrdersPage.module.css';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiClient
      .get('/orders')
      .then((data) => setOrders(data.orders))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;
  if (orders.length === 0) return <EmptyState message="No orders yet." />;

  return (
    <div className={styles.page}>
      <h1>Orders</h1>
      <ul className={styles.list}>
        {orders.map((order) => (
          <li className={styles.card} key={order._id}>
            <Link
              to={
                order.status === 'pending_payment'
                  ? `/orders/${order._id}/pay`
                  : `/orders/${order._id}`
              }
            >
              {new Date(order.createdAt).toLocaleString()} — {order.status} —{' '}
              {formatMoney(order.totalPaise)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
