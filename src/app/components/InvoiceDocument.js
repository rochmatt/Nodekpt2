'use client';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { Download, Printer, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useBranding } from './BrandingContext';
import s from './invoiceDocument.module.css';
const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = u => !u ? '' : String(u).startsWith('http') ? u : `${API_BASE}${u}`;
const rp = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const date = (d, loc) => d ? new Date(d).toLocaleDateString(loc, { day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta' }) : '—';
const statusKey = { PAID:'statusPaid',UNPAID:'statusUnpaid',OVERDUE:'statusOverdue',CANCELLED:'statusCancelled' };
export default function InvoiceDocument({ back=null,pdfHref=null,number,status,dueAt=null,paidAt=null,issueDate=null,statusExtra=null,
  billedTo={},payTo=null,payToFallback=null,period=null,paymentMethod=null,items=[],subtotal=0,ppn=0,credit=0,total=0,balance=0,
  youReceive=null,transactions=[],notes=null,children=null,discounts=[],settlement=null,ledgerMissing=false, notice=null }) {
  const t=useTranslations('invoiceDoc');
  const loc=useLocale()==='en'?'en-GB':'id-ID';
  const branding=useBranding();
  const logo=branding?.['branding.logoUrl'];
  const siteName=branding?.['branding.siteName']||'NodeKPT';
  const b=billedTo||{};
  const address=[b.addressLine,b.addressLine2,[b.city,b.province,b.zipCode].filter(Boolean).join(', '),b.country==='ID'?'Indonesia':b.country].filter(Boolean);
  const periodText=period?.text||(period?.start&&period?.end?`${date(period.start,loc)} – ${date(period.end,loc)}`:period?.start||period?.end?date(period.start||period.end,loc):null);
  const tone=status==='PAID'?'paid':['UNPAID','OVERDUE'].includes(status)?'unpaid':'neutral';
  const row=(label,value,grand=false)=><div className={`${s.totalRow} ${grand?s.grand:''}`}><span>{label}</span><span>{value}</span></div>;
  return <div className={s.page}>
    <div className={`${s.toolbar} no-print`}>
      {/* Client areas leave the way back to the breadcrumb; admin still passes one. */}
      {back?.onClick?<button className={s.back} type="button" onClick={back.onClick}><ArrowLeft size={15}/>{back.label||t('allInvoices')}</button>:back?<Link className={s.back} href={back.href||'/'}><ArrowLeft size={15}/>{back.label||t('allInvoices')}</Link>:null}
      <div className={s.actions}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={()=>window.print()}><Printer size={14}/>{t('print')}</button>
        {pdfHref&&<a className="btn btn-primary btn-sm" href={pdfHref} target="_blank" rel="noopener noreferrer"><Download size={14}/>{t('downloadPdf')}</a>}
      </div>
    </div>
    <article className={`${s.document} inv-doc`}>
      <header className={s.header}>
        <div style={{minWidth:0}}>
          {logo?(
            // Logo URLs are administrator-configured and may be external.
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.logo} src={absUrl(logo)} alt={siteName}/>):<p style={{fontWeight:800,color:'var(--accent-primary)',margin:'0 0 20px'}}>{siteName}</p>}
          <p className={s.eyebrow}>{t('title')}</p><h1 className={s.number}>{number}</h1>
        </div>
        <div className={s.status}>
          <span className={s.badge} style={{'--status-bg':`var(--status-${tone}-bg)`,'--status-fg':`var(--status-${tone}-fg)`,'--status-bd':`var(--status-${tone}-bd)`}}>{t(statusKey[status]||'statusUnpaid')}</span>
          {status==='PAID'&&paidAt&&<div>{t('paidOn',{date:date(paidAt,loc)})}</div>}
          {!['PAID','CANCELLED'].includes(status)&&dueAt&&<div>{t('dueDate')}: {date(dueAt,loc)}</div>}
          {statusExtra}
        </div>
      </header>
      <div className={s.metrics}>
        {[['total',total],['amountPaid',credit],['balance',balance]].map(([label,value])=><div className={s.metric} key={label}><div className={s.eyebrow}>{t(label)}</div><div className={s.money}>{rp(value)}</div></div>)}
      </div>
      <div className={s.body}>
        <div className={s.parties}>
          <div><p className={s.eyebrow}>{t('billedTo')}</p><strong>{b.name||'—'}</strong>{b.email&&<div>{b.email}</div>}{address.map((x,i)=><div key={i}>{x}</div>)}</div>
          <div><p className={s.eyebrow}>{t('payTo')}</p><strong>{payTo?.businessName||payToFallback||siteName}</strong>{payTo?.address&&<div>{payTo.address}</div>}
            {payTo?.bankName&&payTo?.bankAccountNumber&&<div style={{marginTop:8}}>{payTo.bankName}{payTo.bankAccountName?` · ${payTo.bankAccountName}`:''}<div className={s.ref}>{payTo.bankAccountNumber}</div></div>}
          </div>
        </div>
        <div className={s.metadata}>
          <div><p className={s.eyebrow}>{t('issueDate')}</p>{date(issueDate,loc)}</div>
          {periodText&&<div><p className={s.eyebrow}>{t('period')}</p>{periodText}</div>}
          {paymentMethod&&<div><p className={s.eyebrow}>{t('paymentMethod')}</p>{paymentMethod}</div>}
        </div>
        {notice&&<p className={s.notice}>{notice}</p>}
        <h2 className={s.sectionTitle} style={{marginTop:28}}>{t('invoiceItems')}</h2>
        <div className={s.tableWrap}><table className={s.table}><thead><tr><th scope="col">{t('colDescription')}</th><th scope="col">{t('amount')}</th></tr></thead><tbody>
          {items.map((it,i)=><tr key={i}><td>{it.description}{Number(it.qty)>1&&` × ${it.qty}`}{(it.subLines||[]).filter(Boolean).map((line,j)=><div className={s.subline} key={j}>{line}</div>)}</td><td>{rp(it.amount)}</td></tr>)}
        </tbody></table></div>
        <div className={s.totals}>
          {discounts.map((d,i)=><div key={i}>{row(d.label,`− ${rp(d.amount)}`)}</div>)}
          {row(t('subtotal'),rp(subtotal))}{Number(ppn)>0&&row(t('tax'),rp(ppn))}{row(t('total'),rp(total),true)}
          {Number(credit)>0&&row(t('amountPaid'),rp(credit))}{row(t('balance'),rp(balance))}
          {youReceive!=null&&!settlement&&<div className="no-print">{row(t('youReceive'),rp(youReceive))}</div>}
        </div>
        <section className={s.history}>
          <h2 className={s.sectionTitle}>{t('transactions')}</h2>
          {!transactions.length?<div className={s.empty}>{t(ledgerMissing?'legacyLedgerMissing':'noTransactions')}</div>:<>
            <div className={`${s.tableWrap} ${s.transactionTable}`}><table className={s.table}><thead><tr><th scope="col">{t('txDate')}</th><th scope="col">{t('txGateway')}</th><th scope="col">{t('txRef')}</th><th scope="col">{t('amount')}</th></tr></thead><tbody>
              {transactions.map((x,i)=><tr key={x.id||i}><td>{date(x.date,loc)}</td><td>{x.gateway||'—'}{x.kind&&<div className={s.subline}>{t(`entry_${x.kind}`)}</div>}</td><td><span className={s.ref}>{x.ref||'—'}</span></td><td>{Number(x.amount)<0?'− ':''}{rp(Math.abs(Number(x.amount)))}</td></tr>)}
            </tbody></table></div>
            <div className={s.transactionCards}>{transactions.map((x,i)=><div className={s.transactionCard} key={x.id||i}>
              <div style={{display:'flex',justifyContent:'space-between',gap:10}}><span>{date(x.date,loc)}</span><strong>{Number(x.amount)<0?'− ':''}{rp(Math.abs(Number(x.amount)))}</strong></div>
              <div>{x.gateway||'—'}{x.kind&&` · ${t(`entry_${x.kind}`)}`}</div><div className={s.ref}>{x.ref||'—'}</div>
            </div>)}</div>
          </>}
        </section>
        {notes&&<details className={s.notes}><summary>{t('notesLabel')}</summary><div>{notes}</div></details>}
      </div>
    </article>
    {settlement&&<aside className={`${s.finance} no-print`}>
      <h2 className={s.sectionTitle} style={{display:'flex',gap:7,alignItems:'center'}}><ShieldCheck size={16}/>{t('sellerSettlement')}</h2>
      <div className={s.financeGrid}>{[['salesAmount',settlement.gross],['platformFee',settlement.fee],['youReceive',settlement.net]].map(([label,value])=><div key={label}><div className={s.eyebrow}>{t(label)}</div><div className={s.money}>{rp(value)}</div></div>)}</div>
      <p className={s.hint}>{t(`settlement_${settlement.state}`)}</p>
    </aside>}
    <p className={s.footer}>{t('footnote')} · {t('timezoneWib')}</p>
    {children}
  </div>;
}
