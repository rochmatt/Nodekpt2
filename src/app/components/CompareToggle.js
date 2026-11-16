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
import { Button } from '@/components/ui/button';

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
    <Button
      size="sm"
      variant={active ? 'default' : 'outline'}
      disabled={atCap}
      type="button"
      onClick={onClick}
      title={atCap ? t('compareMax', { max }) : active ? t('compareRemove') : t('compareAdd')}
      aria-label={active ? t('compareRemove') : t('compareAdd')}
      aria-pressed={active}
      style={style}
    >
      <Scale size={11} strokeWidth={2.5} />
      {active ? t('comparing') : t('compare')}
    </Button>
  );
}
