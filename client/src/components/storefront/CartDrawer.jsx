import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export function CartDrawer() {
  const { items, summary, isDrawerOpen, closeDrawer, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();

  if (!isDrawerOpen) return null;

  const handleCheckout = () => {
    closeDrawer();
    navigate('/checkout');
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDrawer();
      }}
    >
      <div className="drawer-panel">
        <div
          style={{
            padding: '1.15rem 1.25rem',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Your Cart ({summary.item_count})</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={closeDrawer} aria-label="Close cart drawer">
            ✕
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', paddingBlock: '2.5rem', color: 'var(--color-ink-muted)' }}>
              <p>Your cart is empty.</p>
              <Link to="/products" className="btn btn-primary btn-sm" onClick={closeDrawer}>
                Browse Products
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  gap: '0.85rem',
                  paddingBottom: '0.9rem',
                  borderBottom: '1px solid var(--color-border)'
                }}
              >
                <img
                  src={item.image_url}
                  alt={item.name}
                  style={{ width: 68, height: 68, borderRadius: 10, objectFit: 'cover', background: '#f1f5f9' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{item.name}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--color-ink-muted)', marginBottom: '0.45rem' }}>
                    {formatCurrency(item.price_cents, item.currency)}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div className="qty-control">
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span className="qty-value">{item.quantity}</span>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeItem(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div style={{ padding: '1.25rem', borderTop: '1px solid var(--color-border)', background: 'var(--color-bg)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.92rem' }}>
              <span>Subtotal</span>
              <strong>{formatCurrency(summary.subtotal_cents)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.9rem', fontSize: '0.85rem', color: 'var(--color-ink-muted)' }}>
              <span>Shipping</span>
              <span>{summary.shipping_cents === 0 ? 'Free' : formatCurrency(summary.shipping_cents)}</span>
            </div>
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              <button type="button" className="btn btn-primary btn-full" onClick={handleCheckout}>
                Proceed to Checkout
              </button>
              <Link to="/cart" className="btn btn-secondary btn-full" onClick={closeDrawer}>
                View Full Cart
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
