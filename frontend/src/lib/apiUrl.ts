/**
 * Normalize the API base URL so callers can use either:
 * - /api
 * - http://localhost:5000
 * - http://localhost:5000/api
 */
export function getApiBaseUrl(): string {
  const internalUrl = typeof window === 'undefined' ? process.env.INTERNAL_API_URL : undefined;
  const raw = (internalUrl || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').trim();
  const base = raw.replace(/\/$/, '');
  return base.endsWith('/api') ? base : `${base}/api`;
}

export function getWebSocketUrl(): string {
  const configured = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }

  const browserOrigin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const apiUrl = new URL(getApiBaseUrl(), browserOrigin);
  apiUrl.protocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  apiUrl.pathname = `${apiUrl.pathname.replace(/\/api\/?$/, '')}/ws/support`;
  apiUrl.search = '';
  return apiUrl.toString().replace(/\/$/, '');
}
