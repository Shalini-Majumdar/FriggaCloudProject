import { useCallback, useEffect, useState } from 'react';
import apiClient from '../api/client.js';
import { formatMoney } from '../utils/formatMoney.js';
import AddToCartDialog from '../components/AddToCartDialog.jsx';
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

const PRICE_PRESETS = [
  { label: 'Under ₹250', min: '', max: '250' },
  { label: '₹250 – ₹500', min: '250', max: '500' },
  { label: '₹500 – ₹900', min: '500', max: '900' },
  { label: 'Over ₹900', min: '900', max: '' },
];

// People type rupees; the API only accepts integer paise.
function rupeesToPaise(rupees) {
  return Math.round(Number(rupees) * 100);
}

export default function ShopPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [priceRange, setPriceRange] = useState({ min: '', max: '' });
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    const timeout = setTimeout(() => setPriceRange({ min: minPrice, max: maxPrice }), 400);
    return () => clearTimeout(timeout);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    apiClient.get('/products/categories').then((data) => setCategories(data.categories));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = { sort, page, limit: 20 };
    if (search) params.search = search;
    if (category) params.category = category;
    if (priceRange.min) params.minPrice = rupeesToPaise(priceRange.min);
    if (priceRange.max) params.maxPrice = rupeesToPaise(priceRange.max);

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
  }, [search, category, priceRange, sort, page]);

  const closeDialog = useCallback(() => setSelectedProduct(null), []);

  function changePrice(min, max) {
    setMinPrice(min);
    setMaxPrice(max);
    setPage(1);
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>Shop for your group</h1>
      </header>

      <label className={styles.searchLabel} htmlFor="product-search">
        Search products
      </label>
      <input
        id="product-search"
        className={styles.search}
        type="search"
        placeholder="Search products..."
        value={searchInput}
        onChange={(event) => {
          setSearchInput(event.target.value);
          setPage(1);
        }}
      />

      <div className={styles.catalog}>
        <aside className={styles.filters} aria-label="Product filters">
          <h2>Filters</h2>
          <label htmlFor="category-filter">Category</label>
          <select
            id="category-filter"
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

          <div className={styles.priceFilter} role="group" aria-labelledby="price-heading">
            <h3 id="price-heading">Price</h3>
            <div className={styles.pricePresets}>
              {PRICE_PRESETS.map((preset) => {
                const isActive = preset.min === minPrice && preset.max === maxPrice;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      isActive ? changePrice('', '') : changePrice(preset.min, preset.max)
                    }
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <div className={styles.priceRange}>
              <label>
                Min ₹
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(event) => changePrice(event.target.value, maxPrice)}
                />
              </label>
              <span aria-hidden="true">–</span>
              <label>
                Max ₹
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(event) => changePrice(minPrice, event.target.value)}
                />
              </label>
            </div>
          </div>
        </aside>

        <section className={styles.results} aria-label="Products">
          <div className={styles.resultsHeader}>
            <p>
              <strong>{result.total}</strong> products
            </p>
            <label className={styles.sortControl} htmlFor="sort-products">
              Sort by
              <select id="sort-products" value={sort} onChange={(event) => setSort(event.target.value)}>
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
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
                  <article key={product._id} className={styles.card}>
                    <div className={styles.cardBody}>
                      <p className={styles.category}>{product.category}</p>
                      <h3>{product.name}</h3>
                      <p className={styles.price}>{formatMoney(product.pricePaise)}</p>
                      <p className={product.stock === 0 ? styles.outOfStock : styles.stock}>
                        {product.stock === 0 ? 'Out of stock (0 left)' : `${product.stock} left`}
                      </p>
                      <button
                        type="button"
                        disabled={product.stock === 0}
                        onClick={() => setSelectedProduct(product)}
                      >
                        {product.stock === 0 ? 'Out of stock' : 'Add to cart'}
                      </button>
                    </div>
                  </article>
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
        </section>
      </div>

      {selectedProduct && <AddToCartDialog product={selectedProduct} onClose={closeDialog} />}
    </div>
  );
}
