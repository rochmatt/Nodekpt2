'use client';

/**
 * Meta Pixel — browser side. The pixel is loaded by components/Analytics.js (only
 * when analytics.metaPixelId is set) and every helper here is a no-op unless it is
 * loaded AND the visitor is on a tracked public page — so a call from a shared
 * component can never send anything from /buyer, /seller, /admin or /auth.
 *
 * Purchase and CompleteRegistration are NOT sent from the browser: the backend
 * reports them (services/adConversions) once an order is paid + live / an email is
 * verified, so refreshes, ad blockers and failed orders never count.
 */
import { useEffect, useRef } from 'react';

/** Public pages that may load third-party tags (Meta Pixel, GA4, GTM, custom script).
 *  Everything else is skipped: dashboards; /auth (reset + verify links carry tokens in
 *  the URL, and every pixel hit sends the page URL); /winstaller (server root
 *  credentials); /report; /onboarding. New routes stay untracked until listed here. */
export const TRACKED_PREFIXES = ['/marketplace', '/cart', '/about', '/contact', '/blog', '/p', '/legal', '/docs', '/install-hypervisor', '/status'];

export function isTrackedPath(pathname) {
  const p = pathname || '/';
  return p === '/' || TRACKED_PREFIXES.some((x) => p === x || p.startsWith(`${x}/`));
}

const PIXEL_ID_RE = /^[0-9]{10,20}$/;
export const validPixelId = (id) => (PIXEL_ID_RE.test(String(id || '').trim()) ? String(id).trim() : null);

/**
 * Meta's base code, run once. Differences from the snippet in Events Manager:
 * - disablePushState: the pixel would otherwise send its own PageView on every
 *   history change — including client-side navigations INTO /buyer and /admin.
 * - allowDuplicatePageViews: without it the pixel sends one PageView per document,
 *   so client-side navigations would never be counted. Analytics.js sends one per
 *   tracked route instead.
 * - autoConfig false: no automatic button-click / page-metadata events (they would
 *   keep firing in the dashboards after a client-side navigation).
 */
export function loadMetaPixel(pixelId) {
  if (typeof window === 'undefined' || !validPixelId(pixelId)) return false;
  if (window.__nkptPixelId === pixelId) return true;
  if (!window.fbq) {
    const n = function fbq(...args) {
      if (n.callMethod) n.callMethod(...args);
      else n.queue.push(args);
    };
    window.fbq = n;
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    n.disablePushState = true;
    n.allowDuplicatePageViews = true;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
  }
  window.fbq('set', 'autoConfig', false, pixelId);
  window.fbq('init', pixelId);
  window.__nkptPixelId = pixelId;
  return true;
}

/**
 * Keep the ad click id first-party: a visitor who lands from an ad (?fbclid=…) gets
 * an _fbc cookie even when an ad blocker stops the pixel, so the backend can still
 * link a later purchase to the ad. Same format the pixel itself writes.
 */
export function rememberAdClick() {
  try {
    const fbclid = new URLSearchParams(window.location.search).get('fbclid');
    if (!fbclid || !/^[\w-]{8,500}$/.test(fbclid)) return;
    const current = document.cookie.split('; ').find((c) => c.startsWith('_fbc='))?.slice(5) || '';
    if (current.split('.')[3] === fbclid) return;
    const host = window.location.hostname;
    const isIp = /^[\d.]+$/.test(host) || host.includes(':');
    const domain = !isIp && host.includes('.') ? `; Domain=.${host.split('.').slice(-2).join('.')}` : '';
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; Max-Age=${90 * 24 * 3600}; Path=/${domain}; SameSite=Lax${secure}`;
  } catch { /* cookies blocked — nothing to keep */ }
}

function pixelOn() {
  return typeof window !== 'undefined' && typeof window.fbq === 'function'
    && !!window.__nkptPixelId && isTrackedPath(window.location.pathname);
}

function track(event, params) {
  if (!pixelOn()) return;
  try { window.fbq('track', event, params); } catch { /* never break the page */ }
}

const money = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

function clean(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

/** PageView for the current route (Analytics.js calls this once per tracked route). */
export function trackPageView() {
  track('PageView');
}

export function trackViewContent({ id, name, price, category }) {
  if (!id) return;
  const value = money(price);
  track('ViewContent', clean({
    content_ids: [String(id)], content_type: 'product', content_name: name, content_category: category,
    value, currency: value ? 'IDR' : undefined,
  }));
}

export function trackAddToCart({ id, name, price, qty = 1 }) {
  if (!id) return;
  const value = money(Number(price) * (Number(qty) || 1));
  track('AddToCart', clean({
    content_ids: [String(id)], content_type: 'product', content_name: name,
    contents: [{ id: String(id), quantity: Number(qty) || 1 }],
    value, currency: value ? 'IDR' : undefined,
  }));
}

/** The buyer pressed the final order / pay button (before the order request). */
export function trackInitiateCheckout({ ids = [], value, numItems = 1 }) {
  const v = money(value);
  track('InitiateCheckout', clean({
    content_ids: ids.filter(Boolean).map(String), content_type: 'product',
    num_items: Number(numItems) || 1, value: v, currency: v ? 'IDR' : undefined,
  }));
}

export function trackSearch(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return;
  track('Search', { search_string: q.slice(0, 100) });
}

/** ViewContent once per product id per page visit (a variant/price change does not re-send). */
export function useTrackViewContent(id, name, price, category) {
  const sent = useRef(null);
  useEffect(() => {
    if (!id || sent.current === id) return;
    sent.current = id;
    trackViewContent({ id, name, price, category });
  }, [id, name, price, category]);
}
