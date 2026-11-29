import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { AppError } from '../middleware/errorHandler.js';

function createMockAnalyticsRepo() {
  const today = new Date().toISOString().slice(0, 10);
  const records = {
    assignments: [
      { visitor_id: 'v1', variant: 'checkout_a', assigned_at: `${today}T10:00:00Z`, is_demo_data: false },
      { visitor_id: 'v2', variant: 'checkout_a', assigned_at: `${today}T10:05:00Z`, is_demo_data: false },
      { visitor_id: 'v3', variant: 'checkout_b', assigned_at: `${today}T10:10:00Z`, is_demo_data: false },
      { visitor_id: 'v4', variant: 'checkout_b', assigned_at: `${today}T10:15:00Z`, is_demo_data: true }
    ],
    events: [
      { event_name: 'product_view', visitor_id: 'v1', checkout_attempt_id: null, variant: 'checkout_a', is_demo_data: false, created_at: `${today}T10:01:00Z` },
      { event_name: 'checkout_started', visitor_id: 'v1', checkout_attempt_id: 'a1', variant: 'checkout_a', is_demo_data: false, created_at: `${today}T10:02:00Z` },
      { event_name: 'checkout_completed', visitor_id: 'v1', checkout_attempt_id: 'a1', variant: 'checkout_a', is_demo_data: false, created_at: `${today}T10:03:00Z` },
      { event_name: 'checkout_started', visitor_id: 'v2', checkout_attempt_id: 'a2', variant: 'checkout_a', is_demo_data: false, created_at: `${today}T10:06:00Z` },
      { event_name: 'checkout_abandoned', visitor_id: 'v2', checkout_attempt_id: 'a2', variant: 'checkout_a', is_demo_data: false, created_at: `${today}T10:07:00Z` },
      { event_name: 'checkout_started', visitor_id: 'v3', checkout_attempt_id: 'b1', variant: 'checkout_b', is_demo_data: false, created_at: `${today}T10:11:00Z` },
      { event_name: 'personal_details_completed', visitor_id: 'v3', checkout_attempt_id: 'b1', variant: 'checkout_b', is_demo_data: false, created_at: `${today}T10:12:00Z` },
      { event_name: 'delivery_details_completed', visitor_id: 'v3', checkout_attempt_id: 'b1', variant: 'checkout_b', is_demo_data: false, created_at: `${today}T10:13:00Z` },
      { event_name: 'checkout_completed', visitor_id: 'v3', checkout_attempt_id: 'b1', variant: 'checkout_b', is_demo_data: false, created_at: `${today}T10:14:00Z` },
      { event_name: 'checkout_started', visitor_id: 'v4', checkout_attempt_id: 'b2', variant: 'checkout_b', is_demo_data: true, created_at: `${today}T10:16:00Z` }
    ],
    orders: [
      { id: 'o1', order_number: 'ORD-1', variant: 'checkout_a', total_cents: 500000, status: 'confirmed', is_demo_data: false, created_at: `${today}T10:03:00Z` },
      { id: 'o2', order_number: 'ORD-2', variant: 'checkout_b', total_cents: 800000, status: 'confirmed', is_demo_data: false, created_at: `${today}T10:14:00Z` },
      { id: 'o3', order_number: 'ORD-DEMO', variant: 'checkout_b', total_cents: 300000, status: 'confirmed', is_demo_data: true, created_at: `${today}T10:17:00Z` }
    ]
  };

  return {
    async getAnalyticsRecords({ includeDemo }) {
      const filterDemo = (arr) => (includeDemo ? arr : arr.filter((x) => !x.is_demo_data));
      return {
        events: filterDemo(records.events),
        assignments: filterDemo(records.assignments),
        orders: filterDemo(records.orders),
        live_events_count: records.events.filter((e) => !e.is_demo_data).length,
        demo_events_count: records.events.filter((e) => e.is_demo_data).length
      };
    },
    async getOrders({ includeDemo }) {
      const items = includeDemo ? records.orders : records.orders.filter((o) => !o.is_demo_data);
      return { items, total: items.length, page: 1, limit: 20 };
    },
    async getExperimentSummary() {
      return { experiment_key: 'checkout_experience', traffic_split_a: 50, traffic_split_b: 50, status: 'active' };
    }
  };
}

describe('Module 8: Admin RBAC & Analytics APIs', () => {
  let app;

  beforeEach(() => {
    app = createApp({
      supabase: null,
      analyticsRepo: createMockAnalyticsRepo(),
      authVerifier: async (token) => {
        if (token === 'admin-token') return { id: 'admin-1', email: 'admin@test.com', role: 'admin' };
        if (token === 'customer-token') throw new AppError(403, 'FORBIDDEN', 'Admin required');
        throw new AppError(401, 'INVALID_TOKEN', 'Bad token');
      }
    });
  });

  it('enforces 401 without token and 403 for non-admin users', async () => {
    const noAuth = await request(app).get('/api/admin/analytics/overview');
    expect(noAuth.status).toBe(401);

    const customer = await request(app)
      .get('/api/admin/analytics/overview')
      .set('Authorization', 'Bearer customer-token');
    expect(customer.status).toBe(403);
  });

  it('computes live overview, conversion rates, funnel, and trends for admin', async () => {
    const overview = await request(app)
      .get('/api/admin/analytics/overview')
      .set('Authorization', 'Bearer admin-token');

    expect(overview.status).toBe(200);
    const data = overview.body.data;
    expect(data.total_visitors).toBe(3); // live only (v1, v2, v3)
    expect(data.total_orders).toBe(2);
    expect(data.total_revenue_cents).toBe(1300000);
    expect(data.variants.checkout_a.conversion_rate).toBe(50); // 1/2
    expect(data.variants.checkout_a.abandonment_rate).toBe(50); // 1/2
    expect(data.variants.checkout_b.conversion_rate).toBe(100); // 1/1
    expect(data.data_scope.include_demo).toBe(false);

    // With includeDemo=true, v4 and demo order appear
    const withDemo = await request(app)
      .get('/api/admin/analytics/overview?includeDemo=true')
      .set('Authorization', 'Bearer admin-token');
    expect(withDemo.body.data.total_visitors).toBe(4);
    expect(withDemo.body.data.total_orders).toBe(3);

    const funnel = await request(app)
      .get('/api/admin/analytics/funnel')
      .set('Authorization', 'Bearer admin-token');
    expect(funnel.status).toBe(200);
    expect(funnel.body.data.checkout_b.personal_details_completed).toBe(1);
    expect(funnel.body.data.checkout_b.delivery_details_completed).toBe(1);

    const trends = await request(app)
      .get('/api/admin/analytics/trends')
      .set('Authorization', 'Bearer admin-token');
    expect(trends.status).toBe(200);
    expect(trends.body.data).toHaveLength(1);
    expect(trends.body.data[0].visitors).toBe(3);
  });
});
