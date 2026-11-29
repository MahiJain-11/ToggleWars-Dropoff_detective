import { apiRequest } from './apiClient.js';

function buildQuery({ startDate, endDate, includeDemo, page, limit, variant } = {}) {
  const params = new URLSearchParams();
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  if (includeDemo !== undefined) params.set('includeDemo', String(Boolean(includeDemo)));
  if (page !== undefined) params.set('page', String(page));
  if (limit !== undefined) params.set('limit', String(limit));
  if (variant) params.set('variant', variant);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchAdminMe(token) {
  const res = await apiRequest('/admin/me', { token });
  return res.data;
}

export async function fetchAnalyticsOverview(token, filters) {
  const res = await apiRequest(`/admin/analytics/overview${buildQuery(filters)}`, { token });
  return res.data;
}

export async function fetchAnalyticsFunnel(token, filters) {
  const res = await apiRequest(`/admin/analytics/funnel${buildQuery(filters)}`, { token });
  return res.data;
}

export async function fetchAnalyticsTrends(token, filters) {
  const res = await apiRequest(`/admin/analytics/trends${buildQuery(filters)}`, { token });
  return res.data;
}

export async function fetchAdminOrders(token, filters) {
  const res = await apiRequest(`/admin/orders${buildQuery(filters)}`, { token });
  return res.data;
}

export async function fetchExperimentsStatus(token) {
  const res = await apiRequest('/admin/experiments', { token });
  return res.data;
}
