import { reviewDrafts } from './reviewDrafts';

/**
 * "Ingat email saya" — prefill the login form on this device.
 *
 * WHAT THIS STORES, AND WHAT IT MUST NEVER STORE
 *   An email address. Nothing else. No token, no password, no session id, no user id — nothing that
 *   could authenticate, identify an account internally, or be replayed. Prefilling a text field is the
 *   entire feature; anything more turns a convenience into a credential sitting in localStorage, which
 *   is readable by any XSS on the origin.
 *
 * WHY IT SURVIVES LOGOUT — deliberately
 *   Logout ends the SESSION. This is a stated preference about a form field, and forgetting it on
 *   logout would make the option pointless (you only ever benefit on the NEXT login). They are
 *   different lifetimes on purpose. `forget()` is the explicit way out, offered in the logout dialog
 *   and by unticking the box.
 *
 * SHARED-DEVICE HONESTY
 *   On a shared computer this does reveal who logged in last. That is inherent to the feature the user
 *   asked for, so the checkbox says "di perangkat ini" and defaults to OFF — never opt-out.
 */

const KEY = 'nk.rememberedEmail';

/** Same shape the login form validates against; refuse to persist anything that is not an address. */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getRememberedEmail() {
  if (typeof window === 'undefined') return '';
  try {
    const v = window.localStorage.getItem(KEY);
    // Validate on the way OUT too: storage is attacker-writable in an XSS scenario, and this value is
    // rendered into an input. Anything unexpected is dropped rather than trusted.
    return v && LOOKS_LIKE_EMAIL.test(v) ? v : '';
  } catch { return ''; }               // private mode / storage disabled
}

export function rememberEmail(email) {
  if (typeof window === 'undefined') return;
  const v = String(email || '').trim().toLowerCase();
  if (!LOOKS_LIKE_EMAIL.test(v)) return;
  try { window.localStorage.setItem(KEY, v); } catch { /* private mode */ }
}

export function forgetEmail() {
  if (typeof window === 'undefined') return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/**
 * Per-user client state that must NOT outlive a logout.
 *
 * EVERY NAME HERE WAS READ FROM THE CODE. The first version of this list was written from memory and
 * both localStorage names were wrong (`nk.welcomeSeen` vs `nodekpt-welcome-shown`, `winstaller.lastJob`
 * vs `winstaller:lastJob`), so the function cleared nothing at all while appearing to work. It also
 * relied on an `nk.` namespace convention this codebase does not use. If you add a key, add it here —
 * and grep for the real constant rather than assuming the shape.
 *
 * These are not just dismissal flags. The cart and wishlist are the previous person's shopping intent,
 * `nodekpt_recent_v1` is their browsing history, `winstaller:lastJob` resumes into their Windows
 * conversion, and the 2FA banner key embeds their internal user id. The remembered email is
 * deliberately NOT in this list — that one is an explicit preference.
 */
const PER_USER_KEYS = {
  session: ['_csrf', '_accessFlash', '_rememberNotice', '_verifyBannerDismissed', 'installHypervisorDraft'],
  local: [
    'nodekpt_cart_v1',                    // items the previous person was about to buy
    'nodekpt_wishlist_v1',                // merged INTO the next account that logs in — see wishlist.js
    'nodekpt_compare_v1',
    'nodekpt_recent_v1',                  // browsing history
    'nodekpt-welcome-shown',
    'nodekpt:profileCompletionDismissed',
    'nodekpt:pushPromptDismissed',
    'winstaller:lastJob',                 // resumes into the previous person's Windows conversion
    'installHypervisorDraft',
  ],
  /** Keys built at runtime as `prefix + userId` — cleared by prefix rather than exact name. */
  localPrefixes: ['nodekpt:2fa_banner_dismissed:'],
};

/** Called on logout. Clears identity-adjacent client state; keeps the remembered email. */
export function clearPerUserClientState() {
  reviewDrafts.clear();
  if (typeof window === 'undefined') return;
  for (const k of PER_USER_KEYS.session) {
    try { window.sessionStorage.removeItem(k); } catch { /* ignore */ }
  }
  for (const k of PER_USER_KEYS.local) {
    try { window.localStorage.removeItem(k); } catch { /* ignore */ }
  }
  // Runtime-built keys (e.g. `nodekpt:2fa_banner_dismissed:<userId>`) cannot be listed by exact name —
  // and one of them embeds the previous user's internal id, so leaving it behind leaks more than a
  // dismissal flag.
  try {
    const drop = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k !== KEY && PER_USER_KEYS.localPrefixes.some((p) => k.startsWith(p))) drop.push(k);
    }
    drop.forEach((k) => window.localStorage.removeItem(k));
  } catch { /* ignore */ }
}
