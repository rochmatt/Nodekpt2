'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle } from 'lucide-react';

/**
 * Escalating expiry reminder for services that TRULY lapse at a fixed date with
 * no auto-renew (manual-fulfillment VPS/RDP). Mirrors the H-7/3/1 notification:
 * a muted "valid until" while far out, an amber warning inside 7 days, red inside
 * 3, and a red "expired" once past due. Renders nothing without a date.
 *
 * Self-contained: reads the shared `buyerVps` message namespace, so any buyer
 * surface (VPS Saya cards, Orders table) can drop it in with just `expiresAt`.
 * Do NOT use it for auto-renewing subscriptions — "expires in N days" misleads
 * when the service actually renews.
 *
 * `warnOnly` renders nothing while comfortably far out (>7 days) — for surfaces
 * that already show the expiry date elsewhere (e.g. the order-detail "Berakhir"
 * row) and only want the escalating warning badge, not a redundant date line.
 */
export default function ExpiryReminder({ expiresAt, warnOnly = false }) {
  const t = useTranslations('buyerVps');
  if (!expiresAt) return null;
  const DAY = 86400000;
  const ms = new Date(expiresAt).getTime() - Date.now();
  const date = new Date(expiresAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  // Comfortably far out → a muted "valid until" line, or nothing when warnOnly.
  if (ms > 7 * DAY) {
    return warnOnly ? null : <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('validUntil', { date })}</span>;
  }
  const badge = (color, bg, border, label) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 700, color, background: bg, border: `1px solid ${border}`, borderRadius: 999, padding: '3px 10px' }}>
      <AlertTriangle size={12} /> {label} · {date}
    </span>
  );
  if (ms <= 0) return badge('var(--status-unpaid-fg)', 'var(--status-unpaid-bg)', 'var(--status-unpaid-bd)',t('expiryExpired'));
  const daysCeil = Math.ceil(ms / DAY);
  const label = daysCeil <= 1 ? t('expiryTomorrow') : t('expiryInDays', { days: daysCeil });
  return daysCeil <= 3
    ? badge('var(--status-unpaid-fg)', 'var(--status-unpaid-bg)', 'var(--status-unpaid-bd)',label)   // ≤3 days: red
    : badge('var(--status-warn-fg)', 'var(--status-warn-bg)', 'var(--status-warn-bd)', label);  // ≤7 days: amber
}
