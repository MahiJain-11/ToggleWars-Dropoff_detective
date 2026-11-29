import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { calculateOrderTotals } from '../services/orderService.js';
import { validateCustomerDetails } from '../utils/validators.js';

const MOCK_PRODUCTS = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    slug: 'aether-anc-headphones',
    name: 'Aether Pro ANC Headphones',
    short_description: 'Wireless ANC headphones',
    description: 'Detailed description',
    category: 'Audio',
    price_cents: 1299900,
    currency: 'INR',
    image_url: '/images/products/headphones.svg',
    gallery_urls: ['/images/products/headphones.svg'],
    stock_quantity: 10,
    rating: 4.8,
    is_featured: true
  },
  {
    id: '11111111-1111-4111-8111-111111111107',
    slug: 'terra-insulated-tumbler',
    name: 'Terra Ceramic-Lined Tumbler',
    short_description: 'Ceramic insulated tumbler',
    description: 'Detailed description',
    category: 'Lifestyle',
    price_cents: 189900,
    currency: 'INR',
    image_url: '/images/products/tumbler.svg',
    gallery_urls: ['/images/products/tumbler.svg'],
    stock_quantity: 5,
    rating: 4.8,
    is_featured: false
  }
];

function createInMemoryStore() {
  const orders = new Map();
  return {
    productRepo: {
      async listActive({ category } = {}) {
        return category && category !== 'all'
          ? MOCK_PRODUCTS.filter((p) => p.category === category)
          : MOCK_PRODUCTS;
      },
      async findBySlugOrId(slugOrId) {
        return MOCK_PRODUCTS.find((p) => p.id === slugOrId || p.slug === slugOrId) || null;
      },
      async findManyByIds(ids) {
        return MOCK_PRODUCTS.filter((p) => ids.includes(p.id));
      }
    },
    orderRepo: {
      async findByCheckoutAttemptId(attemptId) {
        return orders.get(attemptId) || null;
      },
      async createOrder({ order }) {
        const created = { id: '99999999-9999-4999-8999-999999999901', ...order, created_at: new Date().toISOString() };
        orders.set(order.checkout_attempt_id, created);
        return created;
      }
    }
  };
}

describe('Module 2: Validators & Order Calculations', () => {
  it('validates complete customer details and rejects bad PIN or email', () => {
    const valid = validateCustomerDetails({
      full_name: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '9876543210',
      address: '42 MG Road, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038'
    });
    expect(valid.valid).toBe(true);

    const invalid = validateCustomerDetails({
      full_name: 'A',
      email: 'bad-email',
      phone: '123',
      address: '42',
      city: '',
      state: 'K',
      pincode: '5600'
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBe(7);
  });

  it('calculates free shipping above threshold and standard shipping below', () => {
    const below = calculateOrderTotals([{ line_total_cents: 189900 }]);
    expect(below.shipping_cents).toBe(9900);
    expect(below.total_cents).toBe(199800);

    const above = calculateOrderTotals([{ line_total_cents: 1299900 }]);
    expect(above.shipping_cents).toBe(0);
    expect(above.total_cents).toBe(1299900);
  });
});

describe('Module 2: Storefront & Order REST APIs', () => {
  let app;

  beforeEach(() => {
    const store = createInMemoryStore();
    app = createApp({
      supabase: null,
      productRepo: store.productRepo,
      orderRepo: store.orderRepo
    });
  });

  it('GET /api/health returns ok status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  it('GET /api/products filters by category and returns 404 on unknown slug', async () => {
    const all = await request(app).get('/api/products');
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);

    const audio = await request(app).get('/api/products?category=Audio');
    expect(audio.status).toBe(200);
    expect(audio.body.data).toHaveLength(1);

    const missing = await request(app).get('/api/products/non-existent');
    expect(missing.status).toBe(404);
  });

  it('POST /api/orders calculates authoritative price server-side and deduplicates attempt', async () => {
    const payload = {
      checkout_attempt_id: '8f14e45f-ceea-467a-9a12-1234567890ab',
      visitor_id: '550e8400-e29b-41d4-a716-446655440000',
      session_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      variant: 'checkout_a',
      customer: {
        full_name: 'Aarav Sharma',
        email: 'aarav@example.com',
        phone: '9876543210',
        address: '42 MG Road, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038'
      },
      items: [{ product_id: '11111111-1111-4111-8111-111111111107', quantity: 2 }]
    };

    const first = await request(app).post('/api/orders').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.data.subtotal_cents).toBe(379800);
    expect(first.body.data.shipping_cents).toBe(9900);
    expect(first.body.data.total_cents).toBe(389700);
    expect(first.body.deduplicated).toBe(false);

    const duplicate = await request(app).post('/api/orders').send(payload);
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.deduplicated).toBe(true);
    expect(duplicate.body.data.order_number).toBe(first.body.data.order_number);
  });

  it('POST /api/orders rejects invalid customer fields with 400', async () => {
    const res = await request(app).post('/api/orders').send({
      checkout_attempt_id: '8f14e45f-ceea-467a-9a12-1234567890ab',
      visitor_id: '550e8400-e29b-41d4-a716-446655440000',
      session_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      customer: { full_name: 'A', email: 'bad', phone: '12', address: 'x', city: 'y', state: 'z', pincode: '1' },
      items: [{ product_id: '11111111-1111-4111-8111-111111111107', quantity: 1 }]
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
