import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ProtectedRoute } from '../components/layout/ProtectedRoute.jsx';
import { AdminDashboardPage } from '../pages/AdminDashboardPage.jsx';
import { AdminLoginPage } from '../pages/AdminLoginPage.jsx';

vi.mock('react-chartjs-2', () => ({
  Bar: () => <div data-testid="chart-bar" />,
  Doughnut: () => <div data-testid="chart-doughnut" />,
  Line: () => <div data-testid="chart-line" />
}));

describe('Modules 8 & 9: Admin Auth Guard & Analytics Dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users from /admin to /admin/login', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/admin analytics login/i)).toBeInTheDocument();
  });

  it('renders live KPIs, comparison table, and 6 Chart.js graphs for authorized admin', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.includes('/analytics/overview')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              total_visitors: 42,
              total_product_views: 88,
              checkouts_started: 20,
              checkouts_completed: 11,
              checkouts_abandoned: 9,
              overall_conversion_rate: 55,
              total_orders: 11,
              total_revenue_cents: 5500000,
              variants: {
                checkout_a: { assigned_visitors: 21, checkouts_started: 10, checkouts_completed: 4, checkouts_abandoned: 6, conversion_rate: 40, visitor_to_order_rate: 19.05, abandonment_rate: 60, total_revenue_cents: 2000000 },
                checkout_b: { assigned_visitors: 21, checkouts_started: 10, checkouts_completed: 7, checkouts_abandoned: 3, conversion_rate: 70, visitor_to_order_rate: 33.33, abandonment_rate: 30, total_revenue_cents: 3500000 }
              },
              denominator_definitions: { checkout_conversion_rate: 'Completed / Started', abandonment_rate: 'Abandoned / Started' },
              data_scope: { include_demo: false, live_events_count: 150, demo_events_count: 0 }
            }
          })
        };
      }
      if (target.includes('/analytics/funnel')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              checkout_a: { checkout_started: 10, personal_details_completed: 4, delivery_details_completed: 4, checkout_completed: 4 },
              checkout_b: { checkout_started: 10, personal_details_completed: 9, delivery_details_completed: 8, checkout_completed: 7 }
            }
          })
        };
      }
      if (target.includes('/analytics/trends')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [{ date: '2026-11-29', visitors: 42, checkout_a_completed: 4, checkout_b_completed: 7 }]
          })
        };
      }
      if (target.includes('/orders')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { items: [], total: 0 }
          })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { flagsmith_status: 'connected' } })
      };
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider
          testSessionOverride={{
            session: { access_token: 'mock-admin-jwt' },
            adminProfile: { id: 'a1', email: 'admin@aether.dev', role: 'admin' }
          }}
        >
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/a\/b testing & conversion dashboard/i)).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('70.0%')).toBeInTheDocument();
    expect(screen.getAllByTestId(/^chart-/)).toHaveLength(6);
  });
});
