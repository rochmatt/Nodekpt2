'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Cpu, HardDrive, KeyRound, Loader2, MemoryStick, Network, Plus, RefreshCw, Server } from 'lucide-react';
import { api, apiFetch } from '../lib/api';
import SellerVmDialog from './SellerVmDialog';
import SellerVmForm from './SellerVmForm';
import styles from './sellerVmCreate.module.css';

const ACTIVE = new Set(['QUEUED','RUNNING','CREATING','CLONING','CONFIGURING','STARTING','VERIFYING']);
export default function SellerVmCreate({ nodeId, onInventoryChange }) {
  const t = useTranslations('sellerVmCreate');
  const [options,setOptions] = useState(null);
  const [jobs,setJobs] = useState([]);
  const [error,setError] = useState('');
  const [optionsError,setOptionsError] = useState('');
  const [open,setOpen] = useState(false);
  const [busy,setBusy] = useState('');
  const [credential,setCredential] = useState(null);
  const mounted = useRef(false);
  const revision = useRef('');
  const secretRequest = useRef({sequence:0});
  const reload = useCallback(async () => {
    const data = await api.get(`/api/seller/nodes/${nodeId}/seller-vms`);
    if (!mounted.current) return;
    const next = JSON.stringify((data.jobs || []).map(j=>[j.id,j.status,j.stage,j.assignedVpsId]));
    if (revision.current && revision.current !== next) onInventoryChange?.();
    revision.current = next;setJobs(data.jobs || []);setError('');
  },[nodeId,onInventoryChange]);
  const reloadOptions = useCallback(async () => {
    try {
      const data = await api.get(`/api/seller/nodes/${nodeId}/seller-vms/options`);
      if (mounted.current) {setOptions(data);setOptionsError('');}
    } catch (err) { if(mounted.current) setOptionsError(err.message); }
  },[nodeId]);
  useEffect(()=>{
    mounted.current=true;
    const secrets = secretRequest.current;
    let stopped=false;
    let timer;
    async function tick() {
      try {await reload();} catch(err) {if(!stopped)setError(err.message);}
      // Keep recovery visible even when a create response was lost or queue recovery is delayed.
      if(!stopped) timer=setTimeout(tick,10000);
    }
    const initial = setTimeout(() => {
      tick();reloadOptions();
      if(new URLSearchParams(window.location.search).get('create')==='1') setOpen(true);
    }, 0);
    return ()=>{stopped=true;mounted.current=false;secrets.sequence++;clearTimeout(initial);clearTimeout(timer);};
  },[reload,reloadOptions]);
  async function refresh() {
    setBusy('refresh');
    try {await Promise.all([reload(),reloadOptions()]);} catch(err){if(mounted.current)setError(err.message);}
    finally{if(mounted.current)setBusy('');}
  }
  async function retry(job) {
    if(busy)return;
    setBusy(job.id);setError('');
    try {await api.post(`/api/seller/nodes/${nodeId}/seller-vms/${job.id}/retry`);await reload();}
    catch(err){if(mounted.current)setError(err.message);}
    finally{if(mounted.current)setBusy('');}
  }
  async function reveal(job) {
    if(busy)return;
    const request=++secretRequest.current.sequence;
    setCredential({hostname:job.hostname,accessEndpoint:job.accessEndpoint,loading:true});setBusy(job.id);
    try {
      const data=await apiFetch(`/api/seller/nodes/${nodeId}/seller-vms/${job.id}/credentials`,{method:'GET',cache:'no-store'});
      if(mounted.current && secretRequest.current.sequence===request)setCredential({hostname:job.hostname,accessEndpoint:job.accessEndpoint,...data});
    }catch(err){if(mounted.current && secretRequest.current.sequence===request)setCredential({hostname:job.hostname,error:err.message});}
    finally{if(mounted.current)setBusy('');}
  }
  function closeSecret(){secretRequest.current.sequence++;setCredential(null);}
  function closeForm(){setOpen(false);const url=new URL(window.location.href);url.searchParams.delete('create');window.history.replaceState(null,'',url);}
  async function created(job){closeForm();if(job)setJobs(rows=>[job,...rows.filter(j=>j.id!==job.id)]);try{await reload();}catch(err){if(mounted.current)setError(err.message);}}
  const label = status => t.has(`states.${status}`) ? t(`states.${status}`) : t('unknownStatus');
  const ready = job => ['READY','COMPLETED'].includes(job.status) && !job.assignedVpsId;
  const attention = job => ['FAILED','ERROR','MISSING','NEEDS_REVIEW'].includes(job.status) && !job.assignedVpsId;
  const active = job => ACTIVE.has(job.status) && !job.assignedVpsId;
  const hasNat = jobs.some(job => job.networkKind === 'NAT' && !job.assignedVpsId);
  return <section className={styles.panel} aria-label={t('section')}>
    <div className={styles.header}>
      <div><p className={styles.eyebrow}>{t('provisioning')}</p><h2>{t('section')}</h2><p className={styles.intro}>{t('intro')}</p></div>
      <div className={styles.links}>
        <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={refresh} aria-label={t('refresh')}><RefreshCw size={16} aria-hidden="true" className={busy === 'refresh' ? styles.spinning : ''} /></button>
        <button type="button" className="btn btn-primary btn-sm" disabled={!options?.supported} onClick={()=>setOpen(true)}><Plus size={16} aria-hidden="true" />{t('title')}</button>
      </div>
    </div>
    {jobs.length > 0 && <div className={styles.overview}>
      <span><strong>{jobs.length}</strong> {t('countTotal')}</span>
      <span><CheckCircle2 size={15} aria-hidden="true" /><strong>{jobs.filter(ready).length}</strong> {t('countReady')}</span>
      <span><Loader2 size={15} aria-hidden="true" /><strong>{jobs.filter(active).length}</strong> {t('countActive')}</span>
      <span><AlertTriangle size={15} aria-hidden="true" /><strong>{jobs.filter(attention).length}</strong> {t('countAttention')}</span>
    </div>}
    {optionsError && <p role="alert" className={styles.error}>{optionsError}</p>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {options && !options.supported && <p role="status" className={styles.notice}>{options.reason || t('unsupported')}</p>}
    {!options && !optionsError && <p role="status" className={styles.muted}>{t('loading')}</p>}
    {!jobs.length && options && <div className={styles.empty}><Server size={28} aria-hidden="true" /><p>{t('empty')}</p></div>}
    <ul className={styles.jobs} aria-live="polite">{jobs.map(job=>{
      const tone = job.assignedVpsId ? 'neutral' : attention(job) ? 'danger' : ready(job) ? 'success' : active(job) ? 'progress' : 'neutral';
      const StatusIcon = attention(job) ? AlertTriangle : ready(job) || job.assignedVpsId ? CheckCircle2 : active(job) ? Loader2 : Server;
      return <li className={styles.job} data-tone={tone} key={job.id}>
        <div className={styles.jobTop}>
          <div className={styles.identity}><span className={styles.vmIcon}><Server size={21} aria-hidden="true" /></span><div><h3>{job.hostname}</h3><p>{job.osName || '—'}<span className={styles.vmId}>VMID {job.vmId || '—'}</span></p></div></div>
          <span className={styles.badge}><StatusIcon size={14} aria-hidden="true" className={active(job) ? styles.spinning : ''} />{job.assignedVpsId ? t('assigned') : label(job.status)}{active(job) && job.stage && job.stage !== job.status ? ` · ${label(job.stage)}` : ''}</span>
        </div>
        <p className={styles.specLabel}>{t('requestedSpecs')}</p>
        <div className={styles.resources} role="group" aria-label={t('requestedSpecs')}>
          <span><Cpu size={15} aria-hidden="true" /><strong>{job.vcpu}</strong> vCPU</span>
          <span><MemoryStick size={15} aria-hidden="true" /><strong>{Number.isFinite(Number(job.ramMb)) ? Number(job.ramMb) / 1024 : '—'}</strong> GB RAM</span>
          <span><HardDrive size={15} aria-hidden="true" /><strong>{job.diskGb}</strong> GB</span>
        </div>
        <div className={styles.connection}>
          {job.accessEndpoint && <p className={styles.endpoint}><Network size={16} aria-hidden="true" /><span>{t('publicAccess', {protocol: job.accessEndpoint.protocol})}</span><strong className={styles.ip}>{job.accessEndpoint.host}:{job.accessEndpoint.port}</strong></p>}
          <p className={job.accessEndpoint ? styles.internalIp : styles.endpoint}><span>{job.networkKind === 'NAT' ? t('internalIp') : job.networkKind === 'PUBLIC' ? t('public') : t('ipAddress')}</span><span className={styles.ip}>{job.ipAddress || '—'}</span></p>
          {ready(job) && job.networkKind === 'NAT' && !job.accessEndpoint && <p className={styles.internalIp}>{t('accessUnknown')}</p>}
        </div>
        {(attention(job) || job.error) && <div className={styles.failure}>
          <AlertTriangle size={18} aria-hidden="true" /><div><strong>{t('needsAttention')}</strong>{job.stage && <span className={styles.stage}>{t('lastStage', {stage: label(job.stage)})}</span>}<p>{job.error || t('inspectVm')}</p></div>
        </div>}
        {ready(job) && <p className={styles.readyNote}><CheckCircle2 size={16} aria-hidden="true" />{t('readyNote')}</p>}
        {(job.canRetry || ready(job)) && <div className={styles.jobActions}>
          {job.canRetry && <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={()=>retry(job)}>{busy === job.id ? <Loader2 size={15} aria-hidden="true" className={styles.spinning} /> : <RefreshCw size={15} aria-hidden="true" />}{t('retry')}</button>}
          {ready(job) && <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={()=>reveal(job)}><KeyRound size={15} aria-hidden="true" />{t('credentials')}</button>}
        </div>}
      </li>;
    })}</ul>
    {hasNat && <details className={styles.networkHelp}><summary><Network size={16} aria-hidden="true" />{t('networkHelp')}</summary><p>{t('natNotice')}</p></details>}
    {open && options?.supported && <SellerVmForm nodeId={nodeId} options={options} onClose={closeForm} onCreated={created} />}
    {open && options && !options.supported && <div className={styles.links}><Link href={`/seller/nodes/${nodeId}/os-images`}>{t('manageOs')}</Link><Link href={`/seller/nodes/${nodeId}/ipam`}>{t('manageIps')}</Link></div>}
    {credential && <SellerVmDialog title={t('credentials')} closeLabel={t('close')} onClose={closeSecret}>
      <p>{credential.hostname}</p>{credential.loading ? <p role="status">{t('loading')}</p> : credential.error ? <p role="alert" className={styles.error}>{credential.error}</p> : <><p className={styles.muted}>{t('credentialPrivacy')}</p>{credential.accessEndpoint && <p>{t('publicAccess', {protocol: credential.accessEndpoint.protocol})}<code className={styles.secret}>{credential.accessEndpoint.host}:{credential.accessEndpoint.port}</code></p>}<p>{t('username')}<code className={styles.secret}>{credential.username}</code></p><p>{t('password')}<code className={styles.secret}>{credential.password}</code></p></>}
      <div className={styles.actions}><button className="btn btn-secondary" onClick={closeSecret}>{t('close')}</button></div>
    </SellerVmDialog>}
  </section>;
}
