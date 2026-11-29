import { useState } from 'react';
import {
  DeliveryDetailsFields,
  PersonalDetailsFields
} from '../components/checkout/CheckoutFormFields.jsx';
import { OrderSummary } from '../components/checkout/OrderSummary.jsx';
import {
  validateDeliveryDetails,
  validatePersonalDetails
} from '../utils/validation.js';
import { formatCurrency } from '../utils/formatters.js';

const INITIAL_FORM = {
  full_name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  pincode: ''
};

const STEPS = [
  { id: 1, label: 'Personal Details' },
  { id: 2, label: 'Delivery Details' },
  { id: 3, label: 'Order Review' }
];

export function CheckoutB({
  items,
  summary,
  onSubmitOrder,
  onStepCompleted,
  submitting,
  submitError
}) {
  const [step, setStep] = useState(1);
  const [values, setValues] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleNextFromStep1 = () => {
    const stepErrors = validatePersonalDetails(values);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    if (onStepCompleted) {
      onStepCompleted('personal_details_completed', { flow: 'checkout_b', step: 1 });
    }
    setStep(2);
  };

  const handleNextFromStep2 = () => {
    const stepErrors = validateDeliveryDetails(values);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    if (onStepCompleted) {
      onStepCompleted('delivery_details_completed', { flow: 'checkout_b', step: 2 });
    }
    setStep(3);
  };

  const handleBack = () => {
    setErrors({});
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    const allErrors = {
      ...validatePersonalDetails(values),
      ...validateDeliveryDetails(values)
    };
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      return;
    }
    await onSubmitOrder(values);
  };

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <span className="badge badge-primary">Variant B &bull; Guided 3-Step Checkout</span>
        <h1 style={{ fontSize: '1.5rem', marginTop: '0.4rem', marginBottom: '0.85rem' }}>Checkout</h1>
      </div>

      <ol className="stepper" aria-label="Checkout Progress" style={{ listStyle: 'none', padding: 0 }}>
        {STEPS.map((s) => {
          const statusClass = s.id === step ? 'active' : s.id < step ? 'completed' : '';
          return (
            <li key={s.id} className={`step-item ${statusClass}`} aria-current={s.id === step ? 'step' : undefined}>
              <span className="step-circle">
                <span>{s.id < step ? '✓' : s.id}</span>
              </span>
              <span>{s.label}</span>
            </li>
          );
        })}
      </ol>

      <div className="checkout-layout">
        <div className="card card-padded">
          {submitError && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
              {submitError}
            </div>
          )}

          {step === 1 && (
            <div aria-label="Step 1: Personal Details">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '0.9rem' }}>Step 1 of 3: Personal Details</h2>
              <PersonalDetailsFields values={values} errors={errors} onChange={handleChange} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-primary btn-lg" onClick={handleNextFromStep1}>
                  Next: Delivery Details &rarr;
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div aria-label="Step 2: Delivery Details">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '0.9rem' }}>Step 2 of 3: Delivery Details</h2>
              <DeliveryDetailsFields values={values} errors={errors} onChange={handleChange} />
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary btn-lg" onClick={handleBack}>
                  &larr; Back
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={handleNextFromStep2}>
                  Continue to Review &rarr;
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <form onSubmit={handleConfirm} aria-label="Step 3: Order Review">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '0.9rem' }}>Step 3 of 3: Order Review</h2>

              <div
                style={{
                  background: 'var(--color-bg)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '1rem',
                  marginBottom: '1rem'
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Customer &amp; Shipping Details</div>
                <div style={{ fontSize: '0.92rem', color: 'var(--color-ink-muted)' }}>
                  <div><strong>Name:</strong> {values.full_name}</div>
                  <div><strong>Email:</strong> {values.email}</div>
                  <div><strong>Phone:</strong> {values.phone}</div>
                  <div>
                    <strong>Address:</strong> {values.address}, {values.city}, {values.state} &ndash; {values.pincode}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: 'var(--color-bg)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '1rem',
                  marginBottom: '1.25rem'
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Items &amp; Total Amount</div>
                {items.map((item) => (
                  <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.3rem' }}>
                    <span>{item.name} &times; {item.quantity}</span>
                    <strong>{formatCurrency(item.price_cents * item.quantity, item.currency)}</strong>
                  </div>
                ))}
                <div style={{ borderTop: '1px solid var(--color-border)', marginTop: '0.5rem', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                  <span>Total Payable (Demo)</span>
                  <span>{formatCurrency(summary.total_cents)}</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
                <button type="button" className="btn btn-secondary btn-lg" onClick={handleBack} disabled={submitting}>
                  &larr; Back
                </button>
                <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                  {submitting ? 'Confirming Demo Order...' : 'Confirm & Place Order'}
                </button>
              </div>
            </form>
          )}
        </div>

        <OrderSummary items={items} summary={summary} />
      </div>
    </div>
  );
}
