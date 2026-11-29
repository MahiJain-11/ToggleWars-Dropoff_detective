import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchProducts } from '../services/productService.js';
import { ProductCard } from '../components/storefront/ProductCard.jsx';

export function HomePage({ onAddToCart }) {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchProducts({ featured: true })
      .then((data) => {
        if (!cancelled) {
          setFeatured(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load featured products.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="container">
      <section className="hero">
        <div>
          <span className="badge badge-primary" style={{ marginBottom: '0.9rem' }}>
            Flagsmith A/B Experiment Live
          </span>
          <h1 style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.75rem)', marginBottom: '0.9rem' }}>
            Precision gear designed for focused work.
          </h1>
          <p className="hero-subtitle">
            Explore curated audio, workspace, and everyday carry essentials. This storefront runs a live 50/50 checkout experience experiment powered by Flagsmith and Supabase PostgreSQL.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.25rem' }}>
            <Link to="/products" className="btn btn-primary btn-lg">
              Shop Catalog
            </Link>
            <Link to="/admin" className="btn btn-secondary btn-lg">
              View Analytics Dashboard
            </Link>
          </div>
        </div>

        <div className="hero-stats">
          <div className="hero-stat-box">
            <div style={{ fontSize: '0.78rem', color: '#cbd5e1', textTransform: 'uppercase' }}>Experiment</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: '0.25rem' }}>Checkout A vs B</div>
          </div>
          <div className="hero-stat-box">
            <div style={{ fontSize: '0.78rem', color: '#cbd5e1', textTransform: 'uppercase' }}>Allocation</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: '0.25rem' }}>50 / 50 Sticky</div>
          </div>
          <div className="hero-stat-box">
            <div style={{ fontSize: '0.78rem', color: '#cbd5e1', textTransform: 'uppercase' }}>Flag Engine</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: '0.25rem' }}>Flagsmith + Fallback</div>
          </div>
          <div className="hero-stat-box">
            <div style={{ fontSize: '0.78rem', color: '#cbd5e1', textTransform: 'uppercase' }}>Shipping</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: '0.25rem' }}>Free &ge; ₹5,000</div>
          </div>
        </div>
      </section>

      <section aria-labelledby="featured-heading">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '1.25rem'
          }}
        >
          <div>
            <h2 id="featured-heading" style={{ marginBottom: '0.25rem' }}>Featured Collection</h2>
            <p style={{ margin: 0, color: 'var(--color-ink-muted)', fontSize: '0.94rem' }}>
              Identical catalog and pricing across both checkout experiment groups.
            </p>
          </div>
          <Link to="/products" className="btn btn-secondary btn-sm">
            View All Products &rarr;
          </Link>
        </div>

        {loading && (
          <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            Loading featured products...
          </div>
        )}

        {error && !loading && (
          <div className="alert alert-error" role="alert">
            <strong>Unable to load products:</strong> {error}
          </div>
        )}

        {!loading && !error && featured.length === 0 && (
          <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--color-ink-muted)' }}>
            No featured products found. Seed the <code>products</code> table in Supabase to populate the catalog.
          </div>
        )}

        {!loading && !error && featured.length > 0 && (
          <div className="product-grid">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} onAddToCart={onAddToCart} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
