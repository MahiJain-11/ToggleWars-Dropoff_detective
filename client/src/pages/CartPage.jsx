import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { OrderSummary } from '../components/checkout/OrderSummary.jsx';
import { formatCurrency } from '../utils/formatters.js';

export function CartPage() {
  const { items, summary, updateQuantity, removeItem, clearCart } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="container">
        <div className="card card-padded" style={{ textAlign: 'center', paddingBlock: '3.5rem' }}>
          <h1>Your Shopping Cart is Empty</h1>
          <p style={{ color: 'var(--color-ink-muted)', maxWidth: '46ch', marginInline: 'auto' }}>
            Add products from our catalog to preview Checkout A or Checkout B in the A/B experiment.
          </p>
          <Link to="/products" className="btn btn-primary btn-lg">
            Explore Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.5rem'
        }}
      >
        <h1 style={{ margin: 0 }}>Shopping Cart</h1>
        <button type="button" className="btn btn-ghost btn-sm" onClick={clearCart}>
          Clear Cart
        </button>
      </div>

      <div className="checkout-layout">
        <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {items.map((item) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                paddingBottom: '1rem',
                borderBottom: '1px solid var(--color-border)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <img
                  src={item.image_url}
                  alt={item.name}
                  style={{ width: 76, height: 76, borderRadius: 12, objectFit: 'cover', background: '#f1f5f9' }}
                />
                <div>
                  <Link to={`/products/${item.slug}`} style={{ fontWeight: 700, fontSize: '1rem' }}>
                    {item.name}
                  </Link>
                  <div style={{ fontSize: '0.88rem', color: 'var(--color-ink-muted)' }}>
                    {formatCurrency(item.price_cents, item.currency)} each
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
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

                <strong style={{ minWidth: 85, textAlign: 'right' }}>
                  {formatCurrency(item.price_cents * item.quantity, item.currency)}
                </strong>

                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeItem(item.id)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <OrderSummary items={items} summary={summary} />
          <button type="button" className="btn btn-primary btn-lg btn-full" onClick={() => navigate('/checkout')}>
            Proceed to Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
