/**
 * Shared dispute display helpers — used in buyer, seller, admin UI.
 * Keeping these centralized so the labels stay in sync. The components render
 * the active locale's label (i18n ns `disputes`); the exported maps keep the
 * Indonesian labels for callers that read them directly (admin).
 */
import { useTranslations } from 'next-intl';

export const REASON_LABEL = {
  DOWNTIME:      { label: 'VPS Sering Down' },
  PERFORMANCE:   { label: 'Performance Buruk' },
  SPEC_MISMATCH: { label: 'Spesifikasi Tidak Sesuai' },
  FRAUD:         { label: 'Indikasi Fraud' },
  OTHER:         { label: 'Lainnya' },
};

export const STATUS_BADGE = {
  OPEN:              { bg: 'var(--tw-amber-100)', fg: 'var(--tw-amber-800)', label: 'Baru Dibuka' },
  AWAITING_BUYER:    { bg: 'var(--tw-blue-100)', fg: 'var(--tw-blue-800)', label: 'Menunggu Buyer' },
  AWAITING_SELLER:   { bg: 'var(--tw-amber-200)', fg: 'var(--tw-amber-800)', label: 'Menunggu Seller' },
  AWAITING_ADMIN:    { bg: 'var(--tw-red-200)', fg: 'var(--tw-red-800)', label: 'Admin Mediator' },
  RESOLVED_BUYER:    { bg: 'var(--tw-emerald-100)', fg: 'var(--tw-emerald-800)', label: 'Buyer Menang' },
  RESOLVED_SELLER:   { bg: 'var(--tw-indigo-100)', fg: 'var(--tw-indigo-800)', label: 'Seller Menang' },
  RESOLVED_PARTIAL:  { bg: 'var(--tw-amber-100)', fg: 'var(--tw-yellow-800)', label: 'Resolusi Partial' },
  RESOLVED_TIMEOUT:  { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-600)', label: 'Timeout' },
  CANCELLED:         { bg: 'var(--tw-slate-100)', fg: '#64748b', label: 'Dibatalkan' },
};

export const RESOLUTION_LABEL = {
  REFUND_FULL: 'Refund Penuh',
  REFUND_PARTIAL: 'Refund Sebagian',
  NO_REFUND: 'Tanpa Refund',
  REPLACEMENT: 'Penggantian',
};

export function StatusBadge({ status }) {
  const t = useTranslations('disputes');
  const known = STATUS_BADGE[status];
  const cfg = known ? { ...known, label: t(`status_${status}`) } : { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-600)', label: status };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '3px 10px', fontSize: 11, fontWeight: 600,
      borderRadius: 999, background: cfg.bg, color: cfg.fg,
      whiteSpace: 'nowrap',
    }}>{cfg.label}</span>
  );
}

export function ReasonChip({ reason }) {
  const t = useTranslations('disputes');
  const label = REASON_LABEL[reason] ? t(`reason_${reason}`) : reason;
  return <span title={label}>{label}</span>;
}

/** Translated resolution label (REFUND_FULL → "Full refund" / "Refund Penuh"); null when unknown. */
export function useResolutionLabel() {
  const t = useTranslations('disputes');
  return (resolution) => (RESOLUTION_LABEL[resolution] ? t(`resolution_${resolution}`) : null);
}

export function isResolved(status) {
  return ['RESOLVED_BUYER', 'RESOLVED_SELLER', 'RESOLVED_PARTIAL', 'RESOLVED_TIMEOUT', 'CANCELLED'].includes(status);
}
