import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  fetchAdminOrders,
  fetchAnalyticsFunnel,
  fetchAnalyticsOverview,
  fetchAnalyticsTrends,
  fetchExperimentsStatus
} from '../services/adminService.js';
import { AnalyticsCharts } from '../components/admin/AnalyticsCharts.jsx';
import { formatCurrency, formatDateShort, formatPercent } from '../utils/formatters.js';

function getIsoDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function AdminDashboardPage() {
  const { token, adminProfile, signOut } = useAuth();

  const [startDate, setStartDate] = useState(() => getIsoDateDaysAgo(29));
  const [endDate, setEndDate] = useState(() => getIsoDateDaysAgo(0));
  const [includeDemo, setIncludeDemo] = useState(false);
  const [variantFilter, setVariantFilter] = useState('all');

  const [overview, setOverview] = useState(null);
  const [funnel, setFunnel] = useState(null);
  const [trends, setTrends] = useState([]);
  const [ordersData, setOrdersData] = useState({ items: [], total: 0 });
  const [experimentMeta, setExperimentMeta] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const filters = { startDate, endDate, includeDemo };
      const [ov, fn, tr, ord, exp] = await Promise.all([
        fetchAnalyticsOverview(token, filters),
        fetchAnalyticsFunnel(token, filters),
        fetchAnalyticsTrends(token, filters),
        fetchAdminOrders(token, { ...filters, variant: variantFilter, page: 1, limit: 20 }),
        fetchExperimentsStatus(token)
      ]);
      setOverview(ov);
      setFunnel(fn);
      setTrends(tr || []);
      setOrdersData(ord || { items: [], total: 0 });
      setExperimentMeta(exp);
    } catch (err) {
      setError(err.message || 'Failed to load analytics data.');
    } finally {
      setLoading(false);
    }
  }, [token, startDate, endDate, includeDemo, variantFilter]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const varA = overview?.variants?.checkout_a || {};
  const varB = overview?.variants?.checkout_b || {};

  return (
    <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header & Controls */}
      <div
        className="card card-padded"
        style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
            <span className={`badge ${includeDemo ? 'badge-warning' : 'badge-success'}`}>
              {includeDemo ? 'Scope: Live + Demo Seed Data' : 'Scope: Live Collected Data Only'}
            </span>
            {experimentMeta?.flagsmith_status && (
              <span className="badge badge-primary">
                Flagsmith: {experimentMeta.flagsmith_status}
              </span>
            )}
          </div>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>A/B Testing &amp; Conversion Dashboard</h1>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--color-ink-muted)', fontSize: '0.9rem' }}>
            Signed in as <strong>{adminProfile?.email}</strong> &bull; Live DB events:{' '}
            {overview?.data_scope?.live_events_count ?? 0} | Demo seed events:{' '}
            {overview?.data_scope?.demo_events_count ?? 0}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard} disabled={loading}>
            Refresh
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={signOut}>
            Sign Out
          </button>
        </div>
      </div>

      {/* Filters */}
      <div
        className="card card-padded"
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem' }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end' }}>
          <div className="form-field">
            <label htmlFor="filter-start" className="form-label">Start Date</label>
            <input
              id="filter-start"
              type="date"
              className="form-input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="filter-end" className="form-label">End Date</label>
            <input
              id="filter-end"
              type="date"
              className="form-input"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setStartDate(getIsoDateDaysAgo(6));
                setEndDate(getIsoDateDaysAgo(0));
              }}
            >
              Last 7 Days
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setStartDate(getIsoDateDaysAgo(29));
                setEndDate(getIsoDateDaysAgo(0));
              }}
            >
              Last 30 Days
            </button>
          </div>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.92rem', fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={includeDemo}
            onChange={(e) => setIncludeDemo(e.target.checked)}
          />
          Include Seeded Demo Analytics
        </label>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <strong>Dashboard Error:</strong> {error}
        </div>
      )}

      {loading && !overview && (
        <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--color-ink-muted)' }}>
          Loading real-time analytics from PostgreSQL...
        </div>
      )}

      {overview && (
        <>
          {/* Top KPI Cards */}
          <div className="kpi-grid">
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Total Visitors</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>{overview.total_visitors}</div>
            </div>
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Product Views</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>{overview.total_product_views}</div>
            </div>
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Checkouts Started</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>{overview.checkouts_started}</div>
            </div>
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Completed Checkouts</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--color-success)' }}>
                {overview.checkouts_completed}
              </div>
            </div>
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Abandoned Checkouts</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--color-danger)' }}>
                {overview.checkouts_abandoned}
              </div>
            </div>
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Conversion Rate</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--color-primary)' }}>
                {formatPercent(overview.overall_conversion_rate)}
              </div>
            </div>
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Total Demo Orders</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>{overview.total_orders}</div>
            </div>
            <div className="card card-padded">
              <div style={{ fontSize: '0.82rem', color: 'var(--color-ink-subtle)', fontWeight: 600 }}>Demo Order Revenue</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>
                {formatCurrency(overview.total_revenue_cents)}
              </div>
            </div>
          </div>

          {/* Checkout A vs B Comparison Table */}
          <section className="card card-padded">
            <h2 style={{ fontSize: '1.15rem', marginBottom: '0.35rem' }}>Checkout A vs. Checkout B Comparison</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-ink-muted)', marginBottom: '1rem' }}>
              Conversion Rate = {overview.denominator_definitions?.checkout_conversion_rate} | Abandonment Rate ={' '}
              {overview.denominator_definitions?.abandonment_rate}
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Variant</th>
                    <th>Assigned Visitors</th>
                    <th>Started</th>
                    <th>Completed</th>
                    <th>Abandoned</th>
                    <th>Conversion Rate</th>
                    <th>Abandonment Rate</th>
                    <th>Revenue (Demo)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Checkout A (Single-Page)</strong></td>
                    <td>{varA.assigned_visitors ?? 0}</td>
                    <td>{varA.checkouts_started ?? 0}</td>
                    <td>{varA.checkouts_completed ?? 0}</td>
                    <td>{varA.checkouts_abandoned ?? 0}</td>
                    <td><strong>{formatPercent(varA.conversion_rate)}</strong></td>
                    <td>{formatPercent(varA.abandonment_rate)}</td>
                    <td>{formatCurrency(varA.total_revenue_cents)}</td>
                  </tr>
                  <tr>
                    <td><strong>Checkout B (3-Step Wizard)</strong></td>
                    <td>{varB.assigned_visitors ?? 0}</td>
                    <td>{varB.checkouts_started ?? 0}</td>
                    <td>{varB.checkouts_completed ?? 0}</td>
                    <td>{varB.checkouts_abandoned ?? 0}</td>
                    <td><strong>{formatPercent(varB.conversion_rate)}</strong></td>
                    <td>{formatPercent(varB.abandonment_rate)}</td>
                    <td>{formatCurrency(varB.total_revenue_cents)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 6 Chart.js Graphs */}
          <AnalyticsCharts overview={overview} funnel={funnel} trends={trends} />

          {/* Orders Data Table */}
          <section className="card card-padded">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Recent Demo Orders ({ordersData.total})</h2>
              <select
                aria-label="Filter orders by variant"
                className="form-input"
                style={{ width: 'auto' }}
                value={variantFilter}
                onChange={(e) => setVariantFilter(e.target.value)}
              >
                <option value="all">All Variants</option>
                <option value="checkout_a">Checkout A</option>
                <option value="checkout_b">Checkout B</option>
              </select>
            </div>

            {ordersData.items.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-ink-subtle)', background: 'var(--color-bg)', borderRadius: 'var(--radius-md)' }}>
                No orders found for the current filters.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Variant</th>
                      <th>Customer</th>
                      <th>City</th>
                      <th>Total</th>
                      <th>Type</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordersData.items.map((ord) => (
                      <tr key={ord.id}>
                        <td><strong>{ord.order_number}</strong></td>
                        <td>
                          <span className={`badge ${ord.variant === 'checkout_b' ? 'badge-primary' : 'badge-neutral'}`}>
                            {ord.variant}
                          </span>
                        </td>
                        <td>{ord.customer_name}</td>
                        <td>{ord.shipping_city}</td>
                        <td><strong>{formatCurrency(ord.total_cents, ord.currency)}</strong></td>
                        <td>
                          <span className={`badge ${ord.is_demo_data ? 'badge-warning' : 'badge-success'}`}>
                            {ord.is_demo_data ? 'Seed Demo' : 'Live Demo Order'}
                          </span>
                        </td>
                        <td>{formatDateShort(ord.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
