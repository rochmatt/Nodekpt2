'use client';

/**
 * Small Compare icon button for product cards. Renders as a circular pill —
 * outlined when the product is NOT in the compare list, filled (teal) when
 * it IS. Clicking toggles state; clicking near a card Link must not trigger
 * the parent navigation, so we stopPropagation + preventDefault here.
 *
 * Caller props:
 *   - product: the package object from the marketplace listing API.
 *   - style: optional positioning overrides (e.g. absolute top/right on a cover).
 *
 * Skipped for proxy products — those have no comparable spec dimensions.
 */

import { Scale } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCompare } from '../lib/compare';
import { isProxyItem } from '../lib/proxyLines';

export default function CompareToggle({ product, style }) {
  const { has, toggle, count, max } = useCompare();
  const t = useTranslations('common');
  if (!product) return null;

  // Hide for proxy products (no specs to compare against VPS).
  if (isProxyItem(product)) return null;

  const key = product.packageId || product.id;
  const active = has(key);
  const atCap = !active && count >= max;

  function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (atCap) {
      // Soft block — visually telegraph the cap; if a global toast exists,
      // callers can dispatch one. We keep this component dependency-free.
      return;
    }
    toggle(product);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={atCap ? t('compareMax', { max }) : active ? t('compareRemove') : t('compareAdd')}
      aria-label={active ? t('compareRemove') : t('compareAdd')}
      aria-pressed={active}
      style={{
        background: active ? '#0d9488' : 'var(--glass-96)',
        color: active ? '#fff' : 'var(--tw-slate-900)',
        border: active ? '1px solid #0d9488' : '1px solid var(--border-color-hover)',
        borderRadius: 999,
        padding: '5px 10px',
        fontSize: 11,
        fontWeight: 600,
        cursor: atCap ? 'not-allowed' : 'pointer',
        display: 'inline-flex', alignItems: 'center', gap: 4,
        boxShadow: active ? '0 4px 10px rgba(13,148,136,0.3)' : '0 2px 6px rgba(15,23,42,0.12)',
        opacity: atCap ? 0.5 : 1,
        transition: 'background 120ms ease, color 120ms ease, transform 120ms ease',
        ...(style || {}),
      }}
    >
      <Scale size={11} strokeWidth={2.5} />
      {active ? t('comparing') : t('compare')}
    </button>
  );
}
