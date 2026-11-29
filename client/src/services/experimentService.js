import { apiRequest } from './apiClient.js';

const LOCAL_ASSIGNMENT_KEY = 'ecom_ab_assignment_v1';

export function computeLocalFallbackVariant(visitorId) {
  let hash = 2166136261;
  const input = `checkout_experience:${visitorId}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bucket = (hash >>> 0) % 100;
  return bucket < 50 ? 'checkout_a' : 'checkout_b';
}

export function getCachedAssignment(visitorId) {
  try {
    const raw = window.localStorage.getItem(LOCAL_ASSIGNMENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.visitor_id === visitorId && (parsed.variant === 'checkout_a' || parsed.variant === 'checkout_b')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function setCachedAssignment(record) {
  try {
    window.localStorage.setItem(LOCAL_ASSIGNMENT_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export async function assignExperimentVariant(visitorId, experimentKey = 'checkout_experience') {
  const res = await apiRequest('/experiments/assign', {
    method: 'POST',
    body: {
      visitor_id: visitorId,
      experiment_key: experimentKey
    }
  });
  if (res?.data?.variant) {
    setCachedAssignment({ visitor_id: visitorId, ...res.data });
  }
  return res.data;
}
