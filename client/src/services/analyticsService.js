import { clientEnv } from '../config/env.js';

const SENT_KEYS_LIMIT = 200;
const sentKeys = new Set();

function rememberKey(key) {
  if (sentKeys.size >= SENT_KEYS_LIMIT) {
    const first = sentKeys.values().next().value;
    sentKeys.delete(first);
  }
  sentKeys.add(key);
}

/**
 * Sends a deduplicated analytics event to POST /api/events.
 * Fails silently so tracking outages never block shopping or checkout UX.
 */
export async function trackEvent({
  idempotency_key,
  event_name,
  visitor_id,
  session_id,
  checkout_attempt_id = null,
  experiment_key = 'checkout_experience',
  variant = null,
  product_id = null,
  order_id = null,
  page_path = null,
  metadata = {}
}) {
  if (!idempotency_key || !event_name || !visitor_id || !session_id) return;
  if (sentKeys.has(idempotency_key)) return;
  rememberKey(idempotency_key);

  try {
    await fetch(`${clientEnv.apiBaseUrl}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        idempotency_key,
        event_name,
        visitor_id,
        session_id,
        checkout_attempt_id,
        experiment_key,
        variant,
        product_id,
        order_id,
        page_path: page_path || (typeof window !== 'undefined' ? window.location.pathname : '/'),
        metadata
      })
    });
  } catch {
    // Non-blocking analytics
  }
}

/**
 * Dispatches checkout_abandoned reliably during page unload / visibility change.
 */
export function sendAbandonmentBeacon(payload) {
  if (!payload?.idempotency_key || sentKeys.has(payload.idempotency_key)) return;
  rememberKey(payload.idempotency_key);

  const url = `${clientEnv.apiBaseUrl}/events/beacon`;
  const body = JSON.stringify(payload);

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
      const queued = navigator.sendBeacon(url, blob);
      if (queued) return;
    }
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body
    }).catch(() => {});
  } catch {
    // Non-blocking
  }
}
