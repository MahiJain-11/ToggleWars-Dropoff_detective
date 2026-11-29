export const FREE_SHIPPING_THRESHOLD_CENTS = 500000; // ₹5,000
export const STANDARD_SHIPPING_CENTS = 9900; // ₹99

export function formatCurrency(cents, currency = 'INR') {
  const amount = Number(cents || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2
  }).format(amount);
}

export function formatPercent(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return '0.0%';
  return `${num.toFixed(1)}%`;
}

export function formatDateShort(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function computeCartSummary(items = []) {
  const subtotal_cents = items.reduce(
    (sum, item) => sum + Number(item.price_cents || 0) * Number(item.quantity || 0),
    0
  );
  const shipping_cents =
    subtotal_cents === 0 || subtotal_cents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
  const tax_cents = 0;
  const total_cents = subtotal_cents + shipping_cents + tax_cents;
  const item_count = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return { subtotal_cents, shipping_cents, tax_cents, total_cents, item_count };
}
