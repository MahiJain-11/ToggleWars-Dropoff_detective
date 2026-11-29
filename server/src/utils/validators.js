const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_DIGITS_REGEX = /^\d{10,15}$/;
const PINCODE_REGEX = /^\d{6}$/;

export const ALLOWED_EVENTS = Object.freeze([
  'page_view',
  'product_view',
  'add_to_cart',
  'experiment_exposed',
  'checkout_started',
  'personal_details_completed',
  'delivery_details_completed',
  'checkout_completed',
  'checkout_abandoned'
]);

export const ALLOWED_VARIANTS = Object.freeze(['checkout_a', 'checkout_b']);

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function cleanText(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

export function normalizePhone(value) {
  return typeof value === 'string' ? value.replace(/[\s\-()+]/g, '') : '';
}

/**
 * Validates customer personal + delivery details identically for Checkout A and Checkout B.
 */
export function validateCustomerDetails(customer = {}) {
  const errors = [];
  const fullName = cleanText(customer.full_name);
  const email = cleanText(customer.email).toLowerCase();
  const phone = normalizePhone(customer.phone);
  const address = cleanText(customer.address);
  const city = cleanText(customer.city);
  const state = cleanText(customer.state);
  const pincode = cleanText(customer.pincode);

  if (fullName.length < 2 || fullName.length > 100) {
    errors.push({ field: 'full_name', message: 'Full name must be between 2 and 100 characters.' });
  }
  if (!EMAIL_REGEX.test(email) || email.length > 150) {
    errors.push({ field: 'email', message: 'Enter a valid email address.' });
  }
  if (!PHONE_DIGITS_REGEX.test(phone)) {
    errors.push({ field: 'phone', message: 'Phone number must contain 10 to 15 digits.' });
  }
  if (address.length < 5 || address.length > 250) {
    errors.push({ field: 'address', message: 'Delivery address must be between 5 and 250 characters.' });
  }
  if (city.length < 2 || city.length > 80) {
    errors.push({ field: 'city', message: 'City must be between 2 and 80 characters.' });
  }
  if (state.length < 2 || state.length > 80) {
    errors.push({ field: 'state', message: 'State must be between 2 and 80 characters.' });
  }
  if (!PINCODE_REGEX.test(pincode)) {
    errors.push({ field: 'pincode', message: 'PIN code must be exactly 6 digits.' });
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      full_name: fullName,
      email,
      phone,
      address,
      city,
      state,
      pincode
    }
  };
}

export function validateOrderItems(items) {
  const errors = [];
  if (!Array.isArray(items) || items.length === 0) {
    return { valid: false, errors: [{ field: 'items', message: 'Order must contain at least one item.' }], sanitized: [] };
  }
  if (items.length > 50) {
    return { valid: false, errors: [{ field: 'items', message: 'Order cannot exceed 50 line items.' }], sanitized: [] };
  }

  const merged = new Map();
  items.forEach((item, index) => {
    const productId = item?.product_id;
    const quantity = Number(item?.quantity);
    if (!isUuid(productId)) {
      errors.push({ field: `items[${index}].product_id`, message: 'Invalid product_id UUID.' });
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      errors.push({ field: `items[${index}].quantity`, message: 'Quantity must be an integer between 1 and 20.' });
      return;
    }
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  });

  const sanitized = Array.from(merged.entries()).map(([product_id, quantity]) => ({ product_id, quantity }));
  return { valid: errors.length === 0, errors, sanitized };
}

export function validateEventPayload(payload = {}) {
  const errors = [];
  const idempotencyKey = cleanText(payload.idempotency_key);
  const eventName = cleanText(payload.event_name);
  const visitorId = payload.visitor_id;
  const sessionId = payload.session_id;
  const checkoutAttemptId = payload.checkout_attempt_id ?? null;
  const variant = payload.variant ?? null;
  const productId = payload.product_id ?? null;
  const orderId = payload.order_id ?? null;

  if (!idempotencyKey || idempotencyKey.length > 200) {
    errors.push({ field: 'idempotency_key', message: 'idempotency_key is required (max 200 chars).' });
  }
  if (!ALLOWED_EVENTS.includes(eventName)) {
    errors.push({ field: 'event_name', message: 'Unsupported analytics event_name.' });
  }
  if (!isUuid(visitorId)) {
    errors.push({ field: 'visitor_id', message: 'visitor_id must be a valid UUID.' });
  }
  if (!isUuid(sessionId)) {
    errors.push({ field: 'session_id', message: 'session_id must be a valid UUID.' });
  }
  if (checkoutAttemptId !== null && !isUuid(checkoutAttemptId)) {
    errors.push({ field: 'checkout_attempt_id', message: 'checkout_attempt_id must be a valid UUID.' });
  }
  if (variant !== null && !ALLOWED_VARIANTS.includes(variant)) {
    errors.push({ field: 'variant', message: 'variant must be checkout_a or checkout_b.' });
  }
  if (productId !== null && !isUuid(productId)) {
    errors.push({ field: 'product_id', message: 'product_id must be a valid UUID.' });
  }
  if (orderId !== null && !isUuid(orderId)) {
    errors.push({ field: 'order_id', message: 'order_id must be a valid UUID.' });
  }

  const metadata =
    payload.metadata && typeof payload.metadata === 'object' && !Array.isArray(payload.metadata)
      ? payload.metadata
      : {};

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      idempotency_key: idempotencyKey,
      event_name: eventName,
      visitor_id: visitorId,
      session_id: sessionId,
      checkout_attempt_id: checkoutAttemptId,
      experiment_key: cleanText(payload.experiment_key) || 'checkout_experience',
      variant,
      product_id: productId,
      order_id: orderId,
      page_path: cleanText(payload.page_path).slice(0, 255) || null,
      metadata
    }
  };
}
