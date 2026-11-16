'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CalendarClock, CheckCircle2, RefreshCw, Wallet } from 'lucide-react';

const money = value => `Rp ${(Number(value) || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;

export default function BareMetalBillingStatus({ renewal, onRefresh, refreshing, formatDate }) {
  const t = useTranslations('buyerBaremetal');
  if (!renewal) return null;
  const r = renewal;
  const overdue = r.paymentSuspended && r.autoRenew;
  const expired = overdue && r.graceExpired;
  const term = r.scheme === 'BLOCK'
    ? (r.hours % 24 === 0 ? t('renewalTermDays', { hours: r.hours, days: r.hours / 24 }) : t('renewalTermHours', { hours: r.hours }))
    : r.hours > 1 ? t('renewalTermHours', { hours: r.hours }) : t('renewalPerHour');
  const title = !r.autoRenew ? t('renewalStopping') : r.firstBlockPaid ? t('renewalFirstPaid')
    : overdue ? (expired ? t('renewalGraceExpired') : r.balanceSufficient ? t('renewalWaiting') : t('renewalInsufficient')) : t('renewalAutoEnabled');
  const button = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '9px 12px', minHeight: 42, borderRadius: 8, fontSize: 12, fontWeight: 700, textDecoration: 'none', cursor: 'pointer' };
  return <section aria-label={t('renewalPanel')} data-baremetal-renewal style={{ marginTop: 12, padding: 13, borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', fontSize: 12, lineHeight: 1.6, overflowWrap: 'anywhere' }}>
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 7, fontWeight: 700, color: overdue ? 'var(--tw-orange-700)' : 'var(--accent-primary)' }}>
      {overdue ? <CalendarClock size={15} /> : <CheckCircle2 size={15} />} {title}
    </div>
    <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '3px 8px' }}>
      <strong style={{ color: 'var(--text-primary)', fontSize: 16 }}>{money(r.amount)}</strong>
      <span style={{ color: 'var(--text-secondary)' }}>/ {term}</span>
    </div>
    <div style={{ marginTop: 3, color: 'var(--text-secondary)' }}><Wallet size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />{t('renewalWallet', { amount: money(r.walletBalance) })}</div>
    {!r.firstBlockPaid && r.autoRenew && overdue && !r.balanceSufficient && !expired && <p style={{ margin: '6px 0 0', color: 'var(--tw-orange-700)' }}>{t('renewalShortfall', { amount: money(Math.ceil(r.shortfall)) })}</p>}
    <p style={{ margin: '7px 0 0', color: 'var(--text-secondary)' }}>
      {!r.autoRenew ? t('renewalStopNote') : r.firstBlockPaid ? t('renewalFirstPaidNote')
        : expired ? t('renewalExpiredNote') : overdue ? t('renewalWaitNote', { minutes: r.checkIntervalMinutes })
          : r.scheme === 'BLOCK' ? t('renewalBlockNote') : t('renewalHourlyNote')}
    </p>
    {r.paidThrough && r.scheme === 'BLOCK' && r.paidThroughActive && <p style={{ margin: '5px 0 0', color: 'var(--text-secondary)' }}>{t('paidUntil', { date: formatDate(r.paidThrough) })}</p>}
    {overdue && r.graceEndsAt && !expired && <p style={{ margin: '5px 0 0', color: 'var(--text-tertiary)' }}>{t('renewalGraceUntil', { date: formatDate(r.graceEndsAt) })}</p>}
    {overdue && <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <button type="button" disabled={refreshing} onClick={onRefresh} style={{ ...button, border: '1px solid var(--accent-primary)', background: 'var(--accent-primary)', color: '#fff', opacity: refreshing ? .6 : 1 }}>
        <RefreshCw size={13} /> {refreshing ? t('renewalRefreshing') : t('renewalRefresh')}
      </button>
      <Link href="/buyer/wallet" style={{ ...button, border: '1px solid var(--border-color)', background: 'var(--bg-surface)', color: 'var(--accent-primary)' }}>{!r.balanceSufficient && !expired ? t('renewalTopup') : t('renewalViewWallet')}</Link>
    </div>}
  </section>;
}
