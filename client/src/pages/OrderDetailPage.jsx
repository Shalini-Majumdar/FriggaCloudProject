import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import apiClient from '../api/client.js';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import styles from './OrderDetailPage.module.css';

function groupByMember(items) {
  const groups = new Map();
  for (const item of items) {
    const key = item.addedBy?.name ?? 'Unknown';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiClient
      .get(`/orders/${orderId}`)
      .then((data) => setOrder(data.order))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, [orderId]);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;
  if (!order) return null;

  const grouped = groupByMember(order.items);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Order receipt</p>
        <h1>Receipt</h1>
        <p>Status: {order.status}</p>
        <p>Placed on: {new Date(order.createdAt).toLocaleString()}</p>
      </header>

      <section className={styles.section}>
        <h2>Items</h2>
        <ul className={styles.itemList}>
          {order.items.map((item) => (
            <li key={`${item.productId}`}>
              <span>
                {item.name} × {item.quantity} @ {formatMoney(item.unitPricePaise)}
              </span>
              <strong>{formatMoney(item.unitPricePaise * item.quantity)}</strong>
            </li>
          ))}
        </ul>
        <p className={styles.total}>
          <span>Total</span>
          <strong>{formatMoney(order.totalPaise)}</strong>
        </p>
      </section>

      <section className={styles.section}>
        <h2>Who added what</h2>
        <div className={styles.memberGrid}>
          {[...grouped.entries()].map(([name, items]) => (
            <div className={styles.memberCard} key={name}>
              <h3>{name}</h3>
              <ul>
                {items.map((item) => (
                  <li key={`${item.productId}-${name}`}>
                    {item.name} × {item.quantity}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
