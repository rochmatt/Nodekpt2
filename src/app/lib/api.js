
import { previewFetch } from '@/preview/api.mjs';
import { clearPerUserClientState } from './rememberedEmail';
// Browser requests default to this site's /api proxy. A missing build-time
// variable must never send authenticated requests to the visitor's localhost.
const API_BASE = '';

/**
 * Secure API client for NodeKPT.
 * - Sends CSRF token from sessionStorage in X-CSRF-Token header
 * - Sends session cookie via credentials: 'include'
 * - Returns parsed JSON or throws structured error
 */
export async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const csrfToken = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;

  // For FormData bodies, let the browser set Content-Type with the proper
  // multipart boundary. Forcing application/json here would corrupt uploads.
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    ...(options.headers || {}),
  };

  const res = await previewFetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  // Handle 401 — redirect to login
  if (res.status === 401) {
    if (typeof window !== 'undefined') {
      // A session that simply EXPIRED is the most common way people leave a shared computer — they
      // walk away, never press Logout. Clearing only _csrf here left the cart, wishlist, browsing
      // history and dismissal flags for whoever sits down next. Same cleanup as an explicit logout.
      clearPerUserClientState();
      window.location.href = '/auth/login';
    }
    throw new Error('Session expired');
  }

  const data = await res.json().catch(() => ({}));

  // Hard-enforce 2FA: server middleware returns 403 with code=2FA_REQUIRED
  // when the user's role gating is on and they haven't enabled 2FA. The
  // frontend hijacks this and pushes them to the profile so they can't get
  // stuck on a screen that keeps erroring. We skip the redirect for the
  // profile page itself and for /api/auth/* (where setup actually happens)
  // to avoid an infinite loop.
  if (res.status === 403 && data?.code === '2FA_REQUIRED' && typeof window !== 'undefined') {
    const path = window.location.pathname;
    const onProfile = /\/(buyer|seller|admin)\/profile/.test(path);
    if (!onProfile) {
      // Default to admin profile; AuthProvider can override later if needed.
      const target = path.startsWith('/admin')
        ? '/admin/profile'
        : path.startsWith('/seller') ? '/seller/profile' : '/buyer/profile';
      window.location.href = `${target}?reason=2fa_required`;
    }
  }

  // Legal acceptance gate. Server returns 403 with code=LEGAL_REQUIRED when
  // the user hasn't accepted the latest version of an enforced doc and the
  // platform is in HARD mode (or SOFT past grace). Redirect to the accept
  // page with a `next=` URL so we can return them to where they were.
  if (res.status === 403 && data?.code === 'LEGAL_REQUIRED' && typeof window !== 'undefined') {
    const path = window.location.pathname;
    if (!path.startsWith('/legal/accept') && !path.startsWith('/auth/')) {
      const next = encodeURIComponent(path + window.location.search);
      window.location.href = `/legal/accept?next=${next}`;
    }
  }

  // Walled garden. The server 403s EMAIL_VERIFY_REQUIRED / PROFILE_INCOMPLETE on
  // any client-area call until the user verifies their email AND completes their
  // profile. Force a full redirect to the matching bare /onboarding page (skip
  // when already on an onboarding/auth page so we never loop). The legacy
  // CustomEvent is kept so the in-dashboard verify banner still reacts.
  if (res.status === 403 && (data?.code === 'EMAIL_VERIFY_REQUIRED' || data?.code === 'PROFILE_INCOMPLETE') && typeof window !== 'undefined') {
    if (data.code === 'EMAIL_VERIFY_REQUIRED') {
      try { window.dispatchEvent(new CustomEvent('nodekpt:email-verify-required')); } catch { /* ignore */ }
    }
    const path = window.location.pathname;
    if (!path.startsWith('/onboarding') && !path.startsWith('/auth/')) {
      const next = encodeURIComponent(path + window.location.search);
      const dest = data.code === 'EMAIL_VERIFY_REQUIRED' ? '/onboarding/verify-email' : '/onboarding/complete-profile';
      window.location.href = `${dest}?next=${next}`;
    }
  }

  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    error.code = data.code || null;
    error.details = data.details || null;
    error.log = data.log || null; // streaming-log endpoints return partial log on failure
    error.data = data; // full error body (e.g. PRICE_CHANGED carries the new amount)
    throw error;
  }

  // Refresh CSRF token if returned
  if (data.csrfToken && typeof window !== 'undefined') {
    sessionStorage.setItem('_csrf', data.csrfToken);
  }

  return data;
}

/**
 * Convenience methods
 */
const isFormData = (b) => typeof FormData !== 'undefined' && b instanceof FormData;
const encode = (body) => isFormData(body) ? body : JSON.stringify(body);

export const api = {
  get: (endpoint) => apiFetch(endpoint, { method: 'GET' }),
  post: (endpoint, body) => apiFetch(endpoint, { method: 'POST', body: encode(body) }),
  put: (endpoint, body) => apiFetch(endpoint, { method: 'PUT', body: encode(body) }),
  patch: (endpoint, body) => apiFetch(endpoint, { method: 'PATCH', body: encode(body) }),
  delete: (endpoint) => apiFetch(endpoint, { method: 'DELETE' }),
};
