export function FormField({ id, label, name, type = 'text', value, error, placeholder, autoComplete, onChange }) {
  const errorId = `${id}-error`;
  return (
    <div className="form-field">
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`form-input${error ? ' has-error' : ''}`}
      />
      {error && (
        <span id={errorId} className="form-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function PersonalDetailsFields({ values, errors, onChange }) {
  return (
    <div className="form-grid">
      <FormField
        id="checkout-full-name"
        label="Full Name"
        name="full_name"
        value={values.full_name}
        error={errors.full_name}
        placeholder="e.g. Aarav Sharma"
        autoComplete="name"
        onChange={onChange}
      />
      <div className="form-grid form-grid-2">
        <FormField
          id="checkout-email"
          label="Email Address"
          name="email"
          type="email"
          value={values.email}
          error={errors.email}
          placeholder="aarav@example.com"
          autoComplete="email"
          onChange={onChange}
        />
        <FormField
          id="checkout-phone"
          label="Phone Number"
          name="phone"
          type="tel"
          value={values.phone}
          error={errors.phone}
          placeholder="10-digit mobile number"
          autoComplete="tel"
          onChange={onChange}
        />
      </div>
    </div>
  );
}

export function DeliveryDetailsFields({ values, errors, onChange }) {
  return (
    <div className="form-grid">
      <FormField
        id="checkout-address"
        label="Delivery Address"
        name="address"
        value={values.address}
        error={errors.address}
        placeholder="House / Flat No., Street, Landmark"
        autoComplete="street-address"
        onChange={onChange}
      />
      <div className="form-grid form-grid-3">
        <FormField
          id="checkout-city"
          label="City"
          name="city"
          value={values.city}
          error={errors.city}
          placeholder="Bengaluru"
          autoComplete="address-level2"
          onChange={onChange}
        />
        <FormField
          id="checkout-state"
          label="State"
          name="state"
          value={values.state}
          error={errors.state}
          placeholder="Karnataka"
          autoComplete="address-level1"
          onChange={onChange}
        />
        <FormField
          id="checkout-pincode"
          label="PIN Code"
          name="pincode"
          value={values.pincode}
          error={errors.pincode}
          placeholder="560038"
          autoComplete="postal-code"
          onChange={onChange}
        />
      </div>
    </div>
  );
}
