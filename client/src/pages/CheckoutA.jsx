import { useState } from 'react';
import {
  DeliveryDetailsFields,
  PersonalDetailsFields
} from '../components/checkout/CheckoutFormFields.jsx';
import { OrderSummary } from '../components/checkout/OrderSummary.jsx';
import { validateAllCheckoutDetails } from '../utils/validation.js';

const INITIAL_FORM = {
  full_name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  pincode: ''
};

export function CheckoutA({
  items,
  summary,
  onSubmitOrder,
  onStepCompleted,
  submitting,
  submitError
}) {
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateAllCheckoutDetails(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    if (onStepCompleted) {
      onStepCompleted('personal_details_completed', { flow: 'checkout_a' });
      onStepCompleted('delivery_details_completed', { flow: 'checkout_a' });
    }

    await onSubmitOrder(values);
  };

  return (
    <div className="checkout-layout">
      <form className="card card-padded" onSubmit={handleSubmit} noValidate aria-label="Single-Page Checkout">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <span className="badge badge-neutral">Variant A &bull; Express Single-Page</span>
            <h1 style={{ fontSize: '1.5rem', marginTop: '0.4rem', marginBottom: 0 }}>Checkout</h1>
          </div>
        </div>

        {submitError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
            {submitError}
          </div>
        )}

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>1. Personal Information</h2>
          <PersonalDetailsFields values={values} errors={errors} onChange={handleChange} />
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>2. Delivery Address</h2>
          <DeliveryDetailsFields values={values} errors={errors} onChange={handleChange} />
        </section>

        <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={submitting}>
          {submitting ? 'Placing Demo Order...' : 'Place Order'}
        </button>
      </form>

      <OrderSummary items={items} summary={summary} />
    </div>
  );
}
