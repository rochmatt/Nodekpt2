'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../../../lib/api';
import useStatusLabel from '../../../lib/useStatusLabel';
import { useToast } from '../../../components/Toast';
import styles from '../../../components/dashboard.module.css';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

const SUB_STATUS_KEY = { ACTIVE: 'statusActive', PAST_DUE: 'statusPastDue', CANCELLED: 'statusCancelled', EXPIRED: 'statusExpired' };

const RENEWAL_STATUS = {
  SUCCESS:           { Icon: CheckCircle,    color: '#059669', labelKey: 'renewSuccess' },
  FAILED_NO_FUNDS:   { Icon: AlertTriangle,  color: '#d97706', labelKey: 'renewNoFunds' },
  FAILED_INTERNAL:   { Icon: XCircle,        color: 'var(--tw-red-600)', labelKey: 'renewError' },
};

export default function SubscriptionDetailPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('buyerSubscriptionDetail');
  const tc = useTranslations('common');
  const tl = useTranslations('buyerSubsList'); // status labels shared with the list page
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const [sub, setSub] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    api.get(`/api/buyer/subscriptions/${id}`)
      .then((d) => setSub(d.subscription))
      .catch((e) => addToast(e.message || t('loadFailed'), 'error'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="spinner" />;
  if (!sub) return <div className={styles.card}>{t('notFound')}</div>;

  return (
    <>
      <Link href="/buyer/subscriptions" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, color: '#3b82f6', marginBottom: 12 }}>
        <ArrowLeft size={14} /> {tc('back')}
      </Link>

      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{sub.package?.name}</h1>
        <p className={styles.pageSubtitle}>{t('store', { name: sub.seller?.storeName || '' })}</p>
      </div>

      {/* Summary */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <table className={`${styles.table} ${styles.kvTable}`}>
          <tbody>
            <tr><td style={{ fontWeight: 600 }}>{t('status')}</td><td>{SUB_STATUS_KEY[sub.status] ? tl(SUB_STATUS_KEY[sub.status]) : sub.status}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('autoRenew')}</td><td>{sub.autoRenew ? t('on') : t('off')}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('cycle')}</td><td>{sub.billingCycle && t.has(`cycle_${sub.billingCycle}`) ? t(`cycle_${sub.billingCycle}`) : sub.billingCycle}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('specs')}</td><td style={{ fontSize: 12.5 }}>{
              sub.package?.fulfillmentType === 'BAREMETAL'
                ? (sub.bareMetalSpec ? ([sub.bareMetalSpec.cpu, sub.bareMetalSpec.ramGb ? `${sub.bareMetalSpec.ramGb} GB` : null, sub.bareMetalSpec.disks].filter(Boolean).join(' · ') || '—') : '—')
                // The plan bought (API: subscription's original order), not the cheapest-variant summary.
                : (() => { const sp = sub.orderedSpec || sub.package || {}; return `${sp.vcpu || '-'} vCPU · ${sp.ramMb ? (sp.ramMb >= 1024 ? `${Math.round(sp.ramMb / 1024)} GB` : `${sp.ramMb} MB`) : '-'} · ${sp.diskGb || '-'} GB`; })()
            }</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('costPerCycle')}</td><td>{rupiah(sub.amount)}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('nextRenewal')}</td><td>{new Date(sub.nextBillingAt).toLocaleString('id-ID')}</td></tr>
            {sub.failedAttempts > 0 && <tr><td style={{ fontWeight: 600 }}>{t('failedAttempts')}</td><td>{sub.failedAttempts}</td></tr>}
            {sub.pastDueAt && <tr><td style={{ fontWeight: 600 }}>{t('pastDueSince')}</td><td>{new Date(sub.pastDueAt).toLocaleString('id-ID')}</td></tr>}
            {sub.cancelledAt && <tr><td style={{ fontWeight: 600 }}>{t('cancelledAt')}</td><td>{new Date(sub.cancelledAt).toLocaleString('id-ID')}</td></tr>}
            {sub.cancelReason && <tr><td style={{ fontWeight: 600 }}>{t('reason')}</td><td>{sub.cancelReason}</td></tr>}
            <tr><td style={{ fontWeight: 600 }}>{t('created')}</td><td>{new Date(sub.createdAt).toLocaleString('id-ID')}</td></tr>
            {sub.vpsInstance && (
              <tr><td style={{ fontWeight: 600 }}>VPS</td><td>
                <Link href={`/buyer/vps/${sub.vpsInstance.id}`}>
                  {sub.vpsInstance.hostname || sub.vpsInstance.ipAddress || sub.vpsInstance.id.slice(0,8)}
                </Link> · {sub.vpsInstance.status}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Renewal log */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('renewalLog', { count: sub.renewals?.length || 0 })}</h3>
        {(sub.renewals || []).length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>{t('noRenewals')}</p>
        ) : (
          <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead><tr><th>{t('colDate')}</th><th>{t('colAttempt')}</th><th>{t('colStatus')}</th><th>{t('colWallet')}</th><th>{t('colNote')}</th></tr></thead>
            <tbody>
              {sub.renewals.map((r) => {
                const meta = RENEWAL_STATUS[r.status] || RENEWAL_STATUS.FAILED_INTERNAL;
                const Icon = meta.Icon;
                return (
                  <tr key={r.id}>
                    <td>{new Date(r.attemptedAt).toLocaleString('id-ID')}</td>
                    <td>#{r.attempt}</td>
                    <td><Icon size={14} color={meta.color} style={{ verticalAlign: 'middle' }} /> {t(meta.labelKey)}</td>
                    <td>{rupiah(r.walletApplied)}</td>
                    <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.failureReason || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {/* Orders */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('relatedOrders', { count: sub.orders?.length || 0 })}</h3>
        {(sub.orders || []).length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>{t('noOrders')}</p>
        ) : (
          <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead><tr><th>{t('colNumber')}</th><th>{t('colDate')}</th><th>{t('colAmount')}</th><th>{t('colStatus')}</th><th>{t('colValidUntil')}</th></tr></thead>
            <tbody>
              {sub.orders.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/buyer/orders/${o.orderNumber || o.id}`}>{o.orderNumber || o.id.slice(0,8)}</Link></td>
                  <td>{new Date(o.createdAt).toLocaleString('id-ID')}</td>
                  <td>{rupiah(o.amount)}</td>
                  <td>{sl(o.status)}</td>
                  <td>{o.expiresAt ? new Date(o.expiresAt).toLocaleString('id-ID') : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </>
  );
}
