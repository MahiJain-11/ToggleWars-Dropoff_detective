import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CartProvider } from '../context/CartContext.jsx';
import { ExperimentProvider } from '../context/ExperimentContext.jsx';
import { CheckoutPage } from '../pages/CheckoutPage.jsx';
import { OrderSuccessPage } from '../pages/OrderSuccessPage.jsx';

const CART_ITEM = {
  id: '11111111-1111-4111-8111-111111111101',
  slug: 'aether-anc-headphones',
  name: 'Aether Pro ANC Headphones',
  price_cents: 1299900,
  currency: 'INR',
  image_url: '/images/products/headphones.svg',
  category: 'Audio',
  quantity: 1
};

describe('Modules 5 & 6: Checkout A & Checkout B Workflows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('ecom_ab_cart_v1', JSON.stringify([CART_ITEM]));
    vi.restoreAllMocks();
  });

  it('Checkout A validates all fields before submitting and navigates on valid order', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/orders')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            data: {
              id: 'order-1',
              order_number: 'ORD-20261129-A1B2',
              variant: 'checkout_a',
              subtotal_cents: 1299900,
              shipping_cents: 0,
              total_cents: 1299900,
              currency: 'INR'
            }
          })
        };
      }
      return { ok: true, status: 201, json: async () => ({ success: true }) };
    });

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <ExperimentProvider initialVariantOverride="checkout_a">
          <CartProvider>
            <Routes>
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/order-success" element={<OrderSuccessPage />} />
            </Routes>
          </CartProvider>
        </ExperimentProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/variant a/i)).toBeInTheDocument();

    // Submit empty -> validation errors appear and order is not placed
    await user.click(screen.getByRole('button', { name: /place order/i }));
    expect(screen.getByText(/full name must be between 2 and 100/i)).toBeInTheDocument();
    expect(screen.getByText(/pin code must be exactly 6 digits/i)).toBeInTheDocument();

    // Fill all fields cleanly
    await user.type(screen.getByLabelText(/full name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/phone number/i), '9876543210');
    await user.type(screen.getByLabelText(/delivery address/i), '42 MG Road, Indiranagar');
    await user.type(screen.getByLabelText(/city/i), 'Bengaluru');
    await user.type(screen.getByLabelText(/state/i), 'Karnataka');
    await user.type(screen.getByLabelText(/pin code/i), '560038');

    await user.click(screen.getByRole('button', { name: /place order/i }));
    expect(await screen.findByText(/thank you for your order/i)).toBeInTheDocument();
    expect(screen.getByText('ORD-20261129-A1B2')).toBeInTheDocument();
  });

  it('Checkout B blocks invalid step progression, preserves values on Back, and submits on Step 3', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/orders')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            data: {
              id: 'order-2',
              order_number: 'ORD-20261129-B3C4',
              variant: 'checkout_b',
              subtotal_cents: 1299900,
              shipping_cents: 0,
              total_cents: 1299900,
              currency: 'INR'
            }
          })
        };
      }
      return { ok: true, status: 201, json: async () => ({ success: true }) };
    });

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <ExperimentProvider initialVariantOverride="checkout_b">
          <CartProvider>
            <Routes>
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/order-success" element={<OrderSuccessPage />} />
            </Routes>
          </CartProvider>
        </ExperimentProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/variant b/i)).toBeInTheDocument();
    expect(screen.getByText(/step 1 of 3: personal details/i)).toBeInTheDocument();

    // Invalid progression on Step 1 stays on Step 1
    await user.click(screen.getByRole('button', { name: /next: delivery details/i }));
    expect(screen.getByText(/step 1 of 3: personal details/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();

    // Complete Step 1
    await user.type(screen.getByLabelText(/full name/i), 'Neha Verma');
    await user.type(screen.getByLabelText(/email address/i), 'neha@example.com');
    await user.type(screen.getByLabelText(/phone number/i), '9876501234');
    await user.click(screen.getByRole('button', { name: /next: delivery details/i }));

    // Now on Step 2
    expect(screen.getByText(/step 2 of 3: delivery details/i)).toBeInTheDocument();

    // Invalid progression on Step 2 stays on Step 2
    await user.click(screen.getByRole('button', { name: /continue to review/i }));
    expect(screen.getByText(/step 2 of 3: delivery details/i)).toBeInTheDocument();
    expect(screen.getByText(/pin code must be exactly 6 digits/i)).toBeInTheDocument();

    // Fill Step 2, go Back to Step 1, verify Step 1 preserved, go Next, verify Step 2 preserved
    await user.type(screen.getByLabelText(/delivery address/i), '18 Park Avenue');
    await user.type(screen.getByLabelText(/city/i), 'Mumbai');
    await user.type(screen.getByLabelText(/state/i), 'Maharashtra');
    await user.type(screen.getByLabelText(/pin code/i), '400001');

    await user.click(screen.getByRole('button', { name: /back/i }));
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Neha Verma');
    expect(screen.getByLabelText(/email address/i)).toHaveValue('neha@example.com');

    await user.click(screen.getByRole('button', { name: /next: delivery details/i }));
    expect(screen.getByLabelText(/delivery address/i)).toHaveValue('18 Park Avenue');
    expect(screen.getByLabelText(/pin code/i)).toHaveValue('400001');

    // Continue to Step 3 Order Review
    await user.click(screen.getByRole('button', { name: /continue to review/i }));
    expect(screen.getByText(/step 3 of 3: order review/i)).toBeInTheDocument();
    expect(screen.getByText(/neha@example.com/i)).toBeInTheDocument();
    expect(screen.getByText(/400001/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm & place order/i }));
    expect(await screen.findByText(/thank you for your order/i)).toBeInTheDocument();
    expect(screen.getByText('ORD-20261129-B3C4')).toBeInTheDocument();
  });
});
