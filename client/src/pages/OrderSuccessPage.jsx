import { Link, useLocation } from 'react-router-dom';
import { formatCurrency } from '../utils/formatters.js';

export function OrderSuccessPage() {
  const { state } = useLocation();
  const order = state?.order;
  const items = state?.items || [];

  if (!order) {
    return (
      <div className="container">
        <div className="card card-padded" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
          <h1>Order Confirmation</h1>
          <p style={{ color: 'var(--color-ink-muted)' }}>
            No recent order found in this view. Explore our catalog to place a new demo order.
          </p>
          <Link to="/products" className="btn btn-primary">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <div className="card card-padded">
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <span className="badge badge-success" style={{ marginBottom: '0.75rem' }}>
            Demo Order Confirmed
          </span>
          <h1 style={{ marginBottom: '0.35rem' }}>Thank You for Your Order!</h1>
          <p style={{ color: 'var(--color-ink-muted)', marginBottom: '0.5rem' }}>
            Order Reference: <strong>{order.order_number}</strong>
          </p>
          <span className="badge badge-primary">
            Completed via {order.variant === 'checkout_b' ? 'Checkout B (3-Step)' : 'Checkout A (Single-Page)'}
          </span>
        </div>

        {items.length > 0 && (
          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1rem', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.05rem' }}>Order Items</h2>
            {items.map((item) => (
              <div
                key={item.id}
                style={{ display: 'flex', justifyContent: 'space-between', paddingBlock: '0.4rem', fontSize: '0.94rem' }}
              >
                <span>{item.name} &times; {item.quantity}</span>
                <strong>{formatCurrency(item.price_cents * item.quantity, order.currency)}</strong>
              </div>
            ))}
          </div>
        )}

        <div
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: '1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
            fontSize: '0.95rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-ink-muted)' }}>
            <span>Subtotal</span>
            <span>{formatCurrency(order.subtotal_cents, order.currency)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-ink-muted)' }}>
            <span>Shipping</span>
            <span>{order.shipping_cents === 0 ? 'Free' : formatCurrency(order.shipping_cents, order.currency)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.1rem', marginTop: '0.35rem' }}>
            <span>Total Paid (Demo)</span>
            <span>{formatCurrency(order.total_cents, order.currency)}</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center', marginTop: '1.75rem' }}>
          <Link to="/products" className="btn btn-primary">
            Continue Shopping
          </Link>
          <Link to="/admin" className="btn btn-secondary">
            View Conversion in Admin Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
