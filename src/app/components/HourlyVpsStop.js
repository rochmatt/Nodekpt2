'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import SellerVmDialog from './SellerVmDialog';
import s from './vpsDashboard.module.css';

export default function HourlyVpsStop({ vps, onChanged }) {
  const t = useTranslations('hourlyVpsStop');
  const [quote, setQuote] = useState(null), [error, setError] = useState(null), [busy, setBusy] = useState(false);
  const [reason, setReason] = useState(''), [ack, setAck] = useState(false), [result, setResult] = useState(null);
  const guard = useRef(false);
  const ended = result?.billingStopped || ['EXPIRED', 'CANCELLED', 'COMPLETED'].includes(vps.order?.status) || vps.status === 'DELETED';
  const pending = result ? result.cleanupPending : vps.status !== 'DELETED' || !!vps.vmDestroyPendingAt;
  async function review() {
    if (guard.current) return;
    guard.current = true; setBusy(true); setError(null); setAck(false);
    try { setQuote(await api.get(`/api/buyer/vps/${vps.id}/stop-quote`)); }
    catch (e) { setError(e.message || t('failed')); }
    finally { guard.current = false; setBusy(false); }
  }
  async function submit() {
    if (guard.current || !ack || reason.trim().length < 5 || !quote) return;
    guard.current = true; setBusy(true); setError(null);
    try {
      const response = await api.post(`/api/buyer/vps/${vps.id}/cancel`, {
        type: 'immediate', confirm: true, reason: reason.trim(), quotedChargeIdr: quote.chargeIdr,
      });
      setResult(response); setQuote(null);
      // Stay on this page so the buyer can read the outcome. Refresh failure
      // must not replace an accepted stop with a failed-operation message.
      try { await onChanged?.(); } catch { /* The accepted result remains visible. */ }
    } catch (e) {
      setError(e.message || t('failed'));
      setQuote(null); setAck(false); // review again, including after an uncertain response
    } finally { guard.current = false; setBusy(false); }
  }
  return <section id="end-hourly-rental" className={`${s.panel} ${s.dangerZone}`}>
    <h2><AlertTriangle size={16} aria-hidden="true" />{t(ended ? 'endedTitle' : 'title')}</h2>
    <p role={ended ? 'status' : undefined}>{t(ended ? (pending ? 'pending' : 'done') : 'explain')}</p>
    {ended ? <Link className={s.button} href="/buyer/vps">{t('back')}</Link> : <button type="button" className={`${s.button} ${s.destructive}`} disabled={busy} onClick={review}>{t(busy ? 'loading' : 'action')}</button>}
    {error && <p role="alert">{error}</p>}
    {quote && <SellerVmDialog title={t('confirmTitle')} closeLabel={t('keep')} busy={busy} onClose={() => setQuote(null)}>
      <p>{t(quote.retained ? 'retainedWarning' : 'deleteWarning', { host: vps.hostname || vps.order?.orderNumber || 'VPS' })}</p>
      <p>{t('charge', { amount: `Rp ${Number(quote.chargeIdr).toLocaleString('id-ID')}`, hours: quote.hours })}</p>
      <p className={s.muted}>{t('chargeRule')}</p>
      <div className={s.field}><label htmlFor="hourly-stop-reason">{t('reason')}</label><textarea id="hourly-stop-reason" rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} disabled={busy} /></div>
      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '16px 0' }}><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} disabled={busy} />{t('ack')}</label>
      <div className={s.actions}><button className={s.button} disabled={busy} onClick={() => setQuote(null)}>{t('keep')}</button><button className={`${s.button} ${s.destructive}`} disabled={busy || !ack || reason.trim().length < 5} onClick={submit}>{t(busy ? 'processing' : 'confirm')}</button></div>
    </SellerVmDialog>}
  </section>;
}
