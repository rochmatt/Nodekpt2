'use client';
import {useCallback,useEffect,useImperativeHandle,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {api} from '../lib/api';
import {useToast} from './Toast';
import s from './hetznerAccounting.module.css';
const empty={email:'',password:'',customerId:'',host:'imap.gmail.com',folder:'INBOX',authServId:'mx.google.com',enabled:false,scanSince:'',authMode:'PASSWORD',microsoftClientId:''};
export default function HetznerInvoiceMailSettings({accountId,saveRef,disabled=false}) {
 const t=useTranslations('hetznerInvoiceMail'),locale=useLocale(),{addToast}=useToast();
 const [data,setData]=useState(null),[form,setForm]=useState(empty),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [microsoftFlow,setMicrosoftFlow]=useState(null),[microsoftError,setMicrosoftError]=useState('');
 const pending=useRef(false),mounted=useRef(true);
 const endpoint=`/api/admin/hetzner/accounts/${encodeURIComponent(accountId)}/invoice-mail`;
 const load=useCallback(async(reset=false)=>{
  try{
   const result=await api.get(endpoint);if(!mounted.current)return;
   setData(result);setError('');
   if(reset){setForm({...empty,...Object.fromEntries(['host','folder','authServId','enabled','authMode','microsoftClientId'].filter(k=>result.config[k]!==undefined).map(k=>[k,result.config[k]])),scanSince:result.config.scanSince?.slice(0,10)||''});setDirty(false);}
  }catch(e){if(mounted.current)setError(e.message||t('failed'));}
 },[endpoint,t]);
 useEffect(()=>{mounted.current=true;const timer=setTimeout(()=>{setMicrosoftFlow(null);setMicrosoftError('');load(true);},0);return()=>{mounted.current=false;clearTimeout(timer);};},[load]);
 useEffect(()=>{const timer=setInterval(()=>load(false),data?.config.running||data?.config.requested?10000:60000);return()=>clearInterval(timer);},[load,data?.config.running,data?.config.requested]);
 const save=useCallback(async()=>{
  if(!dirty)return;
  if(pending.current)throw Error(t('busy'));
  pending.current=true;setBusy(true);
  try{
   const body=Object.fromEntries(Object.entries(form).filter(([k,v])=>!['email','password','customerId','scanSince'].includes(k)||v!==''));
   await api.put(endpoint,body);
   // Remove private values from component state immediately after saving. The
   // response and every subsequent GET contain presence flags only.
   setForm(f=>({...f,email:'',password:'',customerId:''}));setDirty(false);
   await load(true);addToast(t('saved'),'success');
  }finally{pending.current=false;if(mounted.current)setBusy(false);}
 },[dirty,form,endpoint,load,addToast,t]);
 useImperativeHandle(saveRef,()=>({saveIfChanged:save}),[save]);
 const change=(key,value)=>{
  setForm(f=>{
   const next={...f,[key]:value};
   const outlookEmail=key==='email'&&/^[^@]+@(?:outlook|hotmail|live|msn)\.[a-z.]{2,}$/i.test(value);
   if(key==='authMode'||outlookEmail){
    next.authMode=outlookEmail?'MICROSOFT':value;next.password='';next.enabled=false;
    next.host=next.authMode==='MICROSOFT'?'outlook.office365.com':'imap.gmail.com';next.authServId=next.authMode==='MICROSOFT'?'outlook.com':'mx.google.com';
   }
   return next;
  });setMicrosoftFlow(null);setMicrosoftError('');setDirty(true);
 };
 useEffect(()=>{
  if(!microsoftFlow)return;
  let active=true;
  const timer=setTimeout(async()=>{
   if(pending.current){if(active)setMicrosoftFlow(f=>f?{...f}:null);return;}
   pending.current=true;setBusy(true);
   try{
    const result=await api.post(endpoint+'/microsoft/poll',{});
    if(!active)return;
    if(result.connected){setMicrosoftFlow(null);await load(true);addToast(t('microsoftSuccess'),'success');}
    else setMicrosoftFlow(f=>f?{...f,retryAfter:result.retryAfter||5}:null);
   }catch(e){if(active){setMicrosoftFlow(null);setMicrosoftError(e.message||t('failed'));await load(false);}}
   finally{pending.current=false;if(mounted.current)setBusy(false);}
  },Math.max(5,microsoftFlow.retryAfter||5)*1000);
  return()=>{active=false;clearTimeout(timer);};
 },[microsoftFlow,endpoint,load,addToast,t]);
 async function connectMicrosoft(){
  if(pending.current)return;pending.current=true;setBusy(true);setMicrosoftError('');
  try{const result=await api.post(endpoint+'/microsoft/start',{});if(mounted.current)setMicrosoftFlow(result);}
  catch(e){if(mounted.current)setMicrosoftError(e.message||t('failed'));}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 async function action(path,success){
  if(pending.current)return;pending.current=true;setBusy(true);
  try{await api.post(endpoint+path,{});addToast(t(success),'success');await load(true);}
  catch(e){
   const message=e.message?.startsWith('Request failed')?t('requestFailed'):e.message||t('failed');
   addToast(message,'error');await load(false);
  }
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 const date=value=>value?new Date(value).toLocaleString(locale==='en'?'en-GB':'id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'})+' WIB':'—';
 const isMicrosoft=form.authMode==='MICROSOFT';
 const locked=disabled||busy,ready=data?.config.emailSaved&&data?.config.customerIdSaved&&(isMicrosoft?data?.config.microsoftConnected:data?.config.passwordSaved);
 return <section className={`${s.panel} ${s.content}`} aria-label={t('title')} data-invoice-mail-settings>
  <div><h3>{t('title')}</h3><p className={s.hint}>{t('intro')}</p></div>
  {error&&<p role="alert" className={s.notice}>{error}</p>}
  {!data&&!error&&<p role="status">{t('loading')}</p>}
  {data&&<>
   <div className={s.formGrid}>
    <label className={`${s.field} ${s.full}`}>{t('provider')}<select className="form-input" value={form.authMode} disabled={locked} onChange={e=>change('authMode',e.target.value)}><option value="PASSWORD">{t('providerPassword')}</option><option value="MICROSOFT">{t('providerMicrosoft')}</option></select></label>
    <label className={s.field}>{t('email')}<input type="email" className="form-input" autoComplete="off" maxLength={254} value={form.email} placeholder={data.config.emailSaved?t('emailSaved'):t('emailPlaceholder')} disabled={locked} onChange={e=>change('email',e.target.value)}/>{data.config.emailSaved&&<small data-email-saved>{t('emailSaved')}</small>}</label>
    {isMicrosoft?<label className={s.field}>{t('microsoftClientId')}<input className="form-input" autoComplete="off" maxLength={36} value={form.microsoftClientId} placeholder="00000000-0000-0000-0000-000000000000" disabled={locked} onChange={e=>change('microsoftClientId',e.target.value)}/><small>{t('microsoftClientHelp')}</small></label>:<label className={s.field}>{t('password')}<input type="password" className="form-input" autoComplete="new-password" maxLength={512} value={form.password} placeholder={data.config.passwordSaved?t('secretSaved'):''} disabled={locked} onChange={e=>change('password',e.target.value)}/><small>{t('passwordHelp')}</small></label>}
    <label className={s.field}>{t('customerId')}<input className="form-input" autoComplete="off" maxLength={16} value={form.customerId} placeholder={data.config.customerIdSaved?t('secretSaved'):'K0000000000'} disabled={locked} onChange={e=>change('customerId',e.target.value)}/><small>{t('customerHelp')}</small></label>
    <label className={s.field}>{t('scanSince')}<input className="form-input" type="date" value={form.scanSince} max={new Date().toISOString().slice(0,10)} disabled={locked} onChange={e=>change('scanSince',e.target.value)}/><small>{t('scanHelp')}</small></label>
    <label className={`${s.check} ${s.full}`}><input type="checkbox" checked={form.enabled} disabled={locked||isMicrosoft&&!data.config.microsoftConnected} onChange={e=>change('enabled',e.target.checked)}/>{t('enabled')}</label>
   </div>
   <details><summary>{t('advanced')}</summary><div className={s.formGrid} style={{marginTop:12}}>
    {(isMicrosoft?[['folder','INBOX']]:[['host','imap.gmail.com'],['folder','INBOX'],['authServId','mx.google.com']]).map(([key,placeholder])=><label className={s.field} key={key}>{t(key)}<input className="form-input" maxLength={253} value={form[key]} placeholder={placeholder} disabled={locked} onChange={e=>change(key,e.target.value)}/></label>)}
    <p className={`${s.hint} ${s.full}`}>{t(isMicrosoft?'microsoftConnectionHelp':'authHelp')}</p>
   </div></details>
   <div className={s.actions}>
    <button type="button" className="btn btn-primary btn-sm" disabled={locked||!dirty} onClick={()=>save().catch(e=>addToast(e.message||t('failed'),'error'))}>{busy?t('busy'):t('save')}</button>
    <button type="button" className="btn btn-secondary btn-sm" disabled={locked||dirty||!ready} onClick={()=>action('/test','testSuccess')}>{t('test')}</button>
    <button type="button" className="btn btn-secondary btn-sm" disabled={locked||dirty||!ready||data.config.running||data.config.requested} onClick={()=>action('/sync','queued')}>{t('sync')}</button>
   </div>
   {isMicrosoft&&<div data-microsoft-settings>
    <p className={s.hint}>{t('microsoftHelp')}</p>
    <details><summary>{t('microsoftSetup')}</summary><ol className={s.hint}>
     <li><a href="https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" target="_blank" rel="noopener noreferrer">{t('microsoftRegister')}</a> {t('microsoftStep1')}</li>
     <li>{t('microsoftStep2')}</li><li>{t('microsoftStep3')}</li><li>{t('microsoftStep4')}</li><li>{t('microsoftStep5')}</li>
    </ol></details>
    <p role="status">{t(data.config.microsoftConnected?'microsoftConnected':'microsoftNotConnected')}</p>
    <div className={s.actions}>
     <button type="button" className="btn btn-primary btn-sm" disabled={locked||dirty||!!microsoftFlow||!data.config.emailSaved||!data.config.customerIdSaved||!form.microsoftClientId} onClick={connectMicrosoft}>{t(data.config.microsoftConnected?'microsoftReconnect':'microsoftConnect')}</button>
     {microsoftFlow&&<button type="button" className="btn btn-secondary btn-sm" disabled={locked} onClick={()=>{if(pending.current)return;setMicrosoftFlow(null);action('/microsoft/cancel','microsoftCancelled');}}>{t('microsoftCancel')}</button>}
     {data.config.microsoftConnected&&!microsoftFlow&&<button type="button" className="btn btn-secondary btn-sm" disabled={locked||dirty} onClick={()=>action('/microsoft/disconnect','microsoftDisconnected')}>{t('microsoftDisconnect')}</button>}
    </div>
    {microsoftFlow&&<div className={s.preview} role="status" data-microsoft-code><p>{t('microsoftCodeHelp')}</p><p><strong><code>{microsoftFlow.userCode}</code></strong></p><a href={microsoftFlow.verificationUri} target="_blank" rel="noopener noreferrer">{t('microsoftOpenLogin')}</a><p>{t('microsoftCodeExpires')}: {date(microsoftFlow.expiresAt)}</p></div>}
    {microsoftError&&<p role="alert" className={s.notice}>{microsoftError}</p>}
   </div>}
   <p className={s.hint}>{t('preserveHelp')}</p>
   {!isMicrosoft&&form.host.toLowerCase()==='imap.gmail.com'&&<p className={s.hint}>{t('gmailHelp')} <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">{t('gmailAppPasswords')}</a></p>}
   <div role="status" className={s.preview}>{t(data.config.running?'running':data.config.requested?'queued':data.config.enabled?'automaticOn':'automaticOff')}<br/>{t('lastSync')}: {date(data.config.lastSyncAt)}<br/>{t('lastTest')}: {date(data.config.testedAt)}</div>
   {data.config.lastError&&<p role="alert" className={s.notice}>{data.config.lastError}</p>}
   <p className={s.hint}>{t('verificationHelp')}</p>
   {data.history.length>0&&<div className={s.scroll}><table className={s.table}><caption>{t('history')}</caption><thead><tr><th>{t('invoice')}</th><th>{t('status')}</th><th>{t('updated')}</th><th>{t('detail')}</th></tr></thead><tbody>{data.history.map(row=><tr key={row.id}><td>{row.invoiceNumber||'—'}</td><td>{t(`status_${row.status}`)}</td><td>{date(row.updatedAt)}</td><td>{row.error&&<p>{row.error}</p>}{['FAILED','REVIEW'].includes(row.status)&&<button type="button" className="btn btn-secondary btn-sm" disabled={locked||dirty} onClick={()=>action(`/messages/${row.id}/retry`,'queued')}>{t('retry')}</button>}</td></tr>)}</tbody></table></div>}
  </>}
 </section>;
}
