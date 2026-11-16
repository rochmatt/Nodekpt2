'use client';

import { Tag } from 'lucide-react';

/**
 * Discount/promo pill for product cards. Renders nothing when `promo` is empty,
 * so callers can drop it in unconditionally. `promo` = { code, label, type,
 * value } as returned by the marketplace API (couponService.promoBadgesForPackages).
 *
 * Self-contained inline styles so it works in both CSS-module cards (main grid,
 * store) and inline-styled cards (proxy) without importing anything extra.
 *   variant="overlay" (default) → solid rose pill meant as an absolute corner
 *                                  overlay on the product image; pass `style` to
 *                                  position it (top/left/zIndex).
 *   variant="inline"            → soft tinted pill that sits inline in the body.
 */
export default function PromoBadge({ promo, variant = 'overlay', style }) {
  if (!promo || !promo.label) return null;
  const base = {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    fontWeight: 800, whiteSpace: 'nowrap', lineHeight: 1, borderRadius: 999,
  };
  const skin = variant === 'inline'
    ? { fontSize: '0.68rem', padding: '3px 8px', background: 'var(--tw-rose-50)', color: 'var(--tw-rose-700)', border: '1px solid var(--tw-rose-200)' }
    : { fontSize: '0.7rem', padding: '5px 10px', color: '#fff', background: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)', boxShadow: '0 2px 8px rgba(225,29,72,0.35)' };
  return (
    <span title={`Promo ${promo.code}`} style={{ ...base, ...skin, ...style }}>
      <Tag size={12} strokeWidth={2.6} /> {promo.label}
    </span>
  );
}
