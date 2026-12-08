'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import styles from './sellerVmCreate.module.css';
import v from '../buyer/vps/vpsList.module.css';

const ACTIVE = new Set(['QUEUED','RUNNING','CREATING','CLONING','CONFIGURING','STARTING','VERIFYING']);
// Keep active and failed requests visible in the inventory; creation has its own page.
export default function SellerVmCreate({ nodeId, onInventoryChange }) {
  const t = useTranslations('sellerVmCreate');
  const tt = useTranslations('sellerVmTerminate');
  const router = useRouter();
  const [jobs,setJobs] = useState([]);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState('');
  const mounted = useRef(false);
  const revision = useRef('');
  const reload = useCallback(async () => {
    const data = await api.get(`/api/seller/nodes/${nodeId}/seller-vms`);
    if (!mounted.current) return;
    const next = JSON.stringify((data.jobs || []).map(j=>[j.id,j.status,j.stage,j.assignedVpsId]));
    if (revision.current && revision.current !== next) onInventoryChange?.();
    revision.current = next;setJobs(data.jobs || []);setError('');
  },[nodeId,onInventoryChange]);
  useEffect(()=>{
    mounted.current=true;
    let stopped=false;
    let timer;
    async function tick() {
      try {await reload();} catch(err) {if(!stopped)setError(err.message);}
      // Keep recovery visible even when a create response was lost or queue recovery is delayed.
      if(!stopped) timer=setTimeout(tick,10000);
    }
    const initial = setTimeout(() => {
      tick();
      if(new URLSearchParams(window.location.search).get('create')==='1') router.replace(`/seller/nodes/${nodeId}/vms/create`);
    }, 0);
    return ()=>{stopped=true;mounted.current=false;clearTimeout(initial);clearTimeout(timer);};
  },[reload,nodeId,router]);
  async function retry(job) {
    if(busy)return;
    setBusy(job.id);setError('');
    try {await api.post(`/api/seller/nodes/${nodeId}/seller-vms/${job.id}/retry`);await reload();}
    catch(err){if(mounted.current)setError(err.message);}
    finally{if(mounted.current)setBusy('');}
  }
  const label = status => t.has(`states.${status}`) ? t(`states.${status}`) : t('unknownStatus');
  const attention = job => ['FAILED','ERROR','MISSING','NEEDS_REVIEW'].includes(job.status) && !job.assignedVpsId;
  const active = job => ACTIVE.has(job.status) && !job.assignedVpsId;
  const strip = { margin: '0 0 10px' };
  return <>
    {error && <p role="alert" className={`${v.strip} ${v.red}`} style={strip}>{error}</p>}
    <div aria-live="polite">{jobs.filter(job => active(job) || attention(job)).map(job => attention(job)
      ? <div key={job.id} role="alert" className={`${v.strip} ${v.red}`} style={strip}>
        <span><AlertTriangle size={14} aria-hidden="true" /><span><strong>{job.hostname}</strong> · {job.stage?.startsWith('TERMINATE_') ? tt('needsAttention') : t('needsAttention')}{job.stage ? ` · ${t('lastStage', {stage: label(job.stage)})}` : ''}. {job.error || t('inspectVm')}</span></span>
        {job.canRetry && <span className={v.stripBtns}><button type="button" className={v.btn} disabled={!!busy} onClick={()=>retry(job)}>{busy === job.id ? <Loader2 size={13} aria-hidden="true" className={styles.spinning} /> : <RefreshCw size={13} aria-hidden="true" />}{t('retry')}</button></span>}
      </div>
      : <div key={job.id} role="status" className={`${v.strip} ${v.amber}`} style={strip}>
        <span><Loader2 size={14} aria-hidden="true" className={styles.spinning} /><span><strong>{job.hostname}</strong> · {label(job.status)}{job.stage && job.stage !== job.status ? ` · ${label(job.stage)}` : ''}</span></span>
      </div>)}</div>
  </>;
}
