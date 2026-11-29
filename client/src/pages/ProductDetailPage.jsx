import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchProductBySlugOrId } from '../services/productService.js';
import { useCart } from '../context/CartContext.jsx';
import { formatCurrency } from '../utils/formatters.js';

export function ProductDetailPage({ onProductView, onAddToCart }) {
  const { slugOrId } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setQuantity(1);
    fetchProductBySlugOrId(slugOrId)
      .then((data) => {
        if (!cancelled) {
          setProduct(data);
          setError('');
          if (onProductView && data) onProductView(data);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Product not found.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slugOrId]);

  if (loading) {
    return (
      <div className="container">
        <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--color-ink-muted)' }}>
          Loading product details...
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container">
        <div className="alert alert-error" role="alert">
          {error || 'Product not found.'}
        </div>
        <div style={{ marginTop: '1rem' }}>
          <Link to="/products" className="btn btn-secondary">
            &larr; Back to Catalog
          </Link>
        </div>
      </div>
    );
  }

  const handleAddToCart = () => {
    addItem(product, quantity, { openDrawer: true });
    if (onAddToCart) onAddToCart(product, quantity);
  };

  const handleBuyNow = () => {
    addItem(product, quantity, { openDrawer: false });
    if (onAddToCart) onAddToCart(product, quantity);
    navigate('/checkout');
  };

  return (
    <div className="container">
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/products" className="nav-link">
          &larr; Back to Catalog
        </Link>
      </div>

      <div
        className="card card-padded"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '2rem',
          alignItems: 'center'
        }}
      >
        <div style={{ background: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
          <img src={product.image_url} alt={product.name} style={{ width: '100%', height: 'auto' }} />
        </div>

        <div>
          <span className="badge badge-primary" style={{ marginBottom: '0.65rem' }}>
            {product.category}
          </span>
          <h1 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.15rem)' }}>{product.name}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <strong style={{ fontSize: '1.5rem', fontFamily: 'var(--font-display)' }}>
              {formatCurrency(product.price_cents, product.currency)}
            </strong>
            <span className="badge badge-success">In Stock ({product.stock_quantity})</span>
            <span className="badge badge-neutral">★ {product.rating}</span>
          </div>

          <p style={{ color: 'var(--color-ink-muted)', marginBottom: '1.5rem' }}>{product.description}</p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
            <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>Quantity</span>
            <div className="qty-control">
              <button
                type="button"
                className="qty-btn"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="qty-value">{quantity}</span>
              <button
                type="button"
                className="qty-btn"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              >
                +
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <button type="button" className="btn btn-secondary btn-lg" onClick={handleAddToCart}>
              Add to Cart
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={handleBuyNow}>
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
