import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import apiClient from '../api/client.js';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';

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
    <div>
      <h1>Receipt</h1>
      <p>Status: {order.status}</p>
      <p>Placed on: {new Date(order.createdAt).toLocaleString()}</p>

      <h2>Items</h2>
      <ul>
        {order.items.map((item) => (
          <li key={`${item.productId}`}>
            {item.name} × {item.quantity} @ {formatMoney(item.unitPricePaise)} ={' '}
            {formatMoney(item.unitPricePaise * item.quantity)}
          </li>
        ))}
      </ul>
      <p>
        <strong>Total: {formatMoney(order.totalPaise)}</strong>
      </p>

      <h2>Who added what</h2>
      {[...grouped.entries()].map(([name, items]) => (
        <div key={name}>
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
  );
}
