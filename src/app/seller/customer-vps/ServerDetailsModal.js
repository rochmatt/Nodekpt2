'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { X, Loader2, RefreshCw, Copy } from 'lucide-react';
import { api } from '../../lib/api';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import styles from './serverDetails.module.css';

const money = (value) => value == null ? '—' : `Rp ${Math.round(Number(value)).toLocaleString('id-ID')}`;

export default function ServerDetailsModal({ orderId, onClose }) {
  const t = useTranslations('sellerServerDetails');
  const sl = useStatusLabel();
  const locale = useLocale();
  const { addToast } = useToast();
  const dialogRef = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: true, detail: null, error: null });

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    let current = true;
    api.get(`/api/seller/baremetal/customer-servers/${encodeURIComponent(orderId)}`)
      .then(({ server }) => { if (current) setState({ loading: false, detail: server, error: null }); })
      .catch((e) => { if (current) setState({ loading: false, detail: null, error: e.message || t('loadFailed') }); });
    return () => { current = false; };
  }, [orderId, attempt, t]);

  const date = (value) => value && Number.isFinite(new Date(value).getTime())
    ? `${new Date(value).toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB` : '—';
  async function copy(value) {
    try { await navigator.clipboard.writeText(value); addToast(t('copied'), 'success'); }
    catch { addToast(t('copyFailed'), 'error'); }
  }
  function field(label, value, copyable = false) {
    return <div className={styles.field} key={label}>
      <dt>{label}</dt>
      <dd>{value || '—'}{copyable && value && <button type="button" className={styles.copy} onClick={() => copy(value)} aria-label={t('copyValue', { value })}><Copy size={13} /></button>}</dd>
    </div>;
  }
  const d = state.detail;
  const s = d?.server;
  const active = d?.addons.filter((a) => a.status === 'APPLIED') || [];
  const history = d?.addons.filter((a) => a.status !== 'APPLIED') || [];
  const kindLabel = (kind) => ['IPV4', 'RAM', 'DISK', 'VCPU', 'BACKUP'].includes(kind) ? t(`kind${kind}`) : kind;
  function addon(row) {
    const knownStatus = ['APPLIED', 'PENDING', 'REJECTED', 'REVERSED'].includes(row.status);
    const quantity = row.kind === 'IPV4' ? `${row.quantity} IP` : ['RAM', 'DISK'].includes(row.kind) ? `${row.quantity} GB` : String(row.quantity);
    return <article className={styles.addon} key={row.id} data-addon-status={row.status}>
      <div className={styles.addonHeading}>
        <strong>{kindLabel(row.kind)}</strong>
        <span className={row.status === 'APPLIED' ? styles.active : styles.historyStatus}>{knownStatus ? t(`status${row.status}`) : row.status}</span>
      </div>
      {row.kind === 'IPV4' && <div className={styles.address}>{row.address || t('addressMissing')}{row.address && <button className={styles.copy} type="button" onClick={() => copy(row.address)} aria-label={t('copyValue', { value: row.address })}><Copy size={14} /></button>}</div>}
      <dl className={styles.grid}>
        {field(t('quantity'), quantity)}
        {field(t('monthlyDelta'), t('perMonth', { amount: money(row.monthlyDelta) }))}
        {field(t('addedAt'), date(row.createdAt))}
        {field(t('installedAt'), date(row.installedAt))}
      </dl>
    </article>;
  }

  return <dialog ref={dialogRef} className={styles.dialog} onCancel={onClose} aria-labelledby="server-details-title">
    <header className={styles.header}>
      <div><h2 id="server-details-title">{t('title')}</h2>{s && <p>{s.productId || '—'} · {d.orderNumber || '—'}</p>}</div>
      <button type="button" className={styles.close} onClick={onClose} aria-label={t('close')} autoFocus><X size={20} /></button>
    </header>
    <div className={styles.body} aria-busy={state.loading}>
      {state.loading && <div className={styles.message} role="status"><Loader2 size={20} className="spin" />{t('loading')}</div>}
      {state.error && <div className={styles.message}><p role="alert">{state.error}</p><button type="button" className={styles.retry} data-details-retry onClick={() => { setState({ loading: true, detail: null, error: null }); setAttempt((n) => n + 1); }}><RefreshCw size={15} />{t('retry')}</button></div>}
      {d && <>
        <section className={styles.section}>
          <h3>{s.label || d.packageName}</h3>
          <dl className={styles.grid}>
            {field(t('customer'), d.buyer?.name)}{field(t('email'), d.buyer?.email)}
            {field(t('package'), d.packageName)}{field(t('status'), sl(s.status))}
            {field(t('orderedAt'), date(d.createdAt))}{field(t('deliveredAt'), date(d.deliveredAt))}
          </dl>
        </section>
        <section className={styles.section}>
          <h3>{t('specs')}</h3>
          <dl className={styles.grid}>
            {field(t('cpu'), s.cpu)}{field(t('baseRam'), s.ramGb == null ? null : `${s.ramGb} GB`)}
            {field(t('baseStorage'), s.disks)}{field(t('bandwidth'), s.bandwidth)}
            {field(t('location'), s.location)}{field(t('os'), s.os)}
            {!!d.extras?.ramGb && field(t('extraRam'), `${d.extras.ramGb} GB`)}
            {!!d.extras?.diskGb && field(t('extraStorage'), `${d.extras.diskGb} GB`)}
          </dl>
        </section>
        <section className={styles.section}>
          <h3>{t('network')}</h3>
          <dl className={styles.grid}>
            {field(t('mainIp'), s.ip, true)}{field(t('hostname'), s.hostname, true)}
            {field(t('gateway'), s.gateway, true)}{field(t('netmask'), s.netmask, true)}
            {field(t('extraIps'), `${d.extras?.ipv4Count || 0} IP`)}
          </dl>
        </section>
        <section className={styles.section}>
          <h3>{t('billing')}</h3>
          <dl className={styles.grid}>
            {field(t('billingMode'), t(d.billingMode === 'HOURLY' ? 'hourly' : 'subscription'))}
            {d.billingMode === 'HOURLY' ? field(t('hourlyRate'), t('perHour', { amount: money(d.billing.hourlyRateIdr) })) : <>
              {field(t('subscriptionAmount'), money(d.billing.amount))}
              {field(t('billingCycle'), ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'YEARLY', 'BIENNIAL'].includes(d.billing.billingCycle) ? t(`cycle${d.billing.billingCycle}`) : '—')}
              {field(t('subscriptionStatus'), d.billing.status ? sl(d.billing.status) : '—')}
            </>}
            {field(t('paidThrough'), date(d.expiresAt))}
          </dl>
          {d.billingMode !== 'HOURLY' && <p className={styles.hint}>{t('billingHint')}</p>}
        </section>
        <section className={styles.section}>
          <h3>{t('activeAddons', { count: active.length })}</h3>
          {active.length ? active.map(addon) : <p className={styles.hint} data-addons-empty>{t('noAddons')}</p>}
        </section>
        {!!history.length && <section className={styles.section}>
          <h3>{t('addonHistory')}</h3><p className={styles.hint}>{t('historyHint')}</p>{history.map(addon)}
        </section>}
      </>}
    </div>
  </dialog>;
}
