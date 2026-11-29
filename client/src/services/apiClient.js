import { clientEnv } from '../config/env.js';

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, token, headers = {} } = options;
  const url = `${clientEnv.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers
  };

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the API server. Please ensure the backend is running.');
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const err = payload?.error || {};
    throw new ApiError(
      response.status,
      err.code || 'API_ERROR',
      err.message || `Request failed with status ${response.status}.`,
      err.details || null
    );
  }

  return payload;
}
