import { apiRequest } from './apiClient.js';

export async function fetchProducts({ category, featured, search } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  if (featured) params.set('featured', 'true');
  if (search) params.set('search', search);
  const qs = params.toString();
  const res = await apiRequest(`/products${qs ? `?${qs}` : ''}`);
  return res.data || [];
}

export async function fetchProductBySlugOrId(slugOrId) {
  const res = await apiRequest(`/products/${encodeURIComponent(slugOrId)}`);
  return res.data;
}
