import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CartProvider } from '../context/CartContext.jsx';
import { ProductCard } from '../components/storefront/ProductCard.jsx';
import { CartDrawer } from '../components/storefront/CartDrawer.jsx';
import { Navbar } from '../components/layout/Navbar.jsx';
import { validatePersonalDetails, validateDeliveryDetails } from '../utils/validation.js';
import { computeCartSummary, formatCurrency } from '../utils/formatters.js';

const SAMPLE_PRODUCT = {
  id: '11111111-1111-4111-8111-111111111101',
  slug: 'aether-anc-headphones',
  name: 'Aether Pro ANC Headphones',
  short_description: 'Wireless ANC headphones',
  category: 'Audio',
  price_cents: 1299900,
  currency: 'INR',
  image_url: '/images/products/headphones.svg',
  rating: 4.8
};

describe('Module 3: Storefront & Cart Interactions', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('adds product to cart, opens drawer, and updates quantity', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CartProvider>
          <Navbar />
          <ProductCard product={SAMPLE_PRODUCT} />
          <CartDrawer />
        </CartProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    expect(screen.getByRole('dialog', { name: /shopping cart/i })).toBeInTheDocument();
    expect(screen.getByText('Your Cart (1)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /increase quantity of aether pro anc headphones/i }));
    expect(screen.getByText('Your Cart (2)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /remove/i }));
    expect(screen.getByText('Your cart is empty.')).toBeInTheDocument();
  });

  it('validates personal & delivery steps and formats currency accurately', () => {
    expect(Object.keys(validatePersonalDetails({ full_name: 'Riya Patel', email: 'riya@test.com', phone: '9876543210' }))).toHaveLength(0);
    const personalErrors = validatePersonalDetails({ full_name: 'R', email: 'nope', phone: '12' });
    expect(personalErrors).toHaveProperty('full_name');
    expect(personalErrors).toHaveProperty('email');
    expect(personalErrors).toHaveProperty('phone');
    expect(personalErrors).not.toHaveProperty('pincode');
    expect(Object.keys(validateDeliveryDetails({ address: '12 Park Street', city: 'Kolkata', state: 'West Bengal', pincode: '700016' }))).toHaveLength(0);
    expect(validateDeliveryDetails({ address: '1', city: 'A', state: 'B', pincode: '12ab' })).toHaveProperty('pincode');

    const summary = computeCartSummary([{ price_cents: 189900, quantity: 1 }]);
    expect(summary.shipping_cents).toBe(9900);
    expect(summary.total_cents).toBe(199800);
    expect(formatCurrency(1299900)).toContain('12,999');
  });
});
