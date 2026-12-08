'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import s from './sellerVmCreate.module.css';

const DONE = new Set(['READY', 'ASSIGNED', 'DELETED']);
const FAILED = new Set(['FAILED', 'ERROR', 'MISSING', 'NEEDS_REVIEW']);

export default function SellerVmOperation({ nodeId, initialJob, backHref, terminating = false }) {
  const t = useTranslations('sellerVmCreate');
  const [job, setJob] = useState(initialJob);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const retryLock = useRef(false);
  const alive = useRef(false);
  const epoch = useRef(0);
  const base = `/api/seller/nodes/${nodeId}/seller-vms`;
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    let stopped = false, timer;
    async function poll() {
      if (retryLock.current) { timer = setTimeout(poll, 5000); return; }
      const version = epoch.current;
      let finished = false;
      try {
        const data = await api.get(base);
        if (stopped || version !== epoch.current) return;
        const current = data.jobs?.find(row => row.id === initialJob.id);
        if (!current) throw new Error(t('operationMissing'));
        setJob(current); setError('');
        finished = DONE.has(current.status);
      } catch (err) {
        if (!stopped && version === epoch.current) setError(err.message || t('requestFailed'));
      } finally {
        if (!stopped && !finished) timer = setTimeout(poll, 5000);
      }
    }
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [base, initialJob.id, revision, t]);

  async function retry() {
    if (retryLock.current || !job.canRetry) return;
    retryLock.current = true; epoch.current++; setBusy(true); setError('');
    try {
      const data = await api.post(`${base}/${job.id}/retry`);
      if (alive.current) setJob(data.job);
    } catch (err) {
      if (alive.current) setError(err.message || t('requestFailed'));
    } finally {
      retryLock.current = false;
      if (alive.current) { setBusy(false); setRevision(n => n + 1); }
    }
  }
  const done = DONE.has(job.status);
  const failed = FAILED.has(job.status);
  const label = value => t.has(`states.${value}`) ? t(`states.${value}`) : t('unknownStatus');
  return <section className={s.panel} aria-label={t('operationTitle')}>
    <div role="status" aria-live="polite">
      <h2>{job.status === 'DELETED' ? t('operationDeleted') : done ? t('operationReady') : terminating ? t('operationDeleting') : t('operationTitle')}</h2>
      {job.hostname && <p><strong>{job.hostname}</strong></p>}
      <p className={s.badge}>{done ? <CheckCircle2 size={18} aria-hidden="true" /> : !failed && <Loader2 size={18} className={s.spinning} aria-hidden="true" />}{job.status ? label(job.status) : t('loading')}{job.stage && job.stage !== job.status ? ` · ${label(job.stage)}` : ''}</p>
      <p className={s.muted}>{done ? (job.status === 'DELETED' ? t('operationDeletedNote') : t('operationReadyNote')) : t('operationStay')}</p>
    </div>
    {failed && <p role="alert" className={s.error}>{job.error || t('needsAttention')}</p>}
    {error && <p role="alert" className={s.error}>{t('operationRefreshError')} {error}</p>}
    <div className={s.actions}>
      {failed && job.canRetry && <button className="btn btn-primary" type="button" disabled={busy} onClick={retry}>{busy ? t('submitting') : t('retry')}</button>}
      <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => setRevision(n => n + 1)}>{t('refresh')}</button>
      <Link className="btn btn-secondary" href={backHref}>{t('backToVms')}</Link>
      {done && job.status !== 'DELETED' && job.vmId && <Link className="btn btn-primary" href={`/seller/nodes/${nodeId}/vms/${job.vmId}`}>{t('operationOpenVm')}</Link>}
    </div>
  </section>;
}
