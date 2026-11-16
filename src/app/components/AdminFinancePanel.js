'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowDownToLine, ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, Copy, RefreshCw, Search, ShieldAlert, Wallet, X } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import EscapeToClose from './EscapeToClose';
import ResponsiveTable from './ResponsiveTable';
import s from './adminFinance.module.css';
const INITIAL = { type: 'all', status: 'attention', range: 'all', search: '', from: '', to: '' };
const STATES = ['attention', 'PENDING', 'APPROVED', 'PROCESSING', 'FAILED', 'PAID', 'REJECTED', 'CANCELLED', 'all'];
const RANGES = ['all', 'month', 'lastmonth', '7d', '30d', 'custom'];
const reference = r => `${r.type === 'seller' ? 'PO' : 'WD'}-${r.id.slice(0, 8)}`;
const query = (filters, page = 1, extra = {}) => new URLSearchParams({ ...filters, page: String(page), pageSize: '25', ...extra }).toString();
function account(row) {
    if (row.destination)
        return row.destination;
    const match = String(row.accountInfo || '').match(/^\s*([\d .-]+)\s*a\/?n\s+(.+)$/i);
    return { method: row.method, number: row.accountNumber || match?.[1]?.replace(/[ .-]/g, '') || '', holder: row.accountHolder || match?.[2]?.trim() || '' };
}
export default function AdminFinancePanel() {
    const t = useTranslations('adminFinance'), locale = useLocale(), { addToast } = useToast();
    const [filters, setFilters] = useState(INITIAL), [draft, setDraft] = useState(INITIAL), [page, setPage] = useState(1);
    const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
    const [dialog, setDialog] = useState(null), [opening, setOpening] = useState(null), [busy, setBusy] = useState(false), [exporting, setExporting] = useState(false);
    const generation = useRef(0), pending = useRef(false), exportingRef = useRef(false), detailSequence = useRef(0);
    const fmt = n => n == null ? '—' : new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(n);
    const date = n => n ? new Date(n).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) : '—';
    const load = useCallback(async () => {
        const n = ++generation.current;
        setLoading(true);
        setError('');
        try {
            const result = await api.get(`/api/admin/finance/workspace?${query(filters, page)}`);
            if (n === generation.current)
                setData(result);
        }
        catch (e) {
            if (n === generation.current) {
                setError(e.message);
                setData(null);
            }
        }
        finally {
            if (n === generation.current)
                setLoading(false);
        }
    }, [filters, page]);
    const invalidate = useCallback(() => { generation.current++; }, []);
    useEffect(() => { const timer = setTimeout(load, 0); return () => { clearTimeout(timer); invalidate(); }; }, [load, invalidate]);
    function apply(e) { e.preventDefault(); if (draft.range === 'custom' && (!draft.from || !draft.to || draft.from > draft.to))
        return addToast(t('invalidDates'), 'error'); setPage(1); setFilters({ ...draft }); }
    function choose(patch, reset = false) { const next = { ...(reset ? INITIAL : draft), ...patch }; setPage(1); setDraft(next); setFilters(next); }
    async function open(row) {
        const n = ++detailSequence.current;
        setOpening(row.id);
        try {
            const result = await api.get(`/api/admin/finance/requests/${row.type}/${row.id}`);
            if (n === detailSequence.current)
                setDialog(result.item);
        }
        catch (e) {
            addToast(e.message || t('failed'), 'error');
        }
        finally {
            if (n === detailSequence.current)
                setOpening(null);
        }
    }
    async function submit(row, action, form) {
        if (pending.current)
            return;
        pending.current = true;
        setBusy(true);
        const base = { expectedRevision: row.revision, confirmed: true, adminNote: form.note || undefined, disputesChecked: form.disputesChecked };
        try {
            let result;
            if (row.type === 'wallet')
                result = await api.put(`/api/admin/wallet-withdrawals/${row.id}`, { ...base, status: action === 'claim' ? 'PROCESSING' : action === 'paid' ? 'PAID' : 'REJECTED', ...(action === 'paid' ? { paymentReference: form.reference, transferConfirmed: true } : action === 'reject' && row.status === 'PROCESSING' ? { paymentReference: form.reference, transferNotSent: true } : {}) });
            else if (action === 'claim')
                result = await api.post(`/api/admin/payouts/${row.id}/claim-manual`, base);
            else if (action === 'auto')
                result = await api.post(`/api/admin/payouts/${row.id}/auto-pay`, { ...base, bankCode: form.bankCode, accountNumber: form.accountNumber, accountHolder: form.accountHolder });
            else if (action === 'reconcile')
                result = await api.post(`/api/admin/payouts/${row.id}/reconcile`, { expectedRevision: row.revision, outcome: form.outcome, disbursementRef: form.reference, evidence: form.note, providerChecked: true });
            else
                result = await api.put(`/api/admin/payouts/${row.id}`, { ...base, status: action === 'approve' ? 'APPROVED' : 'REJECTED' });
            const uncertain = result.code === 'PAYOUT_RECONCILIATION_REQUIRED';
            addToast(t(uncertain ? 'uncertain' : action === 'claim' ? 'claimed' : 'saved'), uncertain ? 'warning' : 'success');
            await load();
            if (['claim', 'approve', 'auto'].includes(action)) {
                try {
                    const fresh = await api.get(`/api/admin/finance/requests/${row.type}/${row.id}`);
                    setDialog(fresh.item);
                }
                catch {
                    setDialog(null);
                    addToast(t('savedReload'), 'error');
                }
            }
            else
                setDialog(null);
        }
        catch (e) {
            addToast(e.message || t('failed'), 'error');
            if (e.status === 409) {
                setDialog(null);
                await load();
            }
        }
        finally {
            pending.current = false;
            setBusy(false);
        }
    }
    async function copy(value) { try {
        await navigator.clipboard.writeText(value);
        addToast(t('copied'), 'success');
    }
    catch {
        addToast(t('copyFailed'), 'error');
    } }
    async function exportCsv() {
        if (exportingRef.current)
            return;
        exportingRef.current = true;
        setExporting(true);
        try {
            const r = await api.get(`/api/admin/finance/workspace?${query(filters, 1, { export: '1' })}`);
            const headers = ['reference', 'type', 'applicant', 'email', 'requested', 'processed', 'status', 'method', 'account', 'holder', 'debit', 'fee', 'transfer', 'provider', 'providerRef'].map(k => t(k));
            const rows = r.items.map(row => { const a = account(row); return [reference(row), t(`type_${row.type}`), row.displayName, row.email, date(row.requestedAt), date(row.processedAt), t(`status_${row.status}`), a.method, a.number ? "'" + a.number : row.accountInfo, a.holder, row.amount, row.fee, row.transferAmount, row.disbursementProvider || '', row.disbursementRef || '']; });
            const cell = value => typeof value === 'number' ? String(value) : '"' + (/^[\s]*[=+\-@]/.test(String(value ?? '')) ? "'" : '') + String(value ?? '').replaceAll('"', '""') + '"';
            const url = URL.createObjectURL(new Blob(['\uFEFF' + [headers, ...rows].map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = `nodekpt-finance-${r.snapshotAt.slice(0, 10)}.csv`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            addToast(t('exported', { count: rows.length }), 'success');
        }
        catch (e) {
            addToast(e.message || t('failed'), 'error');
        }
        finally {
            exportingRef.current = false;
            setExporting(false);
        }
    }
    const count = status => (data?.workload || []).filter(r => r.status === status).reduce((sum, r) => sum + r.count, 0);
    const columns = [
        { key: 'request', header: t('request'), primary: true, render: r => <><strong className={s.code}>{reference(r)}</strong><p className={s.muted}>{t(`type_${r.type}`)}</p></> },
        { key: 'applicant', header: t('applicant'), render: r => <><strong>{r.displayName}</strong><p className={s.muted}>{r.email}</p>{r.heldAt && <span className={`${s.badge} ${s.danger}`}>{t('held')}</span>}{r.openDisputes > 0 && <span className={`${s.badge} ${s.warning}`}>{t('disputes', { count: r.openDisputes })}</span>}</> },
        { key: 'bank', header: t('destination'), render: r => <>{account(r).method}<p className={s.code}>{account(r).number || r.accountInfo || '—'}</p><p className={s.muted}>{account(r).holder}</p></> },
        { key: 'amount', header: t('transfer'), align: 'right', render: r => <><strong className={s.money}>{fmt(r.transferAmount)}</strong><p className={s.muted}>{t('debit')}: {fmt(r.amount)}</p>{r.fee > 0 && <p className={s.muted}>{t('fee')}: {fmt(r.fee)}</p>}</> },
        { key: 'status', header: t('status'), mobileHeader: true, render: r => <span className={`${s.badge} ${s[r.status] || ''}`}>{t(`status_${r.status}`)}</span> },
        { key: 'date', header: t('requested'), render: r => <span className={s.muted}>{date(r.requestedAt)} WIB</span> },
        { key: 'actions', header: t('actions'), mobileFullWidth: true, render: r => <button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading || !!opening} onClick={() => open(r)}>{opening === r.id ? t('loading') : t('details')}<ArrowUpRight size={14}/></button> },
    ];
    return <div className={s.root}>
    <header className={s.header}><div><span className={s.eyebrow}><Wallet size={14}/>{t('eyebrow')}</span><h1>{t('title')}</h1><p className={s.subtitle}>{t('subtitle')}</p></div><div className={s.actions}><Link className="btn btn-secondary btn-sm" href="/admin/sales">{t('salesLink')}<ArrowUpRight size={14}/></Link><button type="button" className="btn btn-secondary btn-sm" disabled={loading || busy} onClick={load}><RefreshCw size={15} className={loading ? 'spin' : ''}/>{t('refresh')}</button></div></header>
    {error ? <div className={s.notice} role="alert"><ShieldAlert size={20}/><div><strong>{t('loadError')}</strong><p>{error}</p><button className="btn btn-secondary btn-sm" type="button" onClick={load}>{t('retry')}</button></div></div> : loading && !data ? <div className={s.loading} role="status">{t('loading')}</div> : data && <>
      {data.finance && <section aria-label={t('periodSummary')}><div className={s.sectionHead}><h2>{t('periodSummary')}</h2><span className={s.muted}>{t(`range_${data.period.range}`)}</span></div><div className={s.stats}>{[['netSales', data.finance.netSales, 'salesHint'], ['recordedFees', data.finance.recordedFees, 'feesHint'], ['paid', data.finance.paid, 'paidHint']].map(([key, value, hint]) => <div className={s.stat} key={key}><span>{t(key)}</span><strong className={s.money}>{fmt(loading ? null : value)}</strong><p>{t(hint)}</p>{key === 'paid' && <small>{t('type_seller')}: {fmt(loading ? null : data.finance.sellerPaid)} · {t('type_wallet')}: {fmt(loading ? null : data.finance.walletPaid)}</small>}</div>)}</div><p className={s.muted}>{t('summaryScope')}</p><details className={s.positions}><summary>{t('positionsTitle')}</summary><div className={s.positionGrid}>{['wallet', 'seller', 'pending'].map(k => <div key={k}><span>{t(`position_${k}`)}</span><strong className={s.money}>{fmt(loading ? null : data.finance.positions[k])}</strong></div>)}</div><p className={s.muted}>{t('positionsHint')}</p></details></section>}
      {data.workload && <section><div className={s.sectionHead}><h2>{t('workloadTitle')}</h2><span className={s.muted}>{t('globalScope')}</span></div><div className={s.workload}>{['PENDING', 'APPROVED', 'PROCESSING', 'FAILED'].map(status => <button type="button" key={status} disabled={busy} onClick={() => choose({ status }, true)}><span className={`${s.dot} ${s[status] || ''}`}/><span>{t(`status_${status}`)}</span><strong>{loading ? '—' : count(status)}</strong><ArrowUpRight size={15}/></button>)}</div></section>}
      {data.permissions.read ? <section className={s.panel}><div className={s.panelHead}><div><h2>{t('queueTitle')}</h2><p className={s.muted}>{t('queueHint')}</p></div><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading || exporting || !data.totals.count} onClick={exportCsv}><ArrowDownToLine size={15}/>{exporting ? t('exporting') : t('export')}</button></div>
        <div className={s.typeTabs} role="group" aria-label={t('type')}>{['all', 'seller', 'wallet'].map(type => <button type="button" key={type} disabled={busy} aria-pressed={filters.type === type} onClick={() => choose({ type })}>{t(`type_${type}`)}</button>)}</div>
        <form className={s.filters} onSubmit={apply}><label className={s.search}>{t('search')}<div><Search size={16}/><input className="form-input" maxLength={100} value={draft.search} onChange={e => setDraft({ ...draft, search: e.target.value })} placeholder={t('searchPlaceholder')} disabled={busy}/></div></label><label>{t('status')}<select className="form-input" value={draft.status} disabled={busy} onChange={e => setDraft({ ...draft, status: e.target.value })}>{STATES.map(x => <option key={x} value={x}>{t(`status_${x}`)}</option>)}</select></label><label>{t('period')}<select className="form-input" value={draft.range} disabled={busy} onChange={e => setDraft({ ...draft, range: e.target.value })}>{RANGES.map(x => <option key={x} value={x}>{t(`range_${x}`)}</option>)}</select></label>{draft.range === 'custom' && <><label>{t('from')}<input type="date" className="form-input" value={draft.from} max={draft.to || undefined} required disabled={busy} onChange={e => setDraft({ ...draft, from: e.target.value })}/></label><label>{t('to')}<input type="date" className="form-input" value={draft.to} min={draft.from || undefined} required disabled={busy} onChange={e => setDraft({ ...draft, to: e.target.value })}/></label></>}<div className={s.actions}><button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{t('apply')}</button><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => choose({}, true)}>{t('reset')}</button></div></form>
        <div className={s.results}><span>{loading ? t('loading') : t('matches', { count: data.totals.count })}</span><span>{t('filteredAmount')}: <strong className={s.money}>{fmt(loading ? null : data.totals.transferAmount)}</strong></span></div><p className={s.scope}>{t('amountScope')}</p>
        {loading ? <div className={s.loading} role="status">{t('loading')}</div> : data.items.length ? <ResponsiveTable data={data.items} columns={columns} rowKey={r => `${r.type}:${r.id}`}/> : <div className={s.empty}><CheckCircle2 size={30}/><strong>{t('empty')}</strong><p>{t('emptyHint')}</p><button type="button" className="btn btn-secondary btn-sm" onClick={() => choose({ status: 'all' }, true)}>{t('showHistory')}</button></div>}
        <div className={s.pagination}><span>{t('page', { page: data.pagination.page, total: data.pagination.totalPages })}</span><div className={s.actions}><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading || data.pagination.page <= 1} onClick={() => setPage(data.pagination.page - 1)} aria-label={t('previous')}><ChevronLeft size={16}/></button><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading || data.pagination.page >= data.pagination.totalPages} onClick={() => setPage(data.pagination.page + 1)} aria-label={t('next')}><ChevronRight size={16}/></button></div></div>
      </section> : <div className={s.notice}>{t('noReadPermission')}</div>}
      <footer className={s.footer}>{loading ? t('loading') : t('snapshot', { at: date(data.snapshotAt) })}<span>{data.provider ? t('providerActive', { provider: data.provider }) : t('manualOnly')}</span></footer>
    </>}
    {dialog && <RequestDialog key={dialog.revision} row={dialog} provider={data?.provider} busy={busy} fmt={fmt} date={date} t={t} onClose={() => { if (!pending.current)
        setDialog(null); }} onSubmit={(action, form) => submit(dialog, action, form)} copy={copy}/>}
  </div>;
}
function RequestDialog({ row: r, provider, busy, fmt, date, t, onClose, onSubmit, copy }) {
    const root = useRef(null), a = account(r);
    const [action, setAction] = useState(''), [form, setForm] = useState({ confirmed: false, disputesChecked: false, note: '', reference: r.disbursementRef || '', outcome: '', bankCode: r.bankCode || r.method?.toUpperCase() || '', accountNumber: a.number, accountHolder: a.holder });
    useEffect(() => { const previous = document.activeElement; root.current?.querySelector('button')?.focus(); return () => previous?.focus?.(); }, []);
    function choose(value) { setAction(value); setForm(v => ({ ...v, confirmed: false, disputesChecked: false, outcome: '', note: '' })); root.current?.scrollTo({ top: 0 }); }
    function trap(e) { if (e.key !== 'Tab')
        return; const n = [...root.current.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(x => x.getClientRects().length); if (e.shiftKey && document.activeElement === n[0]) {
        e.preventDefault();
        n.at(-1)?.focus();
    }
    else if (!e.shiftKey && document.activeElement === n.at(-1)) {
        e.preventDefault();
        n[0]?.focus();
    } }
    const update = key => e => setForm(v => ({ ...v, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    const rejectingClaimedWallet = action === 'reject' && r.type === 'wallet' && r.status === 'PROCESSING';
    const needReference = action === 'paid' || action === 'reconcile' || rejectingClaimedWallet, needNote = action === 'reject' || action === 'reconcile';
    const showDisputes = r.openDisputes > 0 && ['approve', 'claim', 'auto'].includes(action);
    const ready = form.confirmed && (!needReference || form.reference.trim().length >= 3) && (!needNote || form.note.trim().length >= (action === 'reconcile' || rejectingClaimedWallet ? 10 : 5)) && (!showDisputes || form.disputesChecked) && (action !== 'reconcile' || !!form.outcome);
    return <div className={s.overlay}><EscapeToClose onClose={busy ? null : onClose}/><section className={s.dialog} ref={root} role="dialog" aria-modal="true" aria-labelledby="finance-request-title" onKeyDown={trap}>
    <header className={s.dialogHeader}><div><span className={s.eyebrow}>{t(`type_${r.type}`)} · {reference(r)}</span><h2 id="finance-request-title">{action ? t(`action_${action}`) : t('requestDetails')}</h2><p className={s.muted}>{r.displayName} · {r.email}</p></div><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={onClose} aria-label={t('close')}><X size={18}/></button></header>
    <div className={s.transferCard}><span>{t('transfer')}</span><strong className={s.money}>{fmt(r.transferAmount)}</strong><span className={`${s.badge} ${s[r.status] || ''}`}>{t(`status_${r.status}`)}</span><p>{t(r.type === 'wallet' ? 'walletSource' : r.status === 'PROCESSING' ? 'sellerProcessingSource' : 'sellerSource')}</p></div>
    <div className={s.detailGrid}><div><span>{t('destination')}</span><strong>{a.method}</strong><div className={s.bankNumber}><span className={s.code}>{a.number || r.accountInfo || '—'}</span><button className="btn btn-ghost btn-sm" type="button" aria-label={t('copyAccount')} onClick={() => copy(a.number || r.accountInfo || '')}><Copy size={15}/></button></div><p>{a.holder || r.accountInfo}</p></div><dl><dt>{t('debit')}</dt><dd>{fmt(r.amount)}</dd><dt>{t('fee')}</dt><dd>{fmt(r.fee)}</dd><dt>{t('requested')}</dt><dd>{date(r.requestedAt)} WIB</dd>{r.processedAt && <><dt>{t('processed')}</dt><dd>{date(r.processedAt)} WIB</dd></>}{r.sellerBalance != null && ['PENDING', 'APPROVED', 'FAILED'].includes(r.status) && <><dt>{t('availableForRequest')}</dt><dd>{fmt(r.availableForRequest)}</dd></>}</dl></div>
    {r.roundingAdjustment !== 0 && <p className={s.notice}>{t('rounding', { amount: fmt(r.roundingAdjustment) })}</p>}
    {r.heldAt && <div className={s.notice}><ShieldAlert size={18}/><div><strong>{t('held')}</strong><p>{r.holdReason || t('heldHint')}</p></div></div>}
    {r.openDisputes > 0 && <div className={s.notice}>{t('disputesHint', { count: r.openDisputes })}</div>}
    {r.sellerBalance != null && r.status !== 'PROCESSING' && ['PENDING', 'APPROVED', 'FAILED'].includes(r.status) && r.availableForRequest < r.amount && <div className={s.notice}>{t('insufficient')}</div>}
    {r.disbursementProvider && <p className={s.muted}>{t('provider')}: {r.disbursementProvider} · {t('providerRef')}: <span className={s.code}>{r.disbursementRef || t('awaitingRef')}</span></p>}
    {r.status === 'PROCESSING' && <div className={s.notice}>{t(r.disbursementProvider === 'manual' || r.type === 'wallet' ? 'manualProcessingHint' : 'providerProcessingHint')}</div>}
    {r.adminNote && <p className={s.previousNote}><strong>{t('previousNote')}</strong><br />{r.adminNote}</p>}
    {action ? <form onSubmit={e => { e.preventDefault(); if (ready && !busy)
            onSubmit(action, form); }}>
      <div className={s.actionNotice}>{t(`impact_${action}_${r.type}`)}</div><div className={s.formGrid}>
        {action === 'auto' && <>{[['bankCode', 'bankCode'], ['accountNumber', 'account'], ['accountHolder', 'holder']].map(([key, label]) => <label key={key}>{t(label)}<input className="form-input" required minLength={key === 'accountNumber' ? 3 : 2} maxLength={key === 'bankCode' ? 20 : key === 'accountNumber' ? 50 : 120} value={form[key]} onChange={update(key)} disabled={busy}/></label>)}<p className={`${s.muted} ${s.full}`}>{t('autoProviderHint', { provider })}</p></>}
        {action === 'reconcile' && <label className={s.full}>{t('outcome')}<select className="form-input" required value={form.outcome} onChange={update('outcome')} disabled={busy}><option value="">{t('chooseOutcome')}</option><option value="paid">{t('outcomePaid')}</option><option value="failed">{t('outcomeFailed')}</option></select></label>}
        {needReference && <label className={s.full}>{t('paymentReference')}<input className="form-input" minLength={3} maxLength={200} required value={form.reference} onChange={update('reference')} disabled={busy}/></label>}
        <label className={s.full}>{t(needNote ? 'requiredNote' : 'optionalNote')}<textarea className="form-input" minLength={needNote ? action === 'reconcile' || rejectingClaimedWallet ? 10 : 5 : undefined} maxLength={350} required={needNote} value={form.note} onChange={update('note')} disabled={busy}/></label>
        {showDisputes && <label className={`${s.check} ${s.full}`}><input type="checkbox" required checked={form.disputesChecked} disabled={busy} onChange={update('disputesChecked')}/>{t('disputesChecked')}</label>}
        <label className={`${s.check} ${s.full}`}><input type="checkbox" required checked={form.confirmed} disabled={busy} onChange={update('confirmed')}/>{t(rejectingClaimedWallet ? 'noTransferChecked' : action === 'paid' || action === 'reconcile' ? 'paymentChecked' : action === 'auto' ? 'autoChecked' : 'detailsChecked')}</label>
      </div><div className={s.dialogActions}><button className="btn btn-secondary btn-sm" type="button" disabled={busy} onClick={() => choose('')}>{t('back')}</button><button className={`btn ${action === 'reject' ? s.rejectButton : 'btn-primary'} btn-sm`} type="submit" disabled={busy || !ready}>{busy ? t('saving') : t(`confirm_${action}`)}</button></div>
    </form> : <div className={s.dialogActions}>{r.actions.filter(x => x !== 'auto' || provider).map(x => <button className={`btn ${x === 'reject' ? s.rejectButton : ['claim', 'reconcile', 'paid'].includes(x) ? 'btn-primary' : 'btn-secondary'} btn-sm`} type="button" key={x} disabled={busy} onClick={() => choose(x)}>{t(`action_${x}`)}</button>)}{!r.actions.length && <span className={s.muted}>{t('noActions')}</span>}</div>}
    <details className={s.history}><summary>{t('history', { count: r.adminAudit.events.length })}</summary>{r.adminAudit.events.length ? <ol>{[...r.adminAudit.events].reverse().map((event, index) => <li key={index}><strong>{t(`status_${event.to}`)}</strong><span>{date(event.at)} WIB · {event.actorName || event.actorId || t('system')}</span>{event.reference && <span>{t('paymentReference')}: {event.reference}</span>}{event.note && <p>{event.note}</p>}</li>)}</ol> : <p>{t('legacyHistory')}</p>}</details>
  </section></div>;
}
