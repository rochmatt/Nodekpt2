'use client';

import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

const btn = (disabled) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  width: 28, height: 28, border: 'none', background: 'transparent',
  color: disabled ? 'var(--text-tertiary)' : 'var(--text-primary)',
  cursor: disabled ? 'not-allowed' : 'pointer', borderRadius: 6,
});

/**
 * Reusable quantity stepper for the marketplace checkout (buy N units = N
 * separate orders paid together via the cart). max defaults to 20 — the
 * pay-group ceiling — and is further clamped to available stock by the caller.
 */
export default function QuantityStepper({ value, onChange, max = 20, min = 1, availableLabel }) {
  const t = useTranslations('common');
  const v = Math.max(min, Math.min(max, Number(value) || min));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--border-color)', borderRadius: 8, padding: 2 }}>
        <button type="button" onClick={() => onChange(Math.max(min, v - 1))} disabled={v <= min} aria-label={t('decreaseQty')} style={btn(v <= min)}>
          <Minus size={14} />
        </button>
        <span style={{ minWidth: 28, textAlign: 'center', fontSize: 14, fontWeight: 700 }}>{v}</span>
        <button type="button" onClick={() => onChange(Math.min(max, v + 1))} disabled={v >= max} aria-label={t('increaseQty')} style={btn(v >= max)}>
          <Plus size={14} />
        </button>
      </div>
      {availableLabel ? <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{availableLabel}</span> : null}
    </div>
  );
}
