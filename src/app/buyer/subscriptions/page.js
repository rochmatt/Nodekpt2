'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { RefreshCw, Calendar, AlertTriangle, CheckCircle, XCircle, Pause, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { ListSkeleton } from '../../components/Skeleton';
import styles from '../../components/dashboard.module.css';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

function daysUntil(date) {
  if (!date) return null;
  const ms = new Date(date).getTime() - Date.now();
  if (ms <= 0) return 0;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

const STATUS_STYLES = {
  ACTIVE:    { bg: 'var(--tw-green-100)', fg: 'var(--tw-green-800)', label: 'Aktif',     Icon: CheckCircle },
  PAST_DUE:  { bg: 'var(--tw-red-100)', fg: 'var(--tw-red-800)', label: 'Telat Bayar', Icon: AlertTriangle },
  CANCELLED: { bg: 'var(--tw-slate-100)', fg: 'var(--tw-slate-600)', label: 'Dibatalkan', Icon: Pause },
  EXPIRED:   { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-700)', label: 'Berakhir',  Icon: XCircle },
};

function StatusBadge({ status }) {
  const t = useTranslations('buyerSubsList');
  const s = STATUS_STYLES[status] || STATUS_STYLES.EXPIRED;
  const Icon = s.Icon;
  const labelKey = { ACTIVE: 'statusActive', PAST_DUE: 'statusPastDue', CANCELLED: 'statusCancelled', EXPIRED: 'statusExpired' }[status] || 'statusExpired';
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 10px', fontSize: 11, fontWeight: 600,
      borderRadius: 999, background: s.bg, color: s.fg,
    }}>
      <Icon size={12} /> {t(labelKey)}
    </span>
  );
}

