'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { api } from '../lib/api';

const NOT_OFFERED = ['UNSUPPORTED', 'NOT_ENABLED', 'OWNERSHIP', 'PRIMARY_BLOCK'];
// NAT → public switch: reasons worth telling the buyer; the rest hide the card.
const SWITCH_REASONS = ['HOURLY', 'NOT_RUNNING', 'SUBSCRIPTION', 'NO_PUBLIC_IP'];
// Work the system is doing right now (paid, being configured): show a spinner so it reads as "in progress".
const BUSY = ['PAID', 'APPLYING'];
function Status({ busy, children }) {
  return (
    <span role={busy ? 'status' : undefined} style={busy ? { display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--accent-strong, var(--tw-teal-700))' } : undefined}>
      {busy && <Loader2 size={14} aria-hidden="true" style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }} />}
      {children}
    </span>
  );
}
const card = { background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 16, marginBottom: 18, minWidth: 0 };
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

export default function VpsIpv4Panel({ vpsId }) {
  const t = useTranslations('vpsIpv4');
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const load = useCallback(() => api.get(`/api/buyer/vps/${vpsId}/ipv4-addons`)
    .then((response) => { setData(response); setError(''); })
    .catch((e) => setError(e.message || t('loadError')))
    .finally(() => setRefreshing(false)), [vpsId, t]);
  useEffect(() => { load(); }, [load]);
  const sw = data?.publicSwitch;
  const pending = data?.allocations?.some((row) => ['PAID', 'ERROR', 'RESERVED'].includes(row.status))
    || ['RESERVED', 'PAID', 'APPLYING'].includes(sw?.row?.status);
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load, pending]);

  function refresh() {
    setRefreshing(true);
    load();
  }

  async function buy() {
    setBusy(true);
    setError('');
    try {
      const result = await api.post(`/api/buyer/vps/${vpsId}/ipv4-addons`, {});
      router.push(`/buyer/invoices/${encodeURIComponent(result.invoiceNumber)}`);
    } catch (e) { setError(e.message || t('failed')); setBusy(false); }
  }

  async function switchToPublic() {
    setBusy(true);
    setError('');
    try {
      const result = await api.post(`/api/buyer/vps/${vpsId}/public-ip`, {});
      router.push(`/buyer/invoices/${encodeURIComponent(result.invoiceNumber)}`);
    } catch (e) { setError(e.message || t('switchFailed')); setBusy(false); }
  }

  async function retrySwitch() {
    setBusy(true);
    setError('');
    try { await api.post(`/api/buyer/vps/${vpsId}/public-ip/retry`, {}); await load(); }
    catch (e) { setError(e.message || t('switchFailed')); }
    finally { setBusy(false); }
  }

  // Nothing to sell on this VPS and nothing bought: keep the page uncluttered.
  const showExtra = !(data && !data.available && !data.allocations?.length && NOT_OFFERED.includes(data.reasonCode));
  const showSwitch = !!sw && (sw.available || !!sw.row || SWITCH_REASONS.includes(sw.reasonCode));
  if (data && !showExtra && !showSwitch) return null;

  return (<>
    {data && showSwitch && <section aria-labelledby="ipv4-switch-heading" style={card}>
      <h2 id="ipv4-switch-heading" style={{ fontSize: 17, margin: '0 0 8px' }}>{t('switchTitle')}</h2>
      <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 12px' }}>{t('switchDesc')}</p>
      {!showExtra && error && <p role="alert" style={{ color: 'var(--tw-red-700)', overflowWrap: 'anywhere' }}>{error}</p>}
      {sw.row ? <div style={{ fontSize: 13, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}><code>{sw.row.address}</code> · <Status busy={BUSY.includes(sw.row.status)}>{t(`switch${sw.row.status}`, { ip: sw.row.address })}</Status></div>
        {sw.row.status === 'RESERVED' && sw.row.invoiceStatus === 'UNPAID' && sw.row.invoiceNumber && <Link href={`/buyer/invoices/${encodeURIComponent(sw.row.invoiceNumber)}`}>{t('pay')}</Link>}
        {sw.row.status === 'ERROR' && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={retrySwitch}>{t(busy ? 'switchRetrying' : 'switchRetry')}</button>}
      </div> : sw.available ? <>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div style={{ flex: '1 1 240px', minWidth: 0, fontSize: 13 }}>
            <div>{t('today')}: <strong>{rupiah(sw.amount)}</strong></div>
            <div style={{ marginTop: 4 }}>{t('recurring', { cycle: t(sw.billingCycle) })}: <strong>+{rupiah(sw.recurringDelta)}</strong></div>
            {sw.setupFee > 0 && <div style={{ color: 'var(--text-tertiary)', marginTop: 4 }}>{t('switchSetup', { price: rupiah(sw.setupFee) })}</div>}
          </div>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={switchToPublic} style={{ whiteSpace: 'normal' }}>{t(busy ? 'busy' : 'switchBuy')}</button>
        </div>
        <ul style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6, margin: '12px 0 0', paddingLeft: 18 }}>
          <li>{t('switchWarnRestart')}</li><li>{t('switchWarnPorts')}</li><li>{t('switchWarnSsh')}</li>
        </ul>
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('feeNote')}</p>
      </> : <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{t(`switchReason_${sw.reasonCode}`)}</p>}
    </section>}
    {showExtra && <section aria-labelledby="ipv4-heading" style={card}>
      <h2 id="ipv4-heading" style={{ fontSize: 17, margin: '0 0 8px' }}>{t('title')}</h2>
      <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 12px' }}>{t('description')}</p>
      {error && <p role="alert" style={{ color: 'var(--tw-red-700)', overflowWrap: 'anywhere' }}>{error}</p>}
      {!data ? <button type="button" className="btn btn-secondary btn-sm" disabled={refreshing} onClick={refresh}>{refreshing ? t('refresh') : t('retry')}</button> : <>
        {data.available ? <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
            <div style={{ flex: '1 1 240px', minWidth: 0, fontSize: 13 }}>
              <div>{t('today')}: <strong>{rupiah(data.amount)}</strong></div>
              <div style={{ marginTop: 4 }}>{t('recurring', { cycle: t(data.billingCycle) })}: <strong>+{rupiah(data.recurringDelta)}</strong></div>
              <div style={{ color: 'var(--text-tertiary)', marginTop: 4 }}>{t('monthly', { price: rupiah(data.monthlyPrice) })}</div>
            </div>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={buy} style={{ whiteSpace: 'normal' }}>{t(busy ? 'busy' : 'buy')}</button>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('feeNote')}</p>
        </> : <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{data.reasonCode ? t(`reason_${data.reasonCode}`) : data.reason}</p>}
        {data.allocations?.length > 0 && <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>
          {data.allocations.map((row) => <li key={row.id} style={{ borderTop: '1px solid var(--border-color)', padding: '10px 0', display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
            <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}><code>{row.address}</code> · <Status busy={BUSY.includes(row.status)}>{t(row.status)}</Status></div>
            {row.status === 'RESERVED' && row.invoiceStatus === 'UNPAID' && row.invoiceNumber && <Link href={`/buyer/invoices/${encodeURIComponent(row.invoiceNumber)}`}>{t('pay')}</Link>}
          </li>)}
        </ul>}
        {pending && <button type="button" className="btn btn-secondary btn-sm" disabled={refreshing} onClick={refresh} style={{ marginTop: 8 }}>{t('refresh')}</button>}
      </>}
    </section>}
  </>);
}
