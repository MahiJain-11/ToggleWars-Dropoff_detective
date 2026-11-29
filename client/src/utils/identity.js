const VISITOR_STORAGE_KEY = 'ecom_ab_visitor_id';
const SESSION_STORAGE_KEY = 'ecom_ab_session_id';
const VISITOR_COOKIE_NAME = 'ecom_ab_visitor_id';

export function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name, value, days = 180) {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

/**
 * Returns a persistent visitor_id across browser visits (stored in localStorage + cookie).
 */
export function getOrCreateVisitorId() {
  try {
    const fromStorage = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    const fromCookie = readCookie(VISITOR_COOKIE_NAME);
    const existing = fromStorage || fromCookie;
    if (existing) {
      window.localStorage.setItem(VISITOR_STORAGE_KEY, existing);
      writeCookie(VISITOR_COOKIE_NAME, existing);
      return existing;
    }
    const created = generateUuid();
    window.localStorage.setItem(VISITOR_STORAGE_KEY, created);
    writeCookie(VISITOR_COOKIE_NAME, created);
    return created;
  } catch {
    return generateUuid();
  }
}

export function getOrCreateSessionId() {
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const created = generateUuid();
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return generateUuid();
  }
}
