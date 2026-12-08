/**
 * Seller promotions on the buyer side — a mirror of backend/src/services/promotions/rules.js.
 *
 * The product feed (GET /api/marketplace/packages/:slug → package.promotions) carries the
 * promotions that were live when the response was built (cached up to a couple of minutes).
 * These helpers turn that into display prices and drop anything whose end time has passed, so
 * a cached page never shows an expired deal. The authoritative number before an order is placed
 * is /api/buyer/checkout-quote (and POST /orders refuses a different total with PRICE_CHANGED).
 */

export const DEFAULT_LIMITS = Object.freeze({ maxPct: 90, minFinal: 1000 });

/** Whole rupiah off `basePrice` for one promotion entry — identical math to the server. */
export function priceDiscount(entry, basePrice, limits = DEFAULT_LIMITS) {
  const base = Math.max(0, Number(basePrice) || 0);
  if (!entry || !(base > 0)) return 0;
  const v = Number(entry.discountValue) || 0;
  if (!(v > 0)) return 0;
  const maxPct = Number(limits?.maxPct) || DEFAULT_LIMITS.maxPct;
  const minFinal = Number.isFinite(Number(limits?.minFinal)) ? Number(limits.minFinal) : DEFAULT_LIMITS.minFinal;
  let d = entry.discountType === 'PERCENT' ? Math.round((base * v) / 100) : Math.round(v);
  d = Math.min(d, Math.floor((base * maxPct) / 100), Math.floor(base - minFinal));
  return Math.max(0, d);
}

/** True while the promotion is still running at `now` (end time not reached, quota not gone). */
export function isLive(entry, now = Date.now()) {
  if (!entry) return false;
  if (entry.endsAt && new Date(entry.endsAt).getTime() <= now) return false;
  if (entry.quotaLeft != null && entry.quotaLeft <= 0) return false;
  return true;
}

/**
 * Discounted monthly price from a card `deal` (the backend cardPromos summary: fromPrice →
 * fromPriceAfter), or null when there is no price deal or it has ended. now = 0 means
 * "clock not known yet" (SSR / hydration): trust the server, which only sends live deals.
 */
export function dealPriceAfter(deal, now = 0) {
  if (!deal || deal.fromPriceAfter == null) return null;
  const after = Number(deal.fromPriceAfter);
  if (!(Number(deal.fromPrice) > after)) return null;
  if (now && !isLive(deal, now)) return null;
  return after;
}

/** The live price promotion for a plan (plan item first, then whole-package item). */
export function pricePromoFor(promotions, variantId, now = Date.now()) {
  const p = promotions?.price;
  if (!p) return null;
  const entry = (variantId && p.byVariant?.[variantId]) || p.all || null;
  return isLive(entry, now) ? entry : null;
}

/** The live bonus-time promotion for a plan, or null. */
export function bonusPromoFor(promotions, variantId, now = Date.now()) {
  const b = promotions?.bonus;
  if (!b) return null;
  const entry = (variantId && b.byVariant?.[variantId]) || b.all || null;
  return isLive(entry, now) ? entry : null;
}

/** Bonus for one billing cycle { value, unit } from a bonus promotion, or null. */
export function bonusForCycle(entry, cycle) {
  const r = entry?.rules?.[cycle];
  if (!r) return null;
  const value = Math.floor(Number(r.value) || 0);
  if (!(value > 0) || (r.unit !== 'DAY' && r.unit !== 'MONTH')) return null;
  return { value, unit: r.unit };
}

/** "-20%" / "-Rp 10.000" */
export function discountLabel(entry) {
  if (!entry) return '';
  const v = Number(entry.discountValue) || 0;
  return entry.discountType === 'PERCENT' ? `-${v}%` : `-Rp ${Math.round(v).toLocaleString('id-ID')}`;
}

/** Split a duration into { d, h, m, s } (never negative). */
export function splitDuration(ms) {
  const t = Math.max(0, Math.floor(Number(ms) / 1000) || 0);
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}

/** "2d 03:04:05" style countdown text; days only when ≥ 1 day. */
export function countdownText(ms, dayLabel = 'd') {
  const { d, h, m, s } = splitDuration(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d > 0 ? `${d}${dayLabel} ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Affiliate link for a page path, e.g. affiliateLink('/marketplace/vps-a', 'ABCD2345'). */
export function affiliateLink(pathOrUrl, code, origin) {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : 'https://nodekpt.com');
  try {
    const u = new URL(pathOrUrl || '/', base);
    u.searchParams.set('aff', code);
    return u.toString();
  } catch {
    return `${base}/?aff=${encodeURIComponent(code)}`;
  }
}

/**
 * useSyncExternalStore [subscribe, getSnapshot] for a clock that only moves when one of `key`'s
 * deal ends (sorted ms, comma-joined) passes; it reads the real time on subscribe (PromoBits useDealEndNow).
 */
export function dealEndClock(key) {
  const ends = key ? key.split(',').map(Number) : [];
  let current = 0;
  let timer = null;
  const arm = (cb) => {
    const next = ends.find((e) => e > Date.now());
    if (next == null) return;
    // setTimeout caps at ~24.8 days; an early wake-up just re-arms.
    timer = setTimeout(() => { current = Date.now(); cb(); arm(cb); }, Math.min(next - Date.now(), 2 ** 31 - 1));
  };
  return [(cb) => { current = Date.now(); arm(cb); return () => clearTimeout(timer); }, () => current];
}
