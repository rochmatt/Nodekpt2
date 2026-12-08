'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { Download, Printer, Plus, Ban, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import { CreateForm } from './ManualInvoicesPanel';
import s from './sellerInvoices.module.css';
const rp=n=>'Rp '+Number(n||0).toLocaleString('id-ID');
const group=inv=>inv.status==='PAID'?'paid':inv.status==='CANCELLED'?'cancelled':inv.dueAt&&new Date(inv.dueAt)<new Date()?'overdue':'unpaid';
const emptyFilters={search:'',kind:'',method:'',from:'',to:''};
export default function SellerInvoicesPanel() {
  const t=useTranslations('sellerInvoices');
  const loc=useLocale()==='en'?'en-GB':'id-ID';
  const date=d=>d?new Date(d).toLocaleDateString(loc,{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}):'—';
  const period=inv=>inv.periodStart?`${date(inv.periodStart)} – ${date(inv.periodEnd)}`:date(inv.createdAt);
  const {addToast}=useToast();
  const [rows,setRows]=useState([]),[stats,setStats]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(false);
  const [filter,setFilter]=useState('all'),[page,setPage]=useState(1),[pagination,setPagination]=useState({total:0,totalPages:1});
  const [draft,setDraft]=useState(emptyFilters),[filters,setFilters]=useState(emptyFilters),[exporting,setExporting]=useState(false),[showCreate,setShowCreate]=useState(false);
  const seq=useRef(0),createRef=useRef(null);
  const query=useCallback(()=>new URLSearchParams({filter,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v))}).toString(),[filter,filters]);
  const load=useCallback(async()=>{
    const n=++seq.current;setLoading(true);setError(false);
    try {
      const [d,sum]=await Promise.all([api.get(`/api/seller/invoices?${query()}&pageSize=25&page=${page}`),api.get('/api/seller/invoices/summary')]);
      if(n!==seq.current)return;
      const max=Math.max(1,d.pagination?.totalPages||1);
      if(page>max){setPage(max);return;}
      setRows(d.invoices||[]);setPagination(d.pagination);setStats(sum);
    }catch(e){if(n===seq.current){setError(true);addToast(e.message||t('loadFailed'),'error');}}
    finally{if(n===seq.current)setLoading(false);}
  },[query,page,addToast,t]);
  const invalidate=useCallback(()=>{seq.current++;},[]);
  useEffect(()=>{const timer=setTimeout(load,0);return()=>{clearTimeout(timer);invalidate();};},[load,invalidate]);
  function openCreate(){setShowCreate(true);setTimeout(()=>createRef.current?.scrollIntoView({behavior:'smooth',block:'start'}),60);}
  async function cancel(inv){if(!confirm(t('confirmCancel',{number:inv.invoiceNumber})))return;try{await api.post(`/api/seller/invoices/${inv.id}/cancel`,{});addToast(t('cancelled'),'success');load();}catch(e){addToast(e.message||t('cancelFailed'),'error');}}
  async function exportCsv(){setExporting(true);try{
    const d=await api.get(`/api/seller/invoices/export?${query()}`);
    const head=['thInvoice','thBuyer','thTitle','thPeriod','thDue','thTotal','netPaid','thStatus','issuedAt','thMethod'].map(k=>t(k));
    const cell=v=>{const str=String(v??'');return '"'+(/^[=+\-@\t\r]/.test(str)?"'"+str:str).replaceAll('"','""')+'"';};
    const data=(d.invoices||[]).map(i=>[i.invoiceNumber,i.buyer?.name||i.buyer?.email,i.title,period(i),date(i.dueAt),i.totalAmount,i.status==='PAID'?Number(i.subtotal)-Number(i.platformFee):'',t(`st${group(i)[0].toUpperCase()+group(i).slice(1)}`),date(i.createdAt),i.paymentMethod||'']);
    const url=URL.createObjectURL(new Blob(['\uFEFF'+[head,...data].map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));
    const a=document.createElement('a');a.href=url;a.download='nodekpt-invoices.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){addToast(e.message||t('loadFailed'),'error');}finally{setExporting(false);}}
  const pager=()=><div className={s.pager}><span aria-live="polite">{t('pageStatus',{page,total:Math.max(1,pagination.totalPages),count:pagination.total})}</span><div className={s.pagerActions}><button type="button" className="btn btn-secondary btn-sm" disabled={loading||page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={14}/>{t('previousPage')}</button><button type="button" className="btn btn-secondary btn-sm" disabled={loading||page>=pagination.totalPages} onClick={()=>setPage(p=>p+1)}>{t('nextPage')}<ChevronRight size={14}/></button></div></div>;
  const badge=inv=><span className={`${s.badge} ${s[group(inv)]}`}>{t(`st${group(inv)[0].toUpperCase()+group(inv).slice(1)}`)}</span>;
  const actions=inv=><div className={s.rowActions}><a className="btn btn-secondary btn-sm" target="_blank" rel="noreferrer" href={`/api/seller/invoices/${inv.id}/pdf`}><Download size={13}/>PDF</a>{inv.status==='UNPAID'&&inv.source!=='RENEWAL'&&<button type="button" className="btn btn-secondary btn-sm" onClick={()=>cancel(inv)} aria-label={t('cancelNumber',{number:inv.invoiceNumber})}><Ban size={13}/>{t('cancel')}</button>}</div>;
  const identity=inv=><><Link className={s.link} href={`/seller/invoices/${inv.invoiceNumber}`}>{inv.invoiceNumber}</Link><div className={s.title}>{inv.title}</div><div className={s.muted}>{t(inv.source==='RENEWAL'?'renewalBadge':inv.source==='UPGRADE'?'upgradeBadge':'manualBadge')}{inv.service&&` · ${[inv.service.orderNumber,inv.service.ip,inv.service.hostname].filter(Boolean).join(' · ')}`}</div></>;
  return <>
    <header className={s.header}><div><h1>{t('title')}</h1><p className={s.subtitle}>{t('subtitleNew')}</p></div><div className={s.actions}><button type="button" className="btn btn-secondary btn-sm" onClick={()=>window.print()}><Printer size={14}/>{t('print')}</button><button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv} disabled={exporting||loading}>{exporting?<RefreshCw size={14} className="spin"/>:<Download size={14}/>}CSV</button><button type="button" className="btn btn-primary btn-sm" onClick={openCreate}><Plus size={15}/>{t('newInvoice')}</button></div></header>
    <div className={s.stats}>
      {[['kpiOutstanding',stats?rp(stats.outstanding):'—',stats?t('outstandingSub',{count:stats.unpaidCount}):''],['kpiReceived',stats?rp(stats.receivedYtd):'—',stats?t('receivedDetail',{year:stats.year}):''],['kpiTotal',stats?.totalCount??'—',t('allInvoicesScope')]].map(([label,value,hint])=><div className={s.stat} key={label}><div className={s.label}>{t(label)}</div><div className={s.value}>{value}</div><p className={s.hint}>{hint}</p></div>)}
    </div>
    {showCreate&&<div ref={createRef}><CreateForm role="seller" base="/api/seller/invoices" onCancel={()=>setShowCreate(false)} onDone={()=>{setShowCreate(false);setPage(1);load();}}/></div>}
    <section className={s.panel} aria-busy={loading}>
      <div className={s.filters}>
        <div className={s.tabs}>{['all','unpaid','overdue','paid','cancelled'].map(f=><button type="button" key={f} className={`${s.tab} ${filter===f?s.selected:''}`} aria-pressed={filter===f} onClick={()=>{setFilter(f);setPage(1);}}>{t(`flt${f[0].toUpperCase()+f.slice(1)}`)}</button>)}<button type="button" className={s.tab} onClick={load} disabled={loading} aria-label={t('refresh')}><RefreshCw size={14} className={loading?'spin':''}/></button></div>
        <form className={s.search} onSubmit={e=>{e.preventDefault();setFilters({...draft});setPage(1);}}>
          <label className={s.field}>{t('searchLabel')}<input className="form-input" value={draft.search} maxLength={150} placeholder={t('searchPlaceholder')} onChange={e=>setDraft({...draft,search:e.target.value})}/></label>
          <label className={s.field}>{t('typeLabel')}<select className="form-input" value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value})}><option value="">{t('fltAll')}</option><option value="MANUAL">{t('manualBadge')}</option><option value="RENEWAL">{t('renewalBadge')}</option></select></label>
          <label className={s.field}>{t('thMethod')}<select className="form-input" value={draft.method} onChange={e=>setDraft({...draft,method:e.target.value})}><option value="">{t('fltAll')}</option><option value="wallet">Wallet</option><option value="ipaymu">iPaymu</option><option value="cryptomus">Cryptomus</option><option value="midtrans">Midtrans</option><option value="xendit">Xendit</option><option value="duitku">Duitku</option></select></label>
          <label className={s.field}>{t('issuedFrom')}<input className="form-input" type="date" value={draft.from} max={draft.to||undefined} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
          <label className={s.field}>{t('issuedTo')}<input className="form-input" type="date" value={draft.to} min={draft.from||undefined} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
          <div className={s.actions}><button type="submit" className="btn btn-primary btn-sm">{t('apply')}</button><button type="button" className="btn btn-secondary btn-sm" onClick={()=>{setDraft(emptyFilters);setFilters(emptyFilters);setFilter('all');setPage(1);}}>{t('reset')}</button></div>
        </form>
      </div>
      {pager()}
      {error?<div className={s.empty} role="alert">{t('loadFailed')} <button className="btn btn-secondary btn-sm" type="button" onClick={load}>{t('refresh')}</button></div>:loading?<div className={s.empty}>{t('loading')}</div>:!rows.length?<div className={s.empty}>{t('noneFilter')}</div>:<>
        <div className={s.tableWrap}><table className={s.table}><thead><tr>{['thInvoice','thBuyer','thPeriod','thTotal','thStatus','thAction'].map(k=><th scope="col" key={k} className={k==='thPeriod'?s.secondary:''} style={['thTotal','thAction'].includes(k)?{textAlign:'right'}:undefined}>{t(k)}</th>)}</tr></thead><tbody>{rows.map(inv=><tr key={inv.id}><td>{identity(inv)}</td><td><div>{inv.buyer?.name||'—'}</div><div className={s.muted}>{inv.buyer?.email}</div></td><td className={s.secondary}><div>{period(inv)}</div>{inv.dueAt&&<div className={s.muted}>{t('thDue')}: {date(inv.dueAt)}</div>}</td><td className={s.amount}>{rp(inv.totalAmount)}{inv.status==='PAID'&&<div className={s.muted}>{t('netPaid')}: {rp(Number(inv.subtotal)-Number(inv.platformFee))}</div>}</td><td>{badge(inv)}</td><td>{actions(inv)}</td></tr>)}</tbody></table></div>
        <div className={s.cards}>{rows.map(inv=><div className={s.card} key={inv.id}><div className={s.cardTop}><Link className={s.link} href={`/seller/invoices/${inv.invoiceNumber}`}>{inv.invoiceNumber}</Link>{badge(inv)}</div><div className={s.title}>{inv.title}</div><div className={s.hint}>{inv.buyer?.name||inv.buyer?.email||'—'} · {period(inv)}</div><div className={s.amount} style={{textAlign:'left'}}>{rp(inv.totalAmount)}</div>{inv.status==='PAID'&&<div className={s.hint}>{t('netPaid')}: {rp(Number(inv.subtotal)-Number(inv.platformFee))}</div>}{actions(inv)}</div>)}</div>
      </>}
      {pager()}
    </section>
    <p className={s.hint} style={{marginTop:14}}>{t('correctionHint')}</p>
  </>;
}
