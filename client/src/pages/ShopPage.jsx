import { useEffect, useState } from 'react';
import apiClient from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoney } from '../utils/formatMoney.js';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import styles from './ShopPage.module.css';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'name', label: 'Name' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

function AddToCartForm({ product, carts }) {
  const { addToast } = useToast();
  const [cartId, setCartId] = useState(carts[0]?._id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!cartId) {
      addToast('Create a cart first', 'error');
      return;
    }

    const cart = carts.find((c) => c._id === cartId);
    setSubmitting(true);
    try {
      await apiClient.post(`/carts/${cartId}/items`, {
        productId: product._id,
        quantity: Number(quantity),
        expectedVersion: cart.version,
      });
      addToast(`Added ${product.name} to ${cart.name}`, 'info');
    } catch (error) {
      addToast(error.message ?? 'Could not add to cart', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (product.stock === 0) {
    return <button disabled>Out of stock</button>;
  }

  return (
    <form className={styles.addForm} onSubmit={handleSubmit}>
      <select value={cartId} onChange={(event) => setCartId(event.target.value)}>
        {carts.map((cart) => (
          <option key={cart._id} value={cart._id}>
            {cart.name}
          </option>
        ))}
      </select>
      <input
        type="number"
        min="1"
        max={product.stock}
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
      />
      <button type="submit" disabled={submitting}>
        Add to cart
      </button>
    </form>
  );
}

export default function ShopPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState([]);
  const [carts, setCarts] = useState([]);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    apiClient.get('/products/categories').then((data) => setCategories(data.categories));
    apiClient.get('/carts').then((data) => setCarts(data.carts));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = { sort, page, limit: 20 };
    if (search) params.search = search;
    if (category) params.category = category;
    if (minPrice) params.minPrice = minPrice;
    if (maxPrice) params.maxPrice = maxPrice;

    apiClient
      .get('/products', { params })
      .then((data) => {
        if (!cancelled) setResult(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, category, minPrice, maxPrice, sort, page]);

  return (
    <div>
      <h1>Shop</h1>
      <div className={styles.filters}>
        <input
          placeholder="Search products"
          value={searchInput}
          onChange={(event) => {
            setSearchInput(event.target.value);
            setPage(1);
          }}
        />
        <select
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Min price (paise)"
          value={minPrice}
          onChange={(event) => {
            setMinPrice(event.target.value);
            setPage(1);
          }}
        />
        <input
          type="number"
          placeholder="Max price (paise)"
          value={maxPrice}
          onChange={(event) => {
            setMaxPrice(event.target.value);
            setPage(1);
          }}
        />
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {loading && <Loading />}
      {error && !loading && <ErrorState error={error} />}
      {!loading && !error && result.items.length === 0 && (
        <EmptyState message="No products match your filters." />
      )}

      {!loading && !error && result.items.length > 0 && (
        <>
          <div className={styles.grid}>
            {result.items.map((product) => (
              <div key={product._id} className={styles.card}>
                {product.imageUrl && <img src={product.imageUrl} alt={product.name} />}
                <h3>{product.name}</h3>
                <p>{product.category}</p>
                <p>{formatMoney(product.pricePaise)}</p>
                {product.stock === 0 && <p className={styles.badge}>Out of stock</p>}
                {product.stock === 1 && <p className={styles.badge}>Only 1 left</p>}
                <AddToCartForm product={product} carts={carts} />
              </div>
            ))}
          </div>

          <div className={styles.pagination}>
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span>Page {page}</span>
            <button disabled={page * 20 >= result.total} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}