function SubscriptionCard({ sub, onCancel, onToggle, onRetry, onPayNow, busy }) {
  const t = useTranslations('buyerSubsList');
  // Two distinct billing concepts (see currentPeriodEnd vs nextBillingAt split):
  //  - validUntil = paid-through / "berlaku sampai" (when the service actually ends)
  //  - nextCharge = next charge/retry / "jatuh tempo" (when the wallet is billed)
  // They coincide for a healthy sub and only diverge during a grace/retry window.
  const validUntil = sub.currentPeriodEnd || sub.nextBillingAt;
  const nextCharge = sub.nextBillingAt;
  const diverged = validUntil && nextCharge && Math.abs(new Date(validUntil).getTime() - new Date(nextCharge).getTime()) > 60000;
  const days = daysUntil(validUntil);
  const fmtDate = (d) => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium' });
  const cycleLabel = { MONTHLY: t('cycleMonthly'), QUARTERLY: t('cycleQuarterly'), YEARLY: t('cycleYearly') }[sub.billingCycle] || sub.billingCycle;

  return (
    <div className={styles.card} style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 15 }}>{sub.package?.name || t('pkgDeleted')}</strong>
            <StatusBadge status={sub.status} />
            {!sub.autoRenew && sub.status === 'ACTIVE' && (
              <span style={{ padding: '2px 8px', fontSize: 10, background: 'var(--tw-amber-100)', color: 'var(--tw-amber-800)', borderRadius: 999, fontWeight: 600 }}>
                {t('autoRenewOff')}
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {t('store')} <strong>{sub.seller?.storeName || '-'}</strong> · {(() => {
              // BAREMETAL: package spec is placeholder — show the real box spec (bareMetalSpec).
              if (sub.package?.fulfillmentType === 'BAREMETAL') {
                const b = sub.bareMetalSpec;
                return b && (b.cpu || b.ramGb || b.disks) ? [b.cpu, b.ramGb ? `${b.ramGb} GB` : null, b.disks].filter(Boolean).join(' · ') : '—';
              }
              // Base = the plan bought (API: subscription's original order); the package
              // columns only mirror the cheapest variant. Add-ons stack on top.
              const base = sub.orderedSpec || sub.package || {};
              const vcpu = ((base.vcpu || 0) + (sub.vpsInstance?.addonVcpu || 0)) || '?';
              const r = (base.ramMb || 0) + (sub.vpsInstance?.addonRamMb || 0);
              const ram = r ? Math.round(r / 1024) + 'GB' : '?';
              const disk = ((base.diskGb || 0) + (sub.vpsInstance?.addonDiskGb || 0)) || '?';
              return `${vcpu} vCPU · ${ram} RAM · ${disk}GB`;
            })()}
          </div>
          {sub.vpsInstance && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              VPS: <Link href={`/buyer/vps/${sub.vpsInstance.id}`} style={{ color: '#3b82f6' }}>
                {sub.vpsInstance.hostname || sub.vpsInstance.ipAddress || sub.vpsInstance.id.slice(0,8)} <ExternalLink size={10} style={{ verticalAlign: 'middle' }} />
              </Link>
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', minWidth: 140 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{rupiah(sub.amount)}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>per {cycleLabel}</div>
        </div>
      </div>

      {/* Billing date row — "berlaku sampai" (paid-through) is primary; the
          charge/retry date ("jatuh tempo") shows as a secondary line only when
          it differs (grace window) or the sub is PAST_DUE. */}
      <div style={{
        background: sub.status === 'PAST_DUE' ? 'var(--tw-red-100)' : 'var(--bg-primary)',
        padding: '8px 12px', borderRadius: 8, marginBottom: 10,
        display: 'flex', flexDirection: 'column', gap: 4,
      }}>
        <span style={{ fontSize: 12, color: sub.status === 'PAST_DUE' ? 'var(--tw-red-800)' : 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Calendar size={14} color={sub.status === 'PAST_DUE' ? '#991b1b' : '#64748b'} />
          <span>
            {sub.status === 'CANCELLED' ? t('endsOn') : t('validUntil')}
            <strong>{fmtDate(validUntil)}</strong>
            {days != null && days >= 0 && sub.status === 'ACTIVE' && (
              <span style={{ marginLeft: 6, color: 'var(--text-muted)' }}>{t('daysLeft', { days })}</span>
            )}
          </span>
        </span>
        {sub.status === 'PAST_DUE' ? (
          <span style={{ fontSize: 11.5, color: 'var(--tw-red-800)', paddingLeft: 22 }}>
            {t('renewalFailed')} · {t('retryOn')}<strong>{fmtDate(nextCharge)}</strong>
          </span>
        ) : (sub.status === 'ACTIVE' && sub.autoRenew && diverged && (
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', paddingLeft: 22 }}>
            {t('retryOn')}<strong>{fmtDate(nextCharge)}</strong>
          </span>
        ))}
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {sub.status === 'PAST_DUE' && (
          <button className="btn btn-primary btn-sm" disabled={busy === sub.id} onClick={() => onRetry(sub)}>
            <RefreshCw size={13} /> {t('retryNow')}
          </button>
        )}
        {sub.status === 'ACTIVE' && onPayNow && (
          <button className="btn btn-primary btn-sm" disabled={busy === sub.id} onClick={() => onPayNow(sub)}>
            <RefreshCw size={13} /> {t('payNow')}
          </button>
        )}
        {sub.status === 'ACTIVE' && sub.autoRenew && (
          <button className="btn btn-sm" disabled={busy === sub.id} onClick={() => onToggle(sub, false)}>
            <Pause size={13} /> {t('disableAutoRenew')}
          </button>
        )}
        {sub.status === 'ACTIVE' && !sub.autoRenew && (
          <button className="btn btn-sm" disabled={busy === sub.id} onClick={() => onToggle(sub, true)}>
            <RefreshCw size={13} /> {t('enableAutoRenew')}
          </button>
        )}
        {(sub.status === 'ACTIVE' || sub.status === 'PAST_DUE') && (
          <button className="btn btn-sm" disabled={busy === sub.id} style={{ color: 'var(--tw-red-700)' }} onClick={() => onCancel(sub)}>
            <XCircle size={13} /> {t('cancelSub')}
          </button>
        )}
        <Link href={`/buyer/subscriptions/${sub.id}`} className="btn btn-sm" style={{ marginLeft: 'auto' }}>
          {t('detailHistory', { count: sub._count?.renewals || 0 })}
        </Link>
      </div>
    </div>
  );
}

export default function BuyerSubscriptionsPage() {
  const t = useTranslations('buyerSubsList');
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    try {
      const data = await api.get('/api/buyer/subscriptions');
      setSubs(data.subscriptions || []);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function cancel(sub) {
    const reason = prompt(t('cancelPrompt', { name: sub.package?.name }));
    if (reason === null) return;
    setBusy(sub.id);
    try {
      await api.post(`/api/buyer/subscriptions/${sub.id}/cancel`, { reason });
      addToast(t('subCancelled'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('genericError'), 'error');
    } finally { setBusy(null); }
  }

  async function toggleAutoRenew(sub, value) {
    setBusy(sub.id);
    try {
      await api.put(`/api/buyer/subscriptions/${sub.id}/auto-renew`, { autoRenew: value });
      addToast(value ? t('autoRenewOnToast') : t('autoRenewOffToast'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('genericError'), 'error');
    } finally { setBusy(null); }
  }

  async function retry(sub) {
    if (!confirm(t('retryConfirm', { amount: Number(sub.amount).toLocaleString('id-ID') }))) return;
    setBusy(sub.id);
    try {
      const r = await api.post(`/api/buyer/subscriptions/${sub.id}/retry-renew`, {});
      if (r.ok) {
        addToast(t('renewSuccess'), 'success');
      } else {
        addToast(t('walletInsufficient'), 'error');
      }
      await load();
    } catch (e) {
      addToast(e.message || t('genericError'), 'error');
    } finally { setBusy(null); }
  }

  async function payNow(sub) {
    if (!confirm(t('payNowConfirm', { amount: Number(sub.amount).toLocaleString('id-ID') }))) return;
    setBusy(sub.id);
    try {
      const r = await api.post(`/api/buyer/subscriptions/${sub.id}/pay-now`, {});
      if (r.ok) {
        addToast(t('renewSuccess'), 'success');
      } else {
        addToast(t('walletInsufficient'), 'error');
      }
      await load();
    } catch (e) {
      addToast(e.message || t('genericError'), 'error');
    } finally { setBusy(null); }
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      {loading ? <ListSkeleton rows={4} cols={4} /> : subs.length === 0 ? (
        <div className={styles.card} style={{ textAlign: 'center', padding: 40 }}>
          <Calendar size={42} color="#94a3b8" style={{ marginBottom: 10 }} />
          <p style={{ color: 'var(--text-muted)' }}>
            {t('emptyState')}
          </p>
          <Link href="/marketplace" className="btn btn-primary btn-sm">{t('browseMarketplace')}</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {subs.map((s) => (
            <SubscriptionCard
              key={s.id} sub={s} busy={busy}
              onCancel={cancel} onToggle={toggleAutoRenew} onRetry={retry} onPayNow={payNow}
            />
          ))}
        </div>
      )}
    </>
  );
}
