'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { Download, Printer, Wallet, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { previewData } from '@/preview/api.mjs';
import { useToast } from './Toast';
import InvoicePaymentDialog from './InvoicePaymentDialog';
import { payable, serviceEnded, serviceText, renewalHref, renewalLinkOnly, groupOf, paidToWallet } from '../lib/invoiceBuyer';
import { paymentMethodLabel } from '../lib/paymentMethod';
import s from './buyerInvoices.module.css';
const rp=n=>'Rp '+Number(n||0).toLocaleString('id-ID');
const emptyFilters={search:'',kind:'',method:'',from:'',to:''};
export default function BuyerInvoicesPanel() {
  const t=useTranslations('buyerInvoices'),doc=useTranslations('invoiceDoc');
  const locale=useLocale()==='en'?'en-GB':'id-ID';
  const date=d=>d?new Date(d).toLocaleDateString(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}):'—';
  const period=i=>i.periodStart||i.periodEnd?`${date(i.periodStart)} – ${date(i.periodEnd)}`:date(i.createdAt);
  const method=i=>paymentMethodLabel({gateway:i.paymentMethod},doc)||'—';
  const {addToast}=useToast();
  const [rows,setRows]=useState(()=>previewData('/api/buyer/invoices',{role:'BUYER'})?.invoices||[]),[stats,setStats]=useState(()=>previewData('/api/buyer/invoices/summary',{role:'BUYER'})),[loading,setLoading]=useState(false),[error,setError]=useState(false),[summaryError,setSummaryError]=useState(false);
  const [filter,setFilter]=useState('all'),[page,setPage]=useState(1),[pagination,setPagination]=useState(()=>previewData('/api/buyer/invoices',{role:'BUYER'})?.pagination||{total:3,totalPages:1});
  const [draft,setDraft]=useState(emptyFilters),[filters,setFilters]=useState(emptyFilters),[exporting,setExporting]=useState(false),[payment,setPayment]=useState(null);
  const seq=useRef(0),sumSeq=useRef(0),exportPending=useRef(false);
  const query=useCallback(()=>new URLSearchParams({filter,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v))}).toString(),[filter,filters]);
  const load=useCallback(async()=>{
    const n=++seq.current;setLoading(true);setError(false);
    try{
      const data=await api.get(`/api/buyer/invoices?${query()}&pageSize=25&page=${page}`);
      if(n!==seq.current)return;
      const max=Math.max(1,data.pagination.totalPages);
      if(page>max){setPage(max);return;}
      setRows(data.invoices||[]);setPagination(data.pagination);
    }catch{if(n===seq.current)setError(true);}
    finally{if(n===seq.current)setLoading(false);}
  },[query,page]);
  const loadSummary=useCallback(async()=>{
    const n=++sumSeq.current;setSummaryError(false);
    try{const data=await api.get('/api/buyer/invoices/summary');if(n===sumSeq.current)setStats(data);}
    catch{if(n===sumSeq.current){setStats(null);setSummaryError(true);}}
  },[]);
  const refresh=useCallback(()=>{load();loadSummary();},[load,loadSummary]);
  const invalidate=useCallback(()=>{seq.current++;},[]);
  const invalidateSummary=useCallback(()=>{sumSeq.current++;},[]);
  useEffect(()=>{const timer=setTimeout(load,0);return()=>{clearTimeout(timer);invalidate();};},[load,invalidate]);
  useEffect(()=>{const timer=setTimeout(loadSummary,0);return()=>{clearTimeout(timer);invalidateSummary();};},[loadSummary,invalidateSummary]);
  async function exportCsv(){
    if(exportPending.current)return;exportPending.current=true;setExporting(true);
    try{
      const data=await api.get(`/api/buyer/invoices/export?${query()}`);
      const header=['thInvoice','thStore','thTitle','thPeriod','thDue','thTotal','thStatus','issuedAt','thMethod','walletCreditLabel'].map(k=>t(k));
      const cell=v=>{const str=String(v??'');return '"'+(/^[\s]*[=+\-@]/.test(str)||/^[\t\r]/.test(str)?"'"+str:str).replaceAll('"','""')+'"';};
      const dataRows=(data.invoices||[]).map(i=>[i.invoiceNumber,i.seller?.storeName||'NodeKPT',i.title,period(i),date(i.dueAt),i.totalAmount,t(`st${groupOf(i)[0].toUpperCase()+groupOf(i).slice(1)}`),date(i.createdAt),method(i),i.walletCredit||0]);
      const url=URL.createObjectURL(new Blob(['\uFEFF'+[header,...dataRows].map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));
      const a=document.createElement('a');a.href=url;a.download='nodekpt-buyer-invoices.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){addToast(e.status===413?t('exportTooLarge'):t('exportFailed'),'error');}
    finally{exportPending.current=false;setExporting(false);}
  }
  const badge=i=><span className={`${s.badge} ${s[groupOf(i)]}`}>{t(`st${groupOf(i)[0].toUpperCase()+groupOf(i).slice(1)}`)}</span>;
  const credit=i=>paidToWallet(i)&&<div className={s.muted}>{t('walletCreditAmount',{amount:rp(i.walletCredit)})}</div>;
  const blocked=i=>['UNPAID','OVERDUE'].includes(i.status)&&!payable(i)&&<div className={s.muted}>{t(serviceEnded(i)?'serviceEndedNote':'serviceUnavailable')}</div>;
  const actions=i=><div className={s.rowActions}>
    <Link href={`/buyer/invoices/${i.invoiceNumber}`} className="btn btn-secondary btn-sm">{t('viewDetail')}</Link>
    <a className="btn btn-secondary btn-sm" target="_blank" rel="noreferrer" href={`/api/buyer/invoices/${i.id}/pdf`} aria-label={t('downloadNumber',{number:i.invoiceNumber})}><Download size={13}/>PDF</a>
    {payable(i)&&(renewalLinkOnly(i)?<Link href={renewalHref(i)} className="btn btn-primary btn-sm">{t('payViaSub')}</Link>:<button type="button" className="btn btn-primary btn-sm" onClick={()=>setPayment(i)}>{t('pay')}</button>)}
  </div>;
  const pager=()=><div className={s.pager}><span aria-live="polite">{error?'—':t('pageStatus',{page,total:Math.max(1,pagination.totalPages),count:pagination.total})}</span><div className={s.pagerActions}><button type="button" className="btn btn-secondary btn-sm" disabled={loading||page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={14}/>{t('previousPage')}</button><button type="button" className="btn btn-secondary btn-sm" disabled={loading||page>=pagination.totalPages} onClick={()=>setPage(p=>p+1)}>{t('nextPage')}<ChevronRight size={14}/></button></div></div>;
  const next=stats?.nextDue;
  return <div className={s.root}>
    <header className={s.header}><div><h1>{t('title')}</h1><p className={s.subtitle}>{t('subtitleNew')}</p></div><div className={s.actions}><Link href="/buyer/wallet" className="btn btn-secondary btn-sm"><Wallet size={14}/>{t('openWallet')}</Link><button type="button" className="btn btn-secondary btn-sm" onClick={()=>window.print()}><Printer size={14}/>{t('print')}</button><button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv} disabled={exporting||loading}>{exporting?<RefreshCw size={14} className="spin"/>:<Download size={14}/>}CSV</button></div></header>
    <div className={s.stats}>
      {[['statUnpaidLabel',stats?rp(stats.unpaidTotal):'—',stats?t('outstandingDetail',{count:stats.dueCount,overdue:stats.overdueCount}):''],['statPaidLabel',stats?rp(stats.paidYtd):'—',stats?t('paidDetail',{year:stats.year}):''],['statTotalLabel',stats?.totalCount??'—',t('allInvoicesScope')]].map(([label,value,hint])=><div className={s.stat} key={label}><div className={s.label}>{t(label)}</div><div className={s.value}>{value}</div><p className={s.hint}>{hint}</p></div>)}
    </div>
    {summaryError&&<div className={s.notice} role="alert">{t('summaryFailed')}<div className={s.retry}><button className="btn btn-secondary btn-sm" type="button" onClick={loadSummary}>{t('refresh')}</button></div></div>}
    {stats?.unavailableCount>0&&<p className={s.notice}>{t('unavailableCount',{count:stats.unavailableCount})}</p>}
    {next&&<section className={s.due}><div><h2>{t('statNextDue')}</h2><div className={s.value}>{rp(next.totalAmount)}</div><Link className={s.link} href={`/buyer/invoices/${next.invoiceNumber}`}>{next.invoiceNumber}</Link><div className={s.title}>{next.title}</div><p className={s.hint}>{next.dueAt?t('dueOn',{date:date(next.dueAt)}):t('noDueDate')}</p></div><div className={s.actions}><button className="btn btn-secondary btn-sm" type="button" onClick={()=>{setFilter('unpaid');setPage(1);}}>{t('viewOutstanding')}</button>{renewalLinkOnly(next)?<Link href={renewalHref(next)} className="btn btn-primary btn-sm">{t('payViaSub')}</Link>:<button className="btn btn-primary btn-sm" type="button" onClick={()=>setPayment(next)}>{t('payNow')}</button>}</div></section>}
    <section className={s.panel} aria-busy={loading}>
      <div className={s.filters}>
        <div className={s.tabs}>{['all','unpaid','overdue','paid','cancelled'].map(f=><button type="button" key={f} className={`${s.tab} ${filter===f?s.selected:''}`} aria-pressed={filter===f} onClick={()=>{setFilter(f);setPage(1);}}>{t(`flt${f[0].toUpperCase()+f.slice(1)}`)}</button>)}<button type="button" className={s.tab} onClick={refresh} disabled={loading} aria-label={t('refresh')}><RefreshCw size={14} className={loading?'spin':''}/></button></div>
        <form className={s.search} onSubmit={e=>{e.preventDefault();setFilters({...draft});setPage(1);}}>
          <label className={s.field}>{t('searchLabel')}<input className="form-input" value={draft.search} maxLength={150} placeholder={t('searchPlaceholder')} onChange={e=>setDraft({...draft,search:e.target.value})}/></label>
          <label className={s.field}>{t('typeLabel')}<select className="form-input" value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value})}><option value="">{t('fltAll')}</option><option value="MANUAL">{t('manualBadge')}</option><option value="RENEWAL">{t('renewalBadge')}</option></select></label>
          <label className={s.field}>{t('thMethod')}<select className="form-input" value={draft.method} onChange={e=>setDraft({...draft,method:e.target.value})}><option value="">{t('fltAll')}</option>{['wallet','ipaymu','cryptomus','midtrans','xendit','duitku'].map(g=><option key={g} value={g}>{paymentMethodLabel({gateway:g},doc)}</option>)}</select></label>
          <label className={s.field}>{t('issuedFrom')}<input className="form-input" type="date" value={draft.from} max={draft.to||undefined} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
          <label className={s.field}>{t('issuedTo')}<input className="form-input" type="date" value={draft.to} min={draft.from||undefined} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
          <div className={s.actions}><button type="submit" className="btn btn-primary btn-sm">{t('apply')}</button><button type="button" className="btn btn-secondary btn-sm" onClick={()=>{setDraft(emptyFilters);setFilters(emptyFilters);setFilter('all');setPage(1);}}>{t('reset')}</button></div>
        </form>
      </div>
      {pager()}
      {error?<div className={s.empty} role="alert">{t('loadFailed')} <button type="button" className="btn btn-secondary btn-sm" onClick={load}>{t('refresh')}</button></div>:loading?<div className={s.empty} role="status">{t('loading')}</div>:!rows.length?<div className={s.empty}>{t('noneFilter')}</div>:<>
        <div className={s.tableWrap}><table className={s.table}><thead><tr>{['thInvoice','thStore','thPeriod','thTotal','thStatus','thAction'].map(k=><th scope="col" key={k} className={k==='thPeriod'?s.secondary:''} style={['thTotal','thAction'].includes(k)?{textAlign:'right'}:undefined}>{t(k)}</th>)}</tr></thead><tbody>{rows.map(i=><tr key={i.id}><td><Link className={s.link} href={`/buyer/invoices/${i.invoiceNumber}`}>{i.invoiceNumber}</Link><div className={s.title}>{i.title}</div><div className={s.muted}>{t(i.source==='RENEWAL'?'renewalBadge':'manualBadge')}{serviceText(i)&&` · ${serviceText(i)}`}</div></td><td>{i.seller?.storeName||'NodeKPT'}</td><td className={s.secondary}><div>{period(i)}</div>{i.dueAt&&<div className={s.muted}>{t('thDue')}: {date(i.dueAt)}</div>}</td><td className={s.amount}>{rp(i.totalAmount)}<div className={s.muted}>{method(i)}</div></td><td>{badge(i)}{credit(i)}{blocked(i)}</td><td>{actions(i)}</td></tr>)}</tbody></table></div>
        <div className={s.cards}>{rows.map(i=><article className={s.card} key={i.id}><div className={s.cardTop}><Link className={s.link} href={`/buyer/invoices/${i.invoiceNumber}`}>{i.invoiceNumber}</Link>{badge(i)}</div><div className={s.title}>{i.title}</div><div className={s.hint}>{i.seller?.storeName||'NodeKPT'} · {period(i)}</div>{i.dueAt&&<div className={s.hint}>{t('thDue')}: {date(i.dueAt)}</div>}<div className={s.amount} style={{textAlign:'left'}}>{rp(i.totalAmount)}</div><div className={s.hint}>{method(i)}</div>{credit(i)}{blocked(i)}{actions(i)}</article>)}</div>
      </>}
      {pager()}
    </section>
    <p className={s.hint} style={{marginTop:14}}>{t('helpHint')}</p>
    {payment&&<InvoicePaymentDialog key={payment.id} invoice={payment} onClose={()=>setPayment(null)} onChanged={refresh}/>}
  </div>;
}
