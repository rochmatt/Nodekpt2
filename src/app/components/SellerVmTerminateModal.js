'use client';
import {useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {api} from '../lib/api';
import SellerVmDialog from './SellerVmDialog';
import s from './sellerVmCreate.module.css';

export default function SellerVmTerminateModal({nodeId,vmId,hostname,onClose,onDone}) {
  const t=useTranslations('sellerVmTerminate');
  const [name,setName]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const guard=useRef(false);
  async function submit(e) {
    e.preventDefault();
    if(guard.current || !confirm || name!==hostname)return;
    guard.current=true;setBusy(true);setError('');
    try {const result=await api.post(`/api/seller/nodes/${nodeId}/vms/${vmId}/terminate`,{confirm:true,confirmHostname:name});onDone({id:result.jobId,status:result.status,stage:result.stage,hostname,vmId});}
    catch(e){setError(e.message);}
    finally{guard.current=false;setBusy(false);}
  }
  return <SellerVmDialog title={t('title')} closeLabel={t('cancel')} busy={busy} onClose={onClose}>
    <form onSubmit={submit} className={s.fields}>
      <p>{t('warning',{hostname,vmId})}</p>
      <p>{t('cleanup')}</p>
      <label className={s.field}>{t('hostname',{hostname})}<input autoComplete="off" value={name} onChange={e=>setName(e.target.value)} disabled={busy} required /></label>
      <label style={{display:'flex',gap:8,alignItems:'flex-start'}}><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} disabled={busy} style={{width:'auto'}} />{t('acknowledge')}</label>
      {error && <p role="alert" className={s.error}>{error}</p>}
      <div className={s.actions}><button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>{t('cancel')}</button><button type="submit" className="btn btn-danger" disabled={busy || !confirm || name!==hostname}>{busy?t('processing'):t('submit')}</button></div>
    </form>
  </SellerVmDialog>;
}
