// Theme (light/dark) utilities.
//
// Dark mode is applied ONLY on dark-ready routes and NEVER on /admin or /seller
// (internal operator tools stay light-only). A route is "dark-ready" once its
// CSS + inline styles are fully tokenized off hardcoded colors, so switching
// data-theme actually flips it. The allowlist grows one surface at a time.
//
// IMPORTANT: keep DARK_READY_PREFIXES in sync with the inline pre-paint script
// in app/layout.js (it can't import this module — it runs before hydration).

export const THEME_KEY = 'nodekpt:theme';

// Tokenized, dark-safe buyer-facing routes. Empty until Phase 0 chrome + a
// surface land — until then the toggle stays hidden and dark is inert.
// EXACT = only that exact path goes dark (used for /marketplace, whose subroutes
// aren't tokenized yet). PREFIXES = the whole subtree is dark-ready.
export const DARK_READY_EXACT = ['/', '/winstaller', '/install-hypervisor', '/contact', '/about', '/cart'];
export const DARK_READY_PREFIXES = ['/auth', '/marketplace', '/status', '/report', '/docs', '/blog', '/p', '/legal', '/onboarding', '/buyer'];
// Untokenized marketplace subroutes — block dark until each is done (then remove).
// Lets the detail page (/marketplace/<slug>) go dark under the /marketplace prefix
// while these named subroutes stay light.
export const DARK_NOT_READY = [];

/** Internal tools are always light; only allowlisted buyer-facing routes go dark. */
export function isDarkReady(pathname) {
  if (!pathname) return false;
  if (pathname.startsWith('/admin') || pathname.startsWith('/seller')) return false;
  if (DARK_NOT_READY.some((b) => pathname === b || pathname.startsWith(b + '/'))) return false;
  if (DARK_READY_EXACT.includes(pathname)) return true;
  return DARK_READY_PREFIXES.some((r) => pathname === r || pathname.startsWith(r + '/'));
}

/** Stored preference; defaults to the clean LIGHT theme. Dark is an explicit
 *  opt-in via the toggle (we intentionally do NOT auto-follow prefers-color-scheme,
 *  so every new visitor — desktop or mobile — lands on the polished light UI). */
export function getPref() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'dark' || v === 'light') return v;
  } catch { /* private mode */ }
  return 'light';
}

export function setPref(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
}

/** Stamp or clear data-theme on <html> based on preference + route gating. */
export function applyTheme(pathname) {
  if (typeof document === 'undefined') return;
  const dark = isDarkReady(pathname) && getPref() === 'dark';
  const el = document.documentElement;
  if (dark) el.setAttribute('data-theme', 'dark');
  else el.removeAttribute('data-theme');
}
