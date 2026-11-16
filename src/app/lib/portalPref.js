// Persisted buyer/seller context so every tab in one browser follows the last
// mode the operator explicitly entered (via the header ContextSwitch). This is
// purely a UX preference — the real access gate stays role-based on every API
// request. Client-only; never throws (SSR / disabled storage → null).
//
// It is opt-in by design: the key is unset until the user actually flips context
// once, so a fresh account behaves exactly as before (independent tabs) until
// they choose a mode.
const KEY = 'nodekpt:portal';

export function getPortalPref() {
  try {
    // Each sandbox portal has a synthetic identity selected by the current URL.
    // A previous preview must not redirect the next portal back to its old role.
    if (window.location.pathname.startsWith('/seller')) return 'SELLER';
    if (window.location.pathname.startsWith('/buyer')) return 'BUYER';
    const v = window.localStorage.getItem(KEY);
    return v === 'SELLER' || v === 'BUYER' ? v : null;
  } catch { return null; }
}

export function setPortalPref(portal) {
  try {
    if (portal === 'SELLER' || portal === 'BUYER') window.localStorage.setItem(KEY, portal);
  } catch { /* ignore */ }
}

// Dashboard landing path for a role, honoring the last-used context. ADMIN →
// /admin (no buyer/seller split); a seller who last used the Seller Centre →
// /seller; everyone else → the Client Area.
export function dashForRole(role) {
  if (role === 'ADMIN') return '/admin';
  if (role === 'SELLER' && getPortalPref() === 'SELLER') return '/seller';
  return '/buyer';
}
