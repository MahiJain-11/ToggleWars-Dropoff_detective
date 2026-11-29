import { apiRequest } from './apiClient.js';

export async function submitDemoOrder(payload) {
  const res = await apiRequest('/orders', {
    method: 'POST',
    body: payload
  });
  return res.data;
}
