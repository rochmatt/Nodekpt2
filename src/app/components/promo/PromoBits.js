'use client';

/**
 * Buyer-facing building blocks for seller promotions (Pusat Promosi):
 *   useNow()        one shared 1-second clock (no setState in effects; hydration-safe)
 *   useDealEndNow() clock that only moves when a deal ends (cards and lists)
 *   Countdown       "Ends in 2d 03:04:05"
 *   DealBadge       card pill: Flash Sale -50% / -20% / Bonus time
 *   DealPrice       strike-through "from" price for cards
 *   PromoBanner     product-page banner: deal, countdown, units left, per-buyer cap, bonus rules
 *   VoucherChips    public store vouchers with Use / Copy
 * Colours come from theme tokens so every piece works in light and dark mode.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Zap, Tag, Gift, Clock, Ticket, Copy, Package } from 'lucide-react';
import { countdownText, isLive, dealPriceAfter, dealEndClock } from '../../lib/promo';

// ---------------------------------------------------------------------------
// Shared clock
// ---------------------------------------------------------------------------
const listeners = new Set();
let timer = null;
let current = 0;
function subscribe(cb) {
  listeners.add(cb);
  if (!timer) {
    current = Date.now();
    timer = setInterval(() => { current = Date.now(); listeners.forEach((l) => l()); }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) { clearInterval(timer); timer = null; }
  };
}
const getSnapshot = () => current;
const getServerSnapshot = () => 0;

/** Current time in ms, ticking every second; 0 during SSR/hydration (treat as "unknown"). */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const rupiah = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;

