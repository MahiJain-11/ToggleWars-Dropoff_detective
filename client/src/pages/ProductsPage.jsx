import { useEffect, useState } from 'react';
import { fetchProducts } from '../services/productService.js';
import { ProductCard } from '../components/storefront/ProductCard.jsx';

const CATEGORIES = ['all', 'Audio', 'Workspace', 'Wearables', 'Carry', 'Lifestyle'];

export function ProductsPage({ onAddToCart }) {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchProducts({ category, search: search.trim() })
      .then((data) => {
        if (!cancelled) {
          setProducts(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load catalog.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, search]);

  return (
    <div className="container">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '1rem',
          marginBottom: '1.5rem'
        }}
      >
        <div>
          <h1>Product Catalog</h1>
          <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
            Browse all active storefront items. Add items to cart or click Buy Now to test checkout.
          </p>
        </div>

        <div style={{ minWidth: 'min(100%, 280px)' }}>
          <label htmlFor="catalog-search" className="sr-only">Search products</label>
          <input
            id="catalog-search"
            type="search"
            className="form-input"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.5rem' }} role="tablist" aria-label="Product categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={category === cat}
            className={`btn btn-sm ${category === cat ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setCategory(cat)}
          >
            {cat === 'all' ? 'All Products' : cat}
          </button>
        ))}
      </div>

      {loading && (
        <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--color-ink-muted)' }}>
          Loading catalog...
        </div>
      )}

      {error && !loading && (
        <div className="alert alert-error" role="alert">
          <strong>Catalog Error:</strong> {error}
        </div>
      )}

      {!loading && !error && products.length === 0 && (
        <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--color-ink-muted)' }}>
          No products matched your filter.
        </div>
      )}

      {!loading && !error && products.length > 0 && (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onAddToCart={onAddToCart} />
          ))}
        </div>
      )}
    </div>
  );
}
