const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_DIGITS_REGEX = /^\d{10,15}$/;
const PINCODE_REGEX = /^\d{6}$/;

export function normalizePhone(value) {
  return typeof value === 'string' ? value.replace(/[\s\-()+]/g, '') : '';
}

export function validatePersonalDetails(values = {}) {
  const errors = {};
  const fullName = (values.full_name || '').trim();
  const email = (values.email || '').trim().toLowerCase();
  const phone = normalizePhone(values.phone || '');

  if (fullName.length < 2 || fullName.length > 100) {
    errors.full_name = 'Full name must be between 2 and 100 characters.';
  }
  if (!EMAIL_REGEX.test(email) || email.length > 150) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!PHONE_DIGITS_REGEX.test(phone)) {
    errors.phone = 'Phone number must be 10 to 15 digits.';
  }

  return errors;
}

export function validateDeliveryDetails(values = {}) {
  const errors = {};
  const address = (values.address || '').trim();
  const city = (values.city || '').trim();
  const state = (values.state || '').trim();
  const pincode = (values.pincode || '').trim();

  if (address.length < 5 || address.length > 250) {
    errors.address = 'Delivery address must be between 5 and 250 characters.';
  }
  if (city.length < 2 || city.length > 80) {
    errors.city = 'City must be between 2 and 80 characters.';
  }
  if (state.length < 2 || state.length > 80) {
    errors.state = 'State must be between 2 and 80 characters.';
  }
  if (!PINCODE_REGEX.test(pincode)) {
    errors.pincode = 'PIN code must be exactly 6 digits.';
  }

  return errors;
}

export function validateAllCheckoutDetails(values = {}) {
  return {
    ...validatePersonalDetails(values),
    ...validateDeliveryDetails(values)
  };
}
