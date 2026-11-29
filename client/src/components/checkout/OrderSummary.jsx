import { formatCurrency } from '../../utils/formatters.js';

export function OrderSummary({ items, summary, title = 'Order Summary' }) {
  return (
    <aside className="card card-padded" aria-label={title}>
      <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>{title}</h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.25rem' }}>
        {items.map((item) => (
          <div
            key={item.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              paddingBottom: '0.75rem',
              borderBottom: '1px solid var(--color-border)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
              <img
                src={item.image_url}
                alt={item.name}
                style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', background: '#f1f5f9' }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{item.name}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-muted)' }}>
                  Qty: {item.quantity} &times; {formatCurrency(item.price_cents, item.currency)}
                </div>
              </div>
            </div>
            <strong style={{ fontSize: '0.94rem' }}>
              {formatCurrency(item.price_cents * item.quantity, item.currency)}
            </strong>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.94rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-ink-muted)' }}>
          <span>Subtotal ({summary.item_count} {summary.item_count === 1 ? 'item' : 'items'})</span>
          <span>{formatCurrency(summary.subtotal_cents)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-ink-muted)' }}>
          <span>Shipping</span>
          <span>{summary.shipping_cents === 0 ? 'Free' : formatCurrency(summary.shipping_cents)}</span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            paddingTop: '0.75rem',
            marginTop: '0.35rem',
            borderTop: '1px solid var(--color-border)',
            fontSize: '1.1rem',
            fontWeight: 700
          }}
        >
          <span>Total</span>
          <span>{formatCurrency(summary.total_cents)}</span>
        </div>
      </div>

      <p style={{ marginTop: '0.9rem', marginBottom: 0, fontSize: '0.8rem', color: 'var(--color-ink-subtle)' }}>
        Free shipping on orders ₹5,000 and above. Demo checkout &mdash; no real payment is charged.
      </p>
    </aside>
  );
}