// ---------------------------------------------------------------------------
// Countdown
// ---------------------------------------------------------------------------
export function Countdown({ endsAt, style }) {
  const t = useTranslations('promo');
  const now = useNow();
  if (!endsAt || !now) return null;
  const left = new Date(endsAt).getTime() - now;
  if (left <= 0) return <span style={style}>{t('ended')}</span>;
  return (
    <span style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      {t('endsIn', { time: countdownText(left, t('dayShort')) })}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Card pieces
// ---------------------------------------------------------------------------

/** deal = { kind, label, endsAt, quotaLeft, fromPrice, fromPriceAfter, bonus } from the card feed. */
export function DealBadge({ deal, style }) {
  const t = useTranslations('promo');
  const now = useDealEndNow([deal, deal?.bonus]);
  if (!deal) return null;
  const priceLive = deal.label && (!now || isLive(deal, now));
  const bonusLive = deal.bonus && (!now || !deal.bonus.endsAt || new Date(deal.bonus.endsAt).getTime() > now);
  if (!priceLive && !bonusLive) return null;
  const pill = {
    display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 7,
    fontSize: 11, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'nowrap',
  };
  return (
    <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', ...style }}>
      {priceLive && (deal.kind === 'FLASH_SALE' ? (
        <span style={{ ...pill, background: 'var(--accent-deal)', color: 'var(--text-inverse)' }}>
          <Zap size={11} /> {t('flashSale')} {deal.label}
        </span>
      ) : (
        <span style={{ ...pill, background: 'var(--status-unpaid-bg)', color: 'var(--status-unpaid-fg)', border: '1px solid var(--status-unpaid-bd)' }}>
          <Tag size={11} /> {t('discount')} {deal.label}
        </span>
      ))}
      {bonusLive && (
        <span style={{ ...pill, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)' }}>
          <Gift size={11} /> {t('bonusTime')}
        </span>
      )}
    </span>
  );
}

/** "Rp 100.000 → Rp 80.000" for a card's starting price (monthly), or null when no live price deal. */
export function DealPrice({ deal, perLabel, style }) {
  const now = useDealEndNow(deal);
  if (!deal || !deal.fromPriceAfter || !(deal.fromPrice > deal.fromPriceAfter)) return null;
  if (now && !isLive(deal, now)) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', ...style }}>
      <s style={{ color: 'var(--text-tertiary)', fontSize: '0.85em', fontWeight: 500 }}>{rupiah(deal.fromPrice)}</s>
      <span style={{ color: 'var(--accent-deal)', fontWeight: 800 }}>{rupiah(deal.fromPriceAfter)}{perLabel || ''}</span>
    </span>
  );
}

/**
 * Renders `render(deal)` while the card's price deal is live (end time not passed, quota left),
 * otherwise `children` (the normal price). Keeps the ticking clock out of the card itself.
 */
export function DealSwitch({ deal, render, children }) {
  const now = useDealEndNow(deal);
  return dealPriceAfter(deal, now) != null ? render(deal) : (children ?? null);
}

const noSubscribe = () => () => {};
/**
 * useNow() for a visible per-second countdown that only runs while `active`; otherwise never
 * subscribes (returns 0 = "unknown", trust the server).
 */
export function useDealNow(active) {
  return useSyncExternalStore(active ? subscribe : noSubscribe, active ? getSnapshot : getServerSnapshot, getServerSnapshot);
}

/**
 * Clock for "is this deal still live?" checks on cards and card lists (pass the deals). It is a
 * real time after hydration (0 before = trust the server) and then only moves when one of the
 * deals ends, so isLive() answers exactly as with a per-second clock but nothing re-renders in
 * between. Re-rendering the home product grid every second was a 25-230 ms long task each
 * second that made scrolling stutter (2026-12-05).
 */
export function useDealEndNow(deals) {
  const list = [deals].flat().filter(Boolean);
  // No deal at all: never subscribe (0), like the old useDealNow(false), so a deal-less list skips the post-hydration render.
  const key = list.length ? list.map((d) => Date.parse(d.endsAt)).filter(Number.isFinite).sort((a, b) => a - b).join(',') : null;
  const [sub, snap] = useMemo(() => (key == null ? [noSubscribe, getServerSnapshot] : dealEndClock(key)), [key]);
  return useSyncExternalStore(sub, snap, getServerSnapshot);
}

// ---------------------------------------------------------------------------
// Product page banner
// ---------------------------------------------------------------------------

/**
 * entry   live price promotion for the selected plan (from lib/promo pricePromoFor), or null
 * bonus   live bonus promotion for the selected plan, or null
 * cycleLabel(cycleId) → localized cycle name
 */
// Bonus rules are listed short → long, like the billing-cycle cards.
const CYCLE_ORDER = { MONTHLY: 1, QUARTERLY: 3, SEMIANNUAL: 6, YEARLY: 12, BIENNIAL: 24 };

export function PromoBanner({ entry, bonus, cycleLabel, style }) {
  const t = useTranslations('promo');
  if (!entry && !bonus) return null;
  const flash = entry?.kind === 'FLASH_SALE';
  return (
    <div style={{ display: 'grid', gap: 8, ...style }}>
      {entry && (
        // Three left-aligned rows: the deal (+ the seller's promotion name as a chip — a name,
        // not a code: price promotions apply on their own), then units left + countdown, then
        // the per-buyer cap as a quiet note.
        <div style={{
          display: 'grid', gap: 6, padding: '10px 12px', borderRadius: 10, minWidth: 0,
          background: flash ? 'var(--accent-deal)' : 'var(--status-unpaid-bg)',
          color: flash ? 'var(--text-inverse)' : 'var(--status-unpaid-fg)',
          border: flash ? 'none' : '1px solid var(--status-unpaid-bd)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap' }}>
              {flash ? <Zap size={16} aria-hidden="true" /> : <Tag size={16} aria-hidden="true" />}
              {flash ? t('flashSale') : t('discount')} {entry.label}
            </span>
            {entry.name && (
              <span title={entry.name} style={{
                maxWidth: '100%', padding: '1px 8px', borderRadius: 7, fontSize: 11.5, fontWeight: 700, lineHeight: 1.5,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                background: 'color-mix(in srgb, currentColor 10%, transparent)',
                border: '1px solid color-mix(in srgb, currentColor 35%, transparent)',
              }}>{entry.name}</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px 16px', flexWrap: 'wrap', fontSize: 12, fontWeight: 600 }}>
            {entry.quotaLeft != null && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Package size={13} aria-hidden="true" />{t('quotaLeft', { n: entry.quotaLeft })}</span>
            )}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Clock size={13} aria-hidden="true" /><Countdown endsAt={entry.endsAt} /></span>
          </div>
          {entry.perBuyerLimit != null && (
            <div style={{ fontSize: 11.5, opacity: 0.85 }}>{t('perBuyer', { n: entry.perBuyerLimit })}</div>
          )}
          {entry.kind === 'DISCOUNT' && <div style={{ fontSize: 11.5, lineHeight: 1.5 }}>{t(entry.discountDuration === 'RECURRING' ? 'recurringPeriodNote' : 'firstPeriodNote')}</div>}
        </div>
      )}
      {bonus && (
        <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13 }}>
            <Gift size={15} /> {t('bonusTime')} <span style={{ fontWeight: 500, fontSize: 12 }}>· {bonus.name}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            {Object.entries(bonus.rules || {}).sort(([a], [b]) => (CYCLE_ORDER[a] || 99) - (CYCLE_ORDER[b] || 99)).map(([cycle, r]) => (
              <span key={cycle} style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 8px', borderRadius: 7, background: 'var(--bg-card)', border: '1px solid var(--tint-accent-bd)' }}>
                {t('bonusOnCycle', { cycle: cycleLabel ? cycleLabel(cycle) : cycle, bonus: bonusText(t, r) })}
              </span>
            ))}
          </div>
          <div style={{ fontSize: 11, marginTop: 6, opacity: 0.9 }}><Countdown endsAt={bonus.endsAt} /></div>
        </div>
      )}
    </div>
  );
}

/** "+1 month" / "+7 days" (localized). */
export function bonusText(t, r) {
  if (!r) return '';
  return r.unit === 'MONTH' ? t('bonusMonths', { n: Number(r.value) }) : t('bonusDays', { n: Number(r.value) });
}

// ---------------------------------------------------------------------------
// Vouchers
// ---------------------------------------------------------------------------

/**
 * vouchers = [{ code, description, type, value, minOrderAmount, maxDiscount, validUntil, audience, remaining }]
 * onApply(code) → apply in the checkout box (omit to show Copy only).
 */
export function VoucherChips({ vouchers, onApply, appliedCode, compact = false, style }) {
  const t = useTranslations('promo');
  const locale = useLocale();
  if (!Array.isArray(vouchers) || vouchers.length === 0) return null;
  const fmtDate = (d) => new Date(d).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short' });
  async function copy(code) {
    try { await navigator.clipboard.writeText(code); } catch { /* clipboard blocked — the code is visible anyway */ }
  }
  return (
    <div style={{ display: 'grid', gap: 8, ...style }}>
      {!compact && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
          <Ticket size={14} /> {t('voucherTitle')}
        </div>
      )}
      {vouchers.map((v) => {
        const applied = appliedCode && appliedCode.toUpperCase() === v.code;
        const off = v.type === 'PERCENT' ? t('voucherPercent', { v: Number(v.value) }) : t('voucherFixed', { amount: rupiah(v.value) });
        return (
          <div key={v.code} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10,
            border: `1px dashed ${applied ? 'var(--tint-accent-fg)' : 'var(--status-unpaid-bd)'}`,
            background: applied ? 'var(--tint-accent-bg)' : 'var(--status-unpaid-bg)',
          }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--status-unpaid-fg)' }}>
                {off}{v.type === 'PERCENT' && v.maxDiscount ? ` · ${t('voucherMax', { amount: rupiah(v.maxDiscount) })}` : ''}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <code style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{v.code}</code>
                {v.minOrderAmount > 0 && <span>{t('voucherMin', { amount: rupiah(v.minOrderAmount) })}</span>}
                {v.audience === 'NEW_BUYER' && <span>{t('voucherNewBuyer')}</span>}
                {v.validUntil && <span>{t('voucherUntil', { date: fmtDate(v.validUntil) })}</span>}
                {v.remaining != null && <span>{t('voucherRemaining', { n: v.remaining })}</span>}
              </div>
            </div>
            {onApply ? (
              <button type="button" onClick={() => onApply(v.code)} disabled={applied}
                style={{ flexShrink: 0, padding: '5px 10px', fontSize: 12, fontWeight: 700, borderRadius: 7, cursor: applied ? 'default' : 'pointer', border: '1px solid var(--status-unpaid-fg)', background: applied ? 'transparent' : 'var(--status-unpaid-fg)', color: applied ? 'var(--status-unpaid-fg)' : 'var(--text-inverse)' }}>
                {applied ? t('voucherApplied') : t('voucherUse')}
              </button>
            ) : (
              <button type="button" onClick={() => copy(v.code)} title={t('voucherCopy')}
                style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', fontSize: 12, fontWeight: 700, borderRadius: 7, cursor: 'pointer', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                <Copy size={12} /> {t('voucherCopy')}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Localized message for a checkout / voucher error code, falling back to the server text. */
export function usePromoErrorText() {
  const t = useTranslations('promo');
  return (code, fallback, vars = {}) => {
    const key = code ? `err_${code}` : null;
    if (key && t.has(key)) return t(key, vars);
    return fallback || t('err_generic');
  };
}
