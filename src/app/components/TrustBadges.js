/**
 * Conversion-lift trust signals for a product card. Renders a compact row of:
 *   - ⭐ rating (only when reviewCount > 0)
 *   - ✅ Verified Seller (when seller.kycStatus === 'APPROVED')
 *   - 🔥 social proof ("12 dibeli minggu ini") when weeklySales ≥ threshold
 *
 * Designed to fit inline above/below the price block. Returns null when there
 * is nothing meaningful to show so existing card layouts don't get an empty
 * spacer.
 */
import { Star, ShieldCheck, Flame } from 'lucide-react';
import { useTranslations } from 'next-intl';

const SOCIAL_PROOF_THRESHOLD = 3;

export default function TrustBadges({
  rating,
  reviewCount,
  weeklySales,
  verified,
  size = 'sm',          // 'sm' | 'md'
  align = 'flex-start', // any flex justify value
  style,
}) {
  const t = useTranslations('trustBadges');
  const num = (v) => (v == null ? 0 : Number(v));
  const r = num(rating);
  const rc = num(reviewCount);
  const ws = num(weeklySales);
  const hasRating = rc > 0 && r > 0;
  const hasSocialProof = ws >= SOCIAL_PROOF_THRESHOLD;
  if (!hasRating && !verified && !hasSocialProof) return null;

  const iconSize = size === 'md' ? 13 : 11;
  const fontSize = size === 'md' ? 12 : 11;
  const padY = size === 'md' ? 3 : 2;
  const padX = size === 'md' ? 8 : 6;

  const pill = (bg, fg, border) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: `${padY}px ${padX}px`,
    borderRadius: 999,
    fontSize,
    fontWeight: 600,
    lineHeight: 1.1,
    whiteSpace: 'nowrap',
    background: bg,
    color: fg,
    border: border ? `1px solid ${border}` : 'none',
  });

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: align, ...style }}>
      {hasRating && (
        <span style={pill('#fffbeb', '#92400e', '#fde68a')} title={t('ratingTitle', { rating: r.toFixed(1), n: rc })}>
          <Star size={iconSize} fill="#f59e0b" stroke="#f59e0b" /> {r.toFixed(1)}
          <span style={{ color: 'var(--tw-amber-700)', fontWeight: 500 }}>({rc})</span>
        </span>
      )}
      {verified && (
        <span style={pill('var(--tint-accent-bg)', 'var(--tint-accent-fg-strong)', 'var(--tint-accent-line)')} title={t('kycTitle')}>
          <ShieldCheck size={iconSize} /> {t('verified')}
        </span>
      )}
      {hasSocialProof && (
        <span style={pill('#fef2f2', '#b91c1c', '#fecaca')} title={t('salesTitle', { n: ws })}>
          <Flame size={iconSize} fill="#ef4444" stroke="#ef4444" /> {t('boughtWeek', { n: ws })}
        </span>
      )}
    </div>
  );
}
