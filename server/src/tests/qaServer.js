/**
 * Temporary in-memory QA server for local browser E2E verification when
 * Supabase credentials are not yet configured in server/.env.
 * Never used in production (see server/src/server.js).
 */
import crypto from 'node:crypto';
import { createApp } from '../app.js';

const PRODUCTS = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    slug: 'aether-anc-headphones',
    name: 'Aether Pro ANC Headphones',
    short_description: 'Studio-grade wireless over-ear headphones with 42-hour battery and adaptive noise cancellation.',
    description: 'Engineered with custom 40mm beryllium drivers, hybrid active noise cancellation, multipoint Bluetooth 5.4, and memory-foam protein leather ear cushions.',
    category: 'Audio',
    price_cents: 1299900,
    currency: 'INR',
    image_url: '/images/products/headphones.svg',
    gallery_urls: ['/images/products/headphones.svg'],
    stock_quantity: 45,
    rating: 4.8,
    is_featured: true
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    slug: 'lumina-mechanical-keyboard',
    name: 'Lumina 75% Mechanical Keyboard',
    short_description: 'Hot-swappable aluminum wireless keyboard with tactile switches and PBT keycaps.',
    description: 'CNC-machined anodized aluminum frame with gasket-mounted acoustics and tri-mode connectivity.',
    category: 'Workspace',
    price_cents: 849900,
    currency: 'INR',
    image_url: '/images/products/keyboard.svg',
    gallery_urls: ['/images/products/keyboard.svg'],
    stock_quantity: 60,
    rating: 4.7,
    is_featured: true
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    slug: 'chrono-minimal-smartwatch',
    name: 'Chrono S2 Minimalist Watch',
    short_description: 'AMOLED fitness & notification timepiece with sapphire glass and 14-day battery.',
    description: 'Crafted in brushed titanium with sapphire crystal glass and continuous fitness tracking.',
    category: 'Wearables',
    price_cents: 1099900,
    currency: 'INR',
    image_url: '/images/products/watch.svg',
    gallery_urls: ['/images/products/watch.svg'],
    stock_quantity: 35,
    rating: 4.6,
    is_featured: true
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    slug: 'nordic-desk-lamp',
    name: 'Solis Architect Desk Lamp',
    short_description: 'Stepless dimming CRI 97+ LED task lamp with wireless Qi charging base.',
    description: 'Balanced aluminum cantilever arm with auto-dimming ambient sensor and 15W wireless charging pad.',
    category: 'Workspace',
    price_cents: 459900,
    currency: 'INR',
    image_url: '/images/products/lamp.svg',
    gallery_urls: ['/images/products/lamp.svg'],
    stock_quantity: 80,
    rating: 4.9,
    is_featured: true
  }
];

const assignments = new Map();
const orders = [];
const events = [];

const app = createApp({
  supabase: null,
  productRepo: {
    async listActive({ category, featured, search } = {}) {
      return PRODUCTS.filter((p) => {
        if (category && category !== 'all' && p.category !== category) return false;
        if (featured && !p.is_featured) return false;
        if (search && !`${p.name} ${p.short_description}`.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      });
    },
    async findBySlugOrId(slugOrId) {
      return PRODUCTS.find((p) => p.id === slugOrId || p.slug === slugOrId) || null;
    },
    async findManyByIds(ids) {
      return PRODUCTS.filter((p) => ids.includes(p.id));
    }
  },
  experimentRepo: {
    async getExperimentConfig() {
      return { experiment_key: 'checkout_experience', status: 'active', traffic_split_a: 50, traffic_split_b: 50 };
    },
    async findAssignment(expKey, visitorId) {
      return assignments.get(`${expKey}:${visitorId}`) || null;
    },
    async touchLastSeen() {},
    async createAssignment(record) {
      const key = `${record.experiment_key}:${record.visitor_id}`;
      if (!assignments.has(key)) assignments.set(key, { ...record, assigned_at: new Date().toISOString(), is_demo_data: false });
      return assignments.get(key);
    }
  },
  orderRepo: {
    async findByCheckoutAttemptId(attemptId) {
      return orders.find((o) => o.checkout_attempt_id === attemptId) || null;
    },
    async createOrder({ order }) {
      const saved = { id: crypto.randomUUID(), ...order, created_at: new Date().toISOString() };
      orders.push(saved);
      return saved;
    }
  },
  eventRepo: {
    async findByIdempotencyKey(key) {
      return events.find((e) => e.idempotency_key === key) || null;
    },
    async hasCompletedAttempt(attemptId) {
      return events.some((e) => e.checkout_attempt_id === attemptId && e.event_name === 'checkout_completed');
    },
    async insertEvent(evt) {
      const existing = events.find((e) => e.idempotency_key === evt.idempotency_key);
      if (existing) return { event: existing, deduplicated: true };
      const saved = { id: crypto.randomUUID(), ...evt, is_demo_data: false, created_at: new Date().toISOString() };
      events.push(saved);
      return { event: saved, deduplicated: false };
    },
    async reconcileStaleCheckouts() {
      return 0;
    }
  }
});

const port = Number(process.env.PORT || 5000);
app.listen(port, () => {
  console.log(`QA in-memory server listening on http://localhost:${port}`);
});
