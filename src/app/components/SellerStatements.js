'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowDownToLine, RefreshCw, Search, Landmark, ExternalLink } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import ResponsiveTable from './ResponsiveTable';
import { ListSkeleton } from './Skeleton';
import s from './sellerStatements.module.css';

const INITIAL = { range: 'month', state: 'all', kind: 'all', direction: 'all', search: '', from: '', to: '' };
const RANGES = ['week', 'lastWeek', 'month', '30d', '90d', 'all', 'custom'];
const STATES = ['all', 'pending', 'released', 'adjustment', 'refunded', 'recorded'];
const KINDS = ['all', 'income', 'refund', 'affiliate', 'payout', 'transfer'];

function queryString(filters, view, page = 1) {
  return new URLSearchParams({ ...filters, view, page: String(page), pageSize: '25' }).toString();
}

export default function SellerStatements({ view = 'earnings', refreshKey = 0 }) {
  const t = useTranslations('sellerStatements'), locale = useLocale();
  const kindLabel = kind => t(`kind_${kind === 'release' ? 'income' : kind}`);
  const { addToast } = useToast();
  const [draft, setDraft] = useState(INITIAL), [applied, setApplied] = useState(INITIAL);
  const [page, setPage] = useState(1), [refresh, setRefresh] = useState(0);
  const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportLock = useRef(false);
  const earnings = view === 'earnings';
  const query = useMemo(() => queryString(applied, view, page), [applied, view, page]);
  const fmt = n => new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n ?? 0);
  const date = value => value ? new Date(value).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '—';

  const billingLabel = row => row.billingMode === 'MONTHLY'
    ? t(`billing_${row.billingCycle || 'MONTHLY'}`)
    : row.billingMode ? t(`billing_${row.billingMode}`) : t('billingUnknown');
  const recordDate = row => earnings && row.billingMode === 'HOURLY'
    ? `${date(row.at)}, ${new Date(row.at).toLocaleTimeString(locale === 'id' ? 'id-ID' : 'en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' })} WIB`
    : date(row.at);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true); setError(false);
      try {
        const result = await api.get(`/api/seller/finance/statements?${query}`);
        if (!cancelled) setData(result);
      } catch { if (!cancelled) setError(true); }
      finally { if (!cancelled) setLoading(false); }
    }, 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, refresh, refreshKey]);

  function apply(e) {
    e.preventDefault();
    if (draft.range === 'custom' && !draft.from && !draft.to) return addToast(t('chooseDates'), 'error');
    setPage(1); setApplied({ ...draft });
  }
  function tab(state) {
    const next = { ...draft, state, ...(state === 'pending' ? { range: 'all', from: '', to: '' } : {}) };
    setDraft(next); setApplied(next); setPage(1);
  }
  function reset() { setDraft(INITIAL); setApplied(INITIAL); setPage(1); }

  async function exportCsv(override = null) {
    if (exportLock.current) return;
    exportLock.current = true; setExporting(true);
    try {
      const filters = override ? { ...INITIAL, ...override } : applied;
      const exportView = override ? 'earnings' : view;
      const result = await api.get(`/api/seller/finance/statements?${queryString(filters, exportView)}&export=1`);
      const header = ['date', 'reference', 'buyer', 'product', 'kind', 'state', 'gross', 'fee', 'tax', 'refund', 'amount', 'releasedAt', 'reconstructed', 'included', 'receipts', 'billing', 'hours'].map(k => t(`csv_${k}`));
      const rows = result.items.map(row => [row.at, row.reference, row.buyerName || '', row.title || '', kindLabel(row.kind), t(`state_${row.state}`),
        row.gross ?? '', row.fee ?? '', row.tax ?? '', row.buyerRefund ?? '', row.amount, row.releasedAt || '', row.estimated ? t('yes') : t('no'), row.counted ? t('yes') : t('no'), row.sourceCount, exportView === 'earnings' ? billingLabel(row) : '', exportView === 'earnings' ? row.billedHours ?? '' : '']);
      const cell = value => {
        if (typeof value === 'number') return String(value);
        const text = String(value ?? '');
        return `"${(/^[\s]*[=+@-]|^[\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
      };
      const csv = '\uFEFF' + [header, ...rows].map(row => row.map(cell).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url;
      a.download = `nodekpt-${exportView}-${filters.range}-${result.generatedAt.slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
      addToast(t('exported', { count: result.items.length }), 'success');
    } catch (e) { addToast(e.code === 'REPORT_TOO_LARGE' ? t('exportTooLarge') : t('exportError'), 'error'); }
    finally { exportLock.current = false; setExporting(false); }
  }

  const update = key => e => setDraft(old => ({ ...old, [key]: e.target.value }));
  const details = row => <details className={s.details}>
    <summary>{t('details')}</summary>
    <dl>
      {earnings && row.billingMode && <><dt>{t('orderBilling')}</dt><dd>{billingLabel(row)}</dd></>}
      {earnings && row.billedHours != null && <><dt>{t('billedDuration')}</dt><dd>{t('hours', { count: row.billedHours })}</dd></>}
      {row.gross != null && <><dt>{t('gross')}</dt><dd>{fmt(row.gross)}</dd><dt>{t('fee')}</dt><dd>{fmt(row.fee)}</dd><dt>{t('tax')}</dt><dd>{fmt(row.tax)}</dd></>}
      {row.buyerRefund > 0 && <><dt>{t('buyerRefund')}</dt><dd>{fmt(row.buyerRefund)}</dd><dt>{t('clawback')}</dt><dd>{fmt(row.sellerClawback)}</dd></>}
      {row.originalEarning != null && <><dt>{t('originalEarning')}</dt><dd>{fmt(row.originalEarning)}</dd></>}
      <dt>{t('recordedAmount')}</dt><dd>{fmt(row.amount)}</dd>
      {row.remainingEarning != null && <><dt>{t('remainingEarning')}</dt><dd>{fmt(row.remainingEarning)}</dd></>}
      {row.actualRelease != null && <><dt>{t('actualRelease')}</dt><dd>{fmt(row.actualRelease)}</dd></>}
      {row.releasedAt && <><dt>{t('releaseDate')}</dt><dd>{date(row.releasedAt)}</dd></>}
    </dl>
    {earnings && row.billedHours > 1 && <p className={s.note}>{t('multiHourCharge')}</p>}
    {row.estimated && <p className={s.note}>{t('reconstructedRow')}</p>}
    {row.releaseShortfall && <p className={s.note}>{t('shortfallRow')}</p>}
    {row.needsReview && <p className={s.note}>{t('mixedRefund')}</p>}
    {!row.counted && !row.needsReview && <p className={s.note}>{t('notFinal')}</p>}
    {row.orderId && <Link href={`/seller/orders?q=${encodeURIComponent(row.reference)}`} className="btn btn-secondary btn-sm">{t('openOrder')} <ExternalLink size={12} /></Link>}
    {row.invoiceId && <Link href={`/seller/invoices/${encodeURIComponent(row.reference)}`} className="btn btn-secondary btn-sm">{t('openInvoice')} <ExternalLink size={12} /></Link>}
  </details>;

  return <div className={s.page}>
    <div className={s.heading}>
      <div>{earnings ? <h1>{t('title')}</h1> : <h2>{t('balanceHistory')}</h2>}<p>{t(earnings ? 'subtitle' : 'balanceSubtitle')}</p></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {earnings && <Link className="btn btn-secondary btn-sm" href="/seller/finance">{t('openBalance')}</Link>}
        <button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={() => setRefresh(v => v + 1)}><RefreshCw size={14} />{t('refresh')}</button>
      </div>
    </div>

    {earnings && data && <div className={s.overview}>
      <section className={`${s.card} ${s.mainCard}`}>
        <h2>{t('overview')}</h2>
        <div className={s.four}>
          {[['pendingFunds', data.funds.pending], ['releasedWeek', data.income.releasedWeek], ['releasedMonth', data.income.releasedMonth], ['releasedTotal', data.income.releasedTotal]].map(([label, value]) => <div key={label}><div className={s.caption}>{t(label)}</div><div className={`${s.amount} ${s.headline}`}>{fmt(value)}</div></div>)}
        </div>
        <p className={s.note}>{t('releaseBasis', { days: data.holdingDays })}</p>
        {data.income.historicalReleaseCount > 0 && <p className={s.note}>{t('historicalNotice')}</p>}
        <div className={s.bank}><div><div className={s.caption}><Landmark size={13} style={{ verticalAlign: 'middle' }} /> {t('bank')}</div><strong>{[data.funds.bank, data.funds.maskedAccount].filter(Boolean).join(' · ') || t('bankNotSet')}</strong></div><Link href="/seller/finance#payout-method">{t('manageBank')}</Link></div>
      </section>
      <aside className={s.card}><h2>{t('downloads')}</h2><p className={s.note} style={{ marginBottom: 16 }}>{t('downloadNote')}</p>
        <div className={s.downloads}>{['week', 'lastWeek', 'month'].map(range => <button key={range} disabled={exporting} onClick={() => exportCsv({ range })}>{t(`range_${range}`)}<ArrowDownToLine size={16} /></button>)}</div>
        <p className={s.note}>{t('availableFunds', { amount: fmt(data.funds.available) })}</p>
        <Link href="/seller/finance#request-payout" className="btn btn-primary btn-sm" style={{ marginTop: 14 }}>{t('withdraw')}</Link>
      </aside>
    </div>}

    <section className={s.card} aria-label={t(earnings ? 'earningsDetails' : 'balanceHistory')}>
      {earnings && <><h2>{t('earningsDetails')}</h2><p className={s.note}>{t('billingBasis')}</p><div className={s.tabs}>{STATES.map(state => <button key={state} type="button" aria-pressed={applied.state === state} onClick={() => tab(state)}>{t(`state_${state}`)}</button>)}</div></>}
      <form onSubmit={apply} className={s.toolbar}>
        <label className={s.search}>{t('search')}<div style={{ position: 'relative' }}><Search size={15} style={{ position: 'absolute', top: 12, left: 10 }} /><input className="form-input" maxLength={100} value={draft.search} onChange={update('search')} placeholder={t('searchPlaceholder')} style={{ paddingLeft: 32, width: '100%' }} /></div></label>
        <label>{t('period')}<select className="form-input" value={draft.range} onChange={update('range')}>{RANGES.map(range => <option key={range} value={range}>{t(`range_${range}`)}</option>)}</select></label>
        {draft.range === 'custom' && <><label>{t('from')}<input className="form-input" type="date" value={draft.from} max={draft.to || undefined} onChange={update('from')} /></label><label>{t('to')}<input className="form-input" type="date" value={draft.to} min={draft.from || undefined} onChange={update('to')} /></label></>}
        {!earnings && <><label>{t('direction')}<select className="form-input" value={draft.direction} onChange={update('direction')}>{['all', 'in', 'out'].map(k => <option key={k} value={k}>{t(`direction_${k}`)}</option>)}</select></label><label>{t('type')}<select className="form-input" value={draft.kind} onChange={update('kind')}>{KINDS.map(kind => <option key={kind} value={kind}>{t(`kind_${kind}`)}</option>)}</select></label></>}
        <button type="submit" className="btn btn-primary btn-sm">{t('apply')}</button><button type="button" className="btn btn-secondary btn-sm" onClick={reset}>{t('reset')}</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={!data || loading || exporting || error} onClick={() => exportCsv()}><ArrowDownToLine size={14} />{exporting ? t('exporting') : t('export')}</button>
      </form>

      {data && !loading && !error && <>
        <div className={s.summary}><span>{t('matching', { count: data.pagination.total })}</span><span>{t('totalIn')}: <strong className={s.amount}>{fmt(data.totals.incoming)}</strong></span><span>{t('totalOut')}: <strong className={s.amount}>{fmt(data.totals.outgoing)}</strong></span><span>{t('net')}: <strong className={s.amount}>{fmt(data.totals.net)}</strong></span></div>
        {data.totals.excludedCount > 0 && <p className={s.notice}>{t('excludedNotice', { count: data.totals.excludedCount })}</p>}
        {data.totals.estimatedCount > 0 && <p className={s.notice}>{t('historicalNotice')}</p>}
      </>}
      <div className={s.tableArea}>
        {loading ? <ListSkeleton /> : error ? <div role="alert" className={s.notice}>{t('loadError')} <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRefresh(v => v + 1)}>{t('retry')}</button></div> : <ResponsiveTable data={data?.items || []} rowKey={row => row.id} empty={<p>{t('empty')}</p>} columns={[
          { key: 'reference', header: t('reference'), primary: true, render: row => <><span className={s.ref}>{row.reference}</span><span className={s.sub}>{row.title || kindLabel(row.kind)}{row.buyerName ? ` · ${row.buyerName}` : ''}</span>{earnings && row.billingMode && <span className={s.sub}>{billingLabel(row)}{row.billedHours != null ? ` · ${t('hours', { count: row.billedHours })}` : ''}</span>}{row.sourceCount > 1 && <span className={s.sub}>{t('receipts', { count: row.sourceCount })}</span>}</> },
          { key: 'date', header: t('recordDate'), render: row => <><span>{recordDate(row)}</span>{row.releasedAt && earnings && <span className={s.sub}>{t('releasedOn', { date: date(row.releasedAt) })}</span>}</> },
          { key: 'kind', header: t('type'), mobileHidden: true, render: row => kindLabel(row.kind) },
          { key: 'status', header: t('status'), mobileHeader: true, render: row => <span className={s.badge}>{t(`state_${row.state}`)}{row.estimated ? ` · ${t('historical')}` : ''}</span> },
          { key: 'method', header: t('paymentMethod'), mobileHidden: true, render: row => row.gateway || '—' },
          { key: 'amount', header: t('amount'), align: 'right', render: row => <strong className={`${s.amount} ${row.amount < 0 ? s.outgoing : s.incoming}`}>{row.amount > 0 ? '+ ' : ''}{fmt(row.amount)}</strong> },
          { key: 'details', header: t('details'), mobileFullWidth: true, render: details },
        ]} />}
      </div>
      {data && !loading && !error && <div className={s.pagination}><button type="button" className="btn btn-secondary btn-sm" disabled={data.pagination.page <= 1} onClick={() => setPage(data.pagination.page - 1)}>{t('previous')}</button><span>{t('page', { page: data.pagination.page, total: data.pagination.totalPages })}</span><button type="button" className="btn btn-secondary btn-sm" disabled={data.pagination.page >= data.pagination.totalPages} onClick={() => setPage(data.pagination.page + 1)}>{t('next')}</button></div>}
      {data && <p className={s.note}>{t('updated', { date: new Date(data.generatedAt).toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', { timeZone: 'Asia/Jakarta' }) })}</p>}
    </section>
  </div>;
}
