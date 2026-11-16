'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { RefreshCw, Upload, Plus, X, Search, Download } from 'lucide-react';
import { api } from '../lib/api';
import { invoiceConversion, invoiceConversionPatch } from '../lib/hetznerInvoiceConversion';
import { useToast } from './Toast';
import EscapeToClose from './EscapeToClose';
import HetznerServerProfitPanel from './HetznerServerProfitPanel';
import s from './hetznerAccounting.module.css';
const cats = ['business', 'businessPostCancel', 'preAdoption', 'postRelease', 'personal', 'unresolved'];
const rp = n => n == null ? '—' : 'Rp ' + Number(n).toLocaleString('id-ID');
const native = (n, c) => `${c} ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;
const previousMonth = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7); };
export default function HetznerInvoicesPanel({ accounts = [], auditOnly = false }) {
    const t = useTranslations('hetznerBilling'), locale = useLocale(), { addToast } = useToast();
    const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(false), [ready, setReady] = useState(false);
    const [filters, setFilters] = useState({ from: '', to: '' }), [draft, setDraft] = useState({ from: '', to: '' }), [costed, setCosted] = useState(false), [showArchived, setShowArchived] = useState(false), [busy, setBusy] = useState(false), [form, setForm] = useState(null);
    const [csvForm, setCsvForm] = useState(null), [preview, setPreview] = useState(null), [edit, setEdit] = useState(null);
    const sequence = useRef(0), pending = useRef(false);
    const date = value => value ? new Date(value).toLocaleDateString(locale === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '—';
    useEffect(() => {
        const timer = setTimeout(() => {
            let f = { from: auditOnly ? previousMonth() : '', to: auditOnly ? previousMonth() : '' };
            try {
                const x = JSON.parse(localStorage.getItem('hetznerReconFilters') || '{}');
                if (/^\d{4}-(0[1-9]|1[0-2])$/.test(x.from) && /^\d{4}-(0[1-9]|1[0-2])$/.test(x.to) && x.from <= x.to)
                    f = { from: x.from, to: x.to };
                setCosted(x.onlyCosted === true);
            }
            catch { }
            setFilters(f);
            setDraft(f);
            setReady(true);
        }, 0);
        return () => clearTimeout(timer);
    }, [auditOnly]);
    const load = useCallback(async () => {
        const n = ++sequence.current;
        setLoading(true);
        setError(false);
        try {
            const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
            const r = await api.get(`/api/admin/hetzner/invoices/report?${q}`);
            if (n !== sequence.current)
                return;
            setData(r);
            setDraft(d => d.from && d.to ? d : { from: r.fromMonth, to: r.toMonth });
        }
        catch {
            if (n === sequence.current) {
                setError(true);
                setData(null);
            }
        }
        finally {
            if (n === sequence.current)
                setLoading(false);
        }
    }, [filters]);
    const invalidate = useCallback(() => { sequence.current++; }, []);
    useEffect(() => {
        if (!ready)
            return;
        const timer = setTimeout(load, 0);
        return () => { clearTimeout(timer); invalidate(); };
    }, [ready, load, invalidate]);
    function apply(e) {
        e.preventDefault();
        if (!draft.from || !draft.to || draft.from > draft.to) {
            addToast(t('invalidRange'), 'error');
            return;
        }
        setFilters({ ...draft });
        try {
            localStorage.setItem('hetznerReconFilters', JSON.stringify({ ...draft, onlyCosted: costed }));
        }
        catch { }
    }
    async function mutate(fn) {
        if (pending.current)
            return;
        pending.current = true;
        setBusy(true);
        try {
            await fn();
        }
        catch (e) {
            addToast(e.message || t('requestFailed'), 'error');
        }
        finally {
            pending.current = false;
            setBusy(false);
        }
    }
    const changed = () => { setForm(null); setCsvForm(null); setPreview(null); setEdit(null); load(); };
    const openCsv = () => { setForm(null); setCsvForm({ accountId: accounts[0]?.id || '', invoiceNumber: '', invoiceDate: '', file: null, reason: '' }); setPreview(null); };
    const openManual = () => { setCsvForm(null); setForm({ accountId: accounts[0]?.id || '', invoiceNumber: '', currency: accounts[0]?.currency || 'USD', invoiceDate: '', billingMonth: data?.toMonth || previousMonth(), totalNative: '', fxRateIdr: '', feePercent: '' }); };
    function csvBody() {
        const body = new FormData();
        body.append('file', csvForm.file);
        for (const k of ['accountId', 'invoiceNumber', 'invoiceDate', 'reason'])
            if (csvForm[k])
                body.append(k, csvForm[k]);
        return body;
    }
    function chooseCsv(patch) { setCsvForm(f => ({ ...f, ...patch })); setPreview(null); }
    async function previewCsv(e) {
        e.preventDefault();
        if (!csvForm.file || csvForm.file.size > 6 * 1024 * 1024) {
            addToast(t('fileRequired'), 'error');
            return;
        }
        await mutate(async () => setPreview(await api.post('/api/admin/hetzner/invoices/preview-csv', csvBody())));
    }
    async function importCsv() {
        await mutate(async () => {
            const body = csvBody();
            body.append('previewHash', preview.hash);
            if (preview.existing)
                body.append('expectedRevision', preview.existing.revision);
            const r = await api.post('/api/admin/hetzner/invoices/import-csv', body);
            addToast(t(r.unchanged ? 'unchanged' : 'imported'), 'success');
            changed();
        });
    }
    async function manual(e) {
        e.preventDefault();
        await mutate(async () => {
            const body = { ...form };
            if (!body.fxRateIdr)
                delete body.fxRateIdr;
            if (!body.feePercent)
                delete body.feePercent;
            await api.post('/api/admin/hetzner/invoices', body);
            addToast(t('saved'), 'success');
            changed();
        });
    }
    async function exportCsv() {
        await mutate(async () => {
            const rows = [['month', 'account', 'serviceLabel', 'currency', 'gross', 'refund', 'businessCost', data.reconciliation.totals.complete ? 'grossProfit' : 'grossProfitProvisional', 'knownFee', data.reconciliation.totals.complete ? 'provisionalNet' : 'provisionalNetIncomplete', 'verifiedNet', 'status'].map(k => t(k)), ...(data.reconciliation.rows || []).map(r => [r.month, r.accountLabel, t(`service.${r.service}`), r.currency, r.revenueIdr, r.refundIdr, r.nodekptCostIdr, r.grossProfitIdr, r.knownCardFeeIdr, r.provisionalNetIdr, r.netIdr, r.reasons.join('|')])];
            const cell = x => {
                if (typeof x === 'number')
                    return String(x);
                const v = String(x ?? '');
                return '"' + (/^[\s]*[=+\-@]/.test(v) ? "'" + v : v).replaceAll('"', '""') + '"';
            };
            const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = `nodekpt-hetzner-${data.fromMonth}-${data.toMonth}.csv`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
    }
    const totals = data?.reconciliation.totals, rows = (data?.reconciliation.rows || []).filter(r => !costed || r.hasCost);
    return <div className={s.root}>
  {!auditOnly && <HetznerServerProfitPanel accounts={accounts}/>}
  <div className={s.header}><div><h2>{t(auditOnly ? 'auditTitle' : 'title')}</h2><p className={s.hint}>{t('intro')}</p></div>{!auditOnly && <div className={s.actions}><button className="btn btn-secondary btn-sm" onClick={exportCsv} disabled={!data || loading || busy}><Download size={14}/>CSV</button><button className="btn btn-secondary btn-sm" onClick={openManual} disabled={busy || !accounts.length}><Plus size={14}/>{t('manual')}</button><button className="btn btn-primary btn-sm" onClick={openCsv} disabled={busy || !accounts.length}><Upload size={14}/>{t('upload')}</button></div>}</div>
  <form className={s.filters} onSubmit={apply}><label className={s.field}>{t('usageFrom')}<input type="month" className="form-input" value={draft.from} max={draft.to || undefined} required onChange={e => setDraft({ ...draft, from: e.target.value })}/></label><label className={s.field}>{t('usageTo')}<input type="month" className="form-input" value={draft.to} min={draft.from || undefined} required onChange={e => setDraft({ ...draft, to: e.target.value })}/></label><button className="btn btn-primary btn-sm" type="submit" disabled={busy}>{t('apply')}</button><button className="btn btn-secondary btn-sm" type="button" onClick={load} disabled={loading || busy} aria-label={t('refresh')}><RefreshCw size={14} className={loading ? 'spin' : ''}/></button></form>
  {csvForm && <section className={s.panel}><div className={s.panelTitle}>{t('upload')}</div><div className={s.content}><p className={s.hint}>{t('importHint')}</p><form className={s.formGrid} onSubmit={previewCsv}><label className={s.field}>{t('account')}<select className="form-input" required disabled={busy} value={csvForm.accountId} onChange={e => chooseCsv({ accountId: e.target.value })}>{accounts.map(a => <option key={a.id} value={a.id}>{a.label} ({a.currency})</option>)}</select></label><label className={s.field}>{t('invoiceNo')}<input className="form-input" required maxLength={100} value={csvForm.invoiceNumber} disabled={busy} onChange={e => chooseCsv({ invoiceNumber: e.target.value })}/></label><label className={s.field}>{t('invoiceDate')}<input className="form-input" type="date" value={csvForm.invoiceDate} disabled={busy} onChange={e => chooseCsv({ invoiceDate: e.target.value })}/></label><label className={`${s.field} ${s.full}`}>{t('file')}<input type="file" accept=".csv,text/csv" required disabled={busy} onChange={e => chooseCsv({ file: e.target.files?.[0] || null })}/></label><div className={`${s.actions} ${s.full}`}><button className="btn btn-secondary btn-sm" type="button" disabled={busy} onClick={() => { setCsvForm(null); setPreview(null); }}>{t('close')}</button><button className="btn btn-primary btn-sm" disabled={busy}><Search size={14}/>{t('preview')}</button></div></form>
    {preview && <div className={s.preview}><strong>{native(preview.totalNative, preview.currency)}</strong><div>{t('previewDetails', { lines: preview.lineCount, matched: preview.matchedServers, servers: preview.serverCount })}</div><div>{t('months')}: {preview.months.join(', ')}</div>{preview.existing && <p>{t(preview.existing.identical ? 'identicalHint' : 'replaceHint')}</p>}{preview.existing && !preview.existing.identical && <label className={s.field}>{t('correctionReason')}<textarea className="form-input" value={csvForm.reason} disabled={busy} maxLength={1000} onChange={e => setCsvForm({ ...csvForm, reason: e.target.value })}/></label>}<div className={s.actions}><button type="button" className="btn btn-primary btn-sm" disabled={busy || !!preview.existing && !preview.existing.identical && csvForm.reason.trim().length < 5} onClick={importCsv}>{busy ? t('saving') : t('confirmImport')}</button></div></div>}
   </div></section>}
  {form && <section className={s.panel}><div className={s.panelTitle}>{t('manual')}</div><form className={`${s.formGrid} ${s.content}`} onSubmit={manual}><label className={s.field}>{t('account')}<select className="form-input" required value={form.accountId} disabled={busy} onChange={e => { const a = accounts.find(a => a.id === e.target.value); setForm({ ...form, accountId: a.id, currency: a.currency }); }}>{accounts.map(a => <option key={a.id} value={a.id}>{a.label} ({a.currency})</option>)}</select></label>{[['invoiceNumber', 'invoiceNo', 'text'], ['invoiceDate', 'invoiceDate', 'date'], ['billingMonth', 'month', 'month'], ['totalNative', 'nativeAmount', 'number'], ['fxRateIdr', 'fxRate', 'number'], ['feePercent', 'feePercent', 'number']].map(([key, label, type]) => <label className={s.field} key={key}>{t(label)}{key === 'totalNative' && ` (${form.currency})`}<input className="form-input" type={type} required={['invoiceNumber', 'billingMonth', 'totalNative'].includes(key)} step={key === 'fxRateIdr' ? '0.0001' : '0.01'} min={type === 'number' ? 0 : undefined} value={form[key]} disabled={busy} onChange={e => setForm({ ...form, [key]: e.target.value })}/></label>)}<p className={`${s.hint} ${s.full}`}>{t('manualHint')}</p><div className={`${s.actions} ${s.full}`}><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setForm(null)}>{t('close')}</button><button className="btn btn-primary btn-sm" disabled={busy}>{t('save')}</button></div></form></section>}
  {error ? <div className={s.notice} role="alert">{t('loadFailed')} <button className="btn btn-secondary btn-sm" onClick={load}>{t('retry')}</button></div> : loading ? <div className={s.empty} role="status">{t('loading')}</div> : data && <>
   {!totals.complete && <div className={s.notice}><strong>{t('notFinal')}</strong><p>{t('provisionalHint')}</p><p>{t('notFinalHint', { uncovered: rp(totals.uncoveredRevenueIdr), fees: totals.missingFeeRows, reviews: totals.reviewRows })}</p></div>}
   {!auditOnly && <><FinanceSummary data={data} t={t}/>
   <section className={s.panel}><div className={s.panelTitle}><span>{t('accountMonth')}</span><label className={s.check}><input type="checkbox" checked={costed} onChange={e => setCosted(e.target.checked)}/>{t('costedOnly')}</label></div><div className={s.scroll}><table className={s.table}><thead><tr>{['month', 'account', 'gross', 'businessCost', 'paymentFee', 'net', 'status'].map(k => <th key={k}>{t(k)}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.accountKey + r.month}><td className={s.code}>{r.month}</td><td>{r.accountLabel}<p className={s.hint}>{t(`service.${r.service || 'hetzner'}`)} · {r.currency} · {r.hours} {t('hours')}</p></td><td className={s.amount}>{rp(r.revenueIdr)}{r.uncoveredRevenueIdr > 0 && <p className={s.hint}>{t('uncoveredShort', { amount: rp(r.uncoveredRevenueIdr) })}</p>}</td><td className={s.amount}>{r.hasCost ? rp(r.nodekptCostIdr) : t('noInvoice')}</td><td className={s.amount}>{rp(r.cardFeeIdr)}</td><td className={s.amount}>{rp(r.netIdr)}{r.estimatedNetIdr != null && r.netIdr == null && <p className={s.hint}>{t('estimate', { amount: rp(r.estimatedNetIdr) })}</p>}</td><td><div className={s.reasons}>{r.complete ? <span className={`${s.badge} ${s.success}`}>Konversi / fee dikonfirmasi</span> : r.reasons.map(reason => <span className={`${s.badge} ${s.warning}`} key={reason}>{t(`reason.${reason}`)}</span>)}</div></td></tr>)}</tbody></table></div>{!rows.length && <div className={s.empty}>{t('noRows')}</div>}<p className={s.caption}>{t('tableScope')}</p></section></>}
   {auditOnly ? <AuditTable data={data} t={t}/> : <details className={s.panel}><summary className={s.panelTitle}>{t('auditDetails')}</summary><AuditTable data={data} t={t}/></details>}
   <HistoricalReview data={data} t={t} date={date}/>
   {!auditOnly && <HetznerDrift t={t} onError={message => addToast(message, 'error')}/>}
  </>}
  {data && <section className={s.panel}><div className={s.panelTitle}><span>{t('invoiceList', { count: data.invoices.length })}</span><label className={s.check}><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)}/>{t('showArchived')}</label></div><div className={s.scroll}><table className={s.table}><thead><tr>{['invoiceNo', 'account', 'invoiceDate', 'nativeAmount', 'wholeInvoice', 'usagePeriod', 'matching', 'actions'].map(k => <th key={k}>{t(k)}</th>)}</tr></thead><tbody>{[...data.invoices, ...(showArchived ? data.archivedInvoices || [] : [])].map(i => <tr key={i.id}><td><span className={s.code}>{i.invoiceNumber}</span><p className={s.hint}>{i.source} · {t(i.status === 'voided' ? 'status_voided' : i.status === 'settled' ? 'paidStatus' : i.status === 'open' ? 'openStatus' : 'unknownStatus')}</p></td><td>{i.accountLabel}<p className={s.hint}>{i.currency}</p></td><td>{date(i.invoiceDate)}</td><td className={s.amount}>{native(i.totalNative, i.currency)}</td><td className={s.amount}>{rp(i.totalIdr)}<p className={s.hint}>{t('inRange', { amount: rp(i.inRangeIdr) })}</p></td><td className={s.code}>{i.periodStart ? String(i.periodStart).slice(0, 10) : i.billingMonth}<br />{i.periodEnd ? String(i.periodEnd).slice(0, 10) : ''}</td><td><div className={s.hint}>{t('matchingLines', { matched: i.metrics.matchedLines, total: i.metrics.lineCount })}</div><div className={s.hint}>{t('matchingServers', { matched: i.metrics.matchedServers, total: i.metrics.distinctServers })}</div><span className={`${s.badge} ${i.metrics.matchedAmountPct === 100 ? s.success : s.warning}`}>{t('matchingAmount', { pct: i.metrics.matchedAmountPct ?? '—' })}</span><p><span className={`${s.badge} ${i.accounting.fxBasis === 'CONFIRMED' && i.accounting.feeBasis === 'CONFIRMED' ? s.success : s.warning}`}>{t(i.accounting.fxBasis === 'CONFIRMED' && i.accounting.feeBasis === 'CONFIRMED' ? 'verified' : 'costProvisional')}</span></p>{i.metrics.precisionRecovered && <p className={s.hint}>{t('recovered')}</p>}</td><td><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setEdit(i)}>{t('review')}</button></td></tr>)}</tbody></table></div>{!data.invoices.length && <div className={s.empty}>{t('noInvoices')}</div>}<p className={s.caption}>{t('periodHint')} · {t('snapshot', { at: date(data.snapshotAt) })}</p></section>}
  {edit && <InvoiceCorrection key={edit.id} invoice={edit} audit={data.audit.rows.filter(r => r.invoiceId === edit.id)} busy={busy} onClose={() => {
                if (!busy)
                    setEdit(null);
            }} onSave={patch => mutate(async () => { await api.put(`/api/admin/hetzner/invoices/${edit.id}`, patch); addToast(t('saved'), 'success'); changed(); })} t={t}/>}
 </div>;
}
function resourceLabel(row, t) {
    if (row.resourceType === 'cloud-ip') return `Cloud IP #${row.resourceId || '—'}`;
    if (row.resourceType === 'cloud-server') return `Cloud #${row.resourceId || row.serverNo}`;
    return row.serverNo ? `Robot #${row.serverNo}` : t('accountLevel');
}
function FinanceSummary({ data, t }) {
    const a = data.reconciliation.totals;
    const provisional = true; // Invoice-basis totals do not prove all material server costs.
    const noKnownCost = data.reconciliation.rows.length > 0 && data.reconciliation.rows.every(r => !r.hasCost || r.nodekptCostIdr == null);
    const cards = [
        ['gross', a.revenueIdr, 'income', 'ledgerStatus', t('revenueBreakdown', { robot: rp(data.reconciliation.byService.hetzner.revenueIdr), cloud: rp(data.reconciliation.byService.hetznerCloud.revenueIdr) })],
        ['supplierTotal', a.fullCostIdr, 'expense', 'invoiceBasis', t('supplierTotalHint')],
        ['businessCost', noKnownCost ? null : a.nodekptCostIdr, 'expense', provisional ? 'costProvisional' : 'verified', t('knownCostHint')],
        ['refund', a.refundIdr, 'expense', 'ledgerStatus', t('refundHint')],
        [provisional ? 'grossProfitProvisional' : 'grossProfit', a.grossProfitIdr, provisional ? 'pending' : a.grossProfitIdr < 0 ? 'negative' : 'positive', provisional ? 'partialStatus' : 'verified', t('grossFormula')],
        [provisional ? 'provisionalNetIncomplete' : 'provisionalNet', a.provisionalNetIdr, provisional ? 'pending' : a.provisionalNetIdr < 0 ? 'negative' : 'positive', provisional ? 'partialStatus' : 'verified', t('netFormula', { overhead: rp(a.overheadIdr) })],
        ['knownFee', a.knownCardFeeIdr, 'expense', a.estimatedCardFeeIdr || a.missingFeeRows ? 'costProvisional' : 'verified', t('feeBreakdown', { verified: rp(a.verifiedCardFeeIdr), estimate: rp(a.estimatedCardFeeIdr), count: a.missingFeeRows })],
        ['uncovered', a.uncoveredRevenueIdr, a.uncoveredRevenueIdr ? 'pending' : 'income', a.uncoveredRevenueIdr ? 'reviewStatus' : 'ledgerStatus', t('uncoveredHint')],
        ['verifiedNet', a.netIdr, a.netIdr == null ? 'pending' : a.netIdr < 0 ? 'negative' : 'positive', a.netIdr == null ? 'partialStatus' : 'verified', t('verifiedScope')],
    ];
    return <>
        <p className={s.notice}>Rekonsiliasi bulanan berikut memakai biaya invoice dan cakupan yang tercatat. Konfirmasi kurs/fee atau alokasi 100% belum membuktikan seluruh biaya material. Gunakan hasil per server di atas untuk status final dan ranking.</p>
        <div className={s.stats}>{cards.map(([label, amount, tone, status, hint]) => <div className={`${s.stat} ${s[tone]}`} key={label}>
            <div className={s.label}>{label === 'verifiedNet' ? 'Hasil basis invoice (belum final)' : t(label)}</div><div className={s.value}>{amount == null && ['verifiedNet', 'businessCost'].includes(label) ? t('notAvailable') : rp(amount)}</div>
            <span className={s.badge}>{status === 'verified' ? 'Konversi / fee dikonfirmasi' : t(status)}</span><p className={s.hint}>{hint}</p>
        </div>)}</div>
        <section className={s.panel}><div className={s.panelTitle}>{t('controlTitle')}<span className={`${s.badge} ${a.allocationDifferenceIdr === 0 ? s.success : s.warning}`}>{t(a.allocationDifferenceIdr === 0 ? 'controlBalanced' : 'reviewStatus')}</span></div>
            <div className={s.content}><p className={s.hint}>{t('controlHint')}</p><div className={s.control}>
                {['business','businessPostCancel','preAdoption','postRelease','personal','unresolved'].map(k => <div key={k}><span>{t(`category.${k}`)}</span><strong className={['unresolved','postRelease','preAdoption'].includes(k) && a.categories[k] ? s.error : ''}>{rp(a.categories[k])}</strong></div>)}
                <div><span>{t('supplierTotal')}</span><strong>{rp(a.fullCostIdr)}</strong></div>
                <div><span>{t('controlDifference')}</span><strong>{rp(a.allocationDifferenceIdr)}</strong></div>
            </div><p className={s.hint}>{t('scopeHint')}</p></div>
        </section>
    </>;
}
function AuditTable({ data, t }) {
    return <section className={s.panel}><div className={s.panelTitle}>{t('allocationTitle')}<span className={s.hint}>{data.fromMonth} → {data.toMonth}</span></div><div className={s.content}><p className={s.hint}>{t('allocationHint')}</p><div className={s.stats}>{cats.map(k => <div className={s.stat} key={k}><div className={s.label}>{t(`category.${k}`)}</div><div className={s.value}>{rp(data.audit.totals[k])}</div></div>)}</div><p className={s.hint}>{t('postReleaseHint')}</p></div><div className={s.scroll}><table className={s.table}><thead><tr>{['account', 'server', 'gross', ...cats, 'status'].map(k => <th key={k}>{cats.includes(k) ? t(`category.${k}`) : t(k)}</th>)}</tr></thead><tbody>{data.audit.rows.map((r, i) => <tr key={`${r.invoiceId}-${r.serverNo}-${i}`}><td>{r.accountLabel}<p className={s.code}>{r.invoiceNumber}</p></td><td><span className={s.code}>{resourceLabel(r, t)}</span><p className={s.hint}>{r.orderNumber || r.ip || ''} · {t(`service.${r.service || 'hetzner'}`)}</p></td><td className={s.amount}>{rp(r.revenueIdr)}</td>{cats.map(k => <td className={s.amount} key={k}>{rp(r.categories[k])}</td>)}<td>{r.categories.unresolved !== 0 || r.categories.postRelease !== 0 || r.categories.preAdoption !== 0 ? <span className={`${s.badge} ${s.warning}`}>{t('reason.ALLOCATION_REVIEW')}</span> : r.approximate ? <span className={`${s.badge} ${s.warning}`}>{t('dateEstimate')}</span> : <span className={s.badge}>{t('allocated')}</span>}</td></tr>)}</tbody></table></div>{!data.audit.rows.length && <div className={s.empty}>{t('noInvoices')}</div>}<p className={s.caption}>{t('auditRevenueHint')}</p></section>;
}
function HistoricalReview({ data, t, date }) {
    const l = data.leak;
    return <section className={s.panel}><div className={s.panelTitle}>{t('historicalReview')}<span className={s.hint}>{data.fromMonth} → {data.toMonth}</span></div><div className={s.content}><p className={s.hint}>{t('historicalHint')}</p><div className={s.stats}>{[['suspectedLeak', l.totals.leakServers, l.totals.leakIdr], ['postReleaseReview', l.totals.postReleaseServers, l.totals.postReleaseIdr], ['unmatchedServers', l.totals.orphanServers, l.totals.orphanIdr]].map(([label, count, amount]) => <div className={s.stat} key={label}><div className={s.label}>{label === 'verifiedNet' ? 'Hasil basis invoice (belum final)' : t(label)}</div><div className={s.value}>{count}</div><p className={s.hint}>{rp(amount)}</p></div>)}</div></div>{l.leaks.length > 0 && <div className={s.scroll}><table className={s.table}><thead><tr>{['server', 'account', 'releasedAt', 'billedUntil', 'classification', 'businessCost'].map(k => <th key={k}>{t(k)}</th>)}</tr></thead><tbody>{l.leaks.map((x, index) => <tr key={`${x.accountId}-${x.serverNumber}-${index}`}><td className={s.code}>{x.orderNumber || `#${x.serverNumber}`}</td><td>{x.accountLabel}</td><td>{date(x.cancelledAt)}</td><td>{date(x.billedUntil)}</td><td>{t(x.classification === 'POST_RELEASE_REVIEW' ? 'postReleaseReview' : 'suspectedLeak')}{x.approximate && <p className={s.hint}>{t('dateEstimate')}</p>}</td><td className={s.amount}>{rp(x.leakIdr)}</td></tr>)}</tbody></table></div>}{l.orphans.length > 0 && <details className={s.content}><summary className={s.history}>{t('unmatchedDetails')}</summary><div className={s.scroll}><table className={s.table}><thead><tr>{['account', 'server', 'businessCost'].map(k => <th key={k}>{t(k)}</th>)}</tr></thead><tbody>{l.orphans.map((x, index) => <tr key={`${x.accountId}-${x.serverNumber}-${index}`}><td>{x.accountLabel}</td><td className={s.code}>{x.serverNumber ? `#${x.serverNumber}` : t('accountLevel')}</td><td className={s.amount}>{rp(x.idr)}</td></tr>)}</tbody></table></div></details>}</section>;
}
function InvoiceCorrection({ invoice: i, audit, busy, onClose, onSave, t }) {
    const root = useRef(null);
    const initial = { fxRateIdr: String(i.fxRateIdr ?? ''), totalIdr: String(i.totalIdr ?? ''), feeMode: i.accounting.feeIdr != null ? 'amount' : i.accounting.feePercent != null ? 'percent' : 'unknown', feeIdr: String(i.accounting.feeIdr ?? ''), feePercent: String(i.accounting.feePercent ?? ''), reference: i.accounting.settlementReference || '', verified: i.accounting.fxBasis === 'CONFIRMED' && i.accounting.feeBasis === 'CONFIRMED', status: i.status, manualAllocation: i.accounting.manualAllocation, coverageConfirmed: i.accounting.coverageConfirmed };
    const [v, setV] = useState({ ...initial, reason: '', allocations: i.allocations || {} });
    const [conversionField, setConversionField] = useState(null);
    const conversionPatch = invoiceConversionPatch(i.totalNative, conversionField, v[conversionField], initial[conversionField]);
    useEffect(() => { const prior = document.activeElement; root.current?.querySelector('button')?.focus(); return () => prior?.focus?.(); }, []);
    function changeConversion(field, value) {
        const result = invoiceConversion(i.totalNative, field, value);
        const patch = invoiceConversionPatch(i.totalNative, field, value, initial[field]);
        // Reverting an edit restores the frozen pair, including any historical rounding.
        const values = patch && !Object.keys(patch).length
            ? { fxRateIdr: initial.fxRateIdr, totalIdr: initial.totalIdr, [field]: value }
            : result.values;
        setConversionField(field);
        setV(current => ({ ...current, ...values }));
    }
    function save(e) {
        e.preventDefault();
        if (conversionPatch === null) return;
        const patch = { expectedRevision: i.revision, reason: v.reason, ...conversionPatch };
        let financial = Object.keys(conversionPatch).length > 0;
        if (v.feeMode !== initial.feeMode || v.feeMode === 'amount' && v.feeIdr !== initial.feeIdr || v.feeMode === 'percent' && v.feePercent !== initial.feePercent) {
            financial = true;
            if (v.feeMode === 'unknown')
                patch.feeUnknown = true;
            else
                patch[v.feeMode === 'amount' ? 'feeIdr' : 'feePercent'] = v[v.feeMode === 'amount' ? 'feeIdr' : 'feePercent'];
        }
        if (financial || v.verified !== initial.verified || v.reference !== initial.reference) {
            patch.costVerified = v.verified;
            patch.settlementReference = v.reference;
        }
        if (v.status !== initial.status)
            patch.status = v.status;
        if (i.source === 'MANUAL') {
            patch.manualAllocation = v.manualAllocation;
            patch.coverageConfirmed = v.coverageConfirmed;
        }
        const decisions = Object.entries(v.allocations).filter(([key, x]) => JSON.stringify(x) !== JSON.stringify(i.allocations?.[key]));
        if (decisions.length)
            patch.allocations = decisions.map(([key, x]) => ({ allocationKey: key, unknown: x.unknown || 'unresolved', postRelease: x.postRelease || 'unresolved' }));
        onSave(patch);
    }
    function allocation(key, field, value) { const old = v.allocations[key] || { unknown: 'unresolved', postRelease: 'unresolved' }; setV({ ...v, allocations: { ...v.allocations, [key]: { ...old, [field]: value } } }); }
    function trap(e) {
        if (e.key !== 'Tab')
            return;
        const nodes = [...root.current.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(n => n.getClientRects().length);
        if (!nodes.length)
            return;
        if (e.shiftKey && document.activeElement === nodes[0]) {
            e.preventDefault();
            nodes.at(-1).focus();
        }
        else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
            e.preventDefault();
            nodes[0].focus();
        }
    }
    return <div className={s.overlay}><EscapeToClose onClose={busy ? null : onClose}/><section className={s.dialog} role="dialog" aria-modal="true" aria-labelledby="hz-correction-title" ref={root} onKeyDown={trap}><div className={s.header}><div><h3 id="hz-correction-title">{t('review')}</h3><p className={s.code}>{i.invoiceNumber} · {i.accountLabel} · {i.currency}</p></div><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={onClose} aria-label={t('close')}><X size={16}/></button></div><p className={s.hint}>{t('correctionHint')}</p><form onSubmit={save}><p className={s.hint} id="hz-conversion-hint">{t('autoConversionHint', { amount: native(i.totalNative, i.currency) })}</p>{conversionPatch === null && <p className={s.hint} role="alert">{t('invalidConversion')}</p>}<div className={s.formGrid}>{[['fxRateIdr', 'fxRate'], ['totalIdr', 'principalIdr']].map(([key, label]) => <label className={s.field} key={key}>{t(label)}<input className="form-input" type="number" min="0" step={key === 'fxRateIdr' ? '0.0001' : '1'} required={conversionField === key} aria-describedby="hz-conversion-hint" value={v[key]} disabled={busy} onChange={e => changeConversion(key, e.target.value)}/></label>)}<label className={s.field}>{t('feeMode')}<select className="form-input" value={v.feeMode} disabled={busy} onChange={e => setV({ ...v, feeMode: e.target.value, verified: e.target.value === 'unknown' ? false : v.verified })}>{['unknown', 'amount', 'percent'].map(k => <option key={k} value={k}>{t(`feeMode_${k}`)}</option>)}</select></label>{v.feeMode !== 'unknown' && <label className={s.field}>{t(v.feeMode === 'amount' ? 'feeIdr' : 'feePercent')}<input className="form-input" type="number" min="0" max={v.feeMode === 'percent' ? 100 : undefined} step={v.feeMode === 'amount' ? '1' : '0.0001'} value={v[v.feeMode === 'amount' ? 'feeIdr' : 'feePercent']} required disabled={busy} onChange={e => setV({ ...v, [v.feeMode === 'amount' ? 'feeIdr' : 'feePercent']: e.target.value })}/></label>}<label className={s.field}>{t('status')}<select className="form-input" value={v.status} disabled={busy} onChange={e => setV({ ...v, status: e.target.value })}>{['unverified', 'open', 'settled', 'voided'].map(k => <option key={k} value={k}>{t(`status_${k}`)}</option>)}</select></label><label className={s.field}>{t('settlementReference')}<input className="form-input" value={v.reference} required={v.verified} minLength={v.verified ? 3 : undefined} maxLength={300} disabled={busy} onChange={e => setV({ ...v, reference: e.target.value })}/></label><label className={`${s.check} ${s.full}`}><input type="checkbox" checked={v.verified} disabled={busy || v.feeMode === 'unknown'} onChange={e => setV({ ...v, verified: e.target.checked })}/>{t('verifyCost')}</label>{i.source === 'MANUAL' && <><label className={s.field}>{t('manualAllocation')}<select className="form-input" value={v.manualAllocation} disabled={busy} onChange={e => setV({ ...v, manualAllocation: e.target.value })}>{['unresolved', 'business', 'personal'].map(k => <option key={k} value={k}>{t(`decision.${k}`)}</option>)}</select></label><label className={s.check}><input type="checkbox" checked={v.coverageConfirmed} disabled={busy || v.manualAllocation !== 'business'} onChange={e => setV({ ...v, coverageConfirmed: e.target.checked })}/>{t('manualCoverage')}</label></>}</div>
 {audit.filter(r => r.categories.unresolved !== 0 || r.categories.postRelease !== 0 || r.categories.preAdoption !== 0 || v.allocations[r.allocationKey]).map(r => { const allocationKey = r.allocationKey || String(r.serverNo ?? 'account-level'); const decision = v.allocations[allocationKey] || v.allocations[String(r.serverNo ?? 'account-level')] || {}; return <div className={s.allocation} key={allocationKey}><div><strong>{resourceLabel(r, t)}</strong><p className={s.hint}>{t('reviewAmounts', { unknown: rp(r.categories.unresolved + r.categories.preAdoption), post: rp(r.categories.postRelease) })}</p></div>{[['unknown', 'unknownAllocation'], ['postRelease', 'postAllocation']].map(([field, label]) => <label className={s.field} key={field}>{t(label)}<select className="form-input" disabled={busy} value={decision[field] || 'unresolved'} onChange={e => allocation(allocationKey, field, e.target.value)}>{['unresolved', 'business', 'personal'].map(k => <option key={k} value={k}>{t(`decision.${k}`)}</option>)}</select></label>)}</div>; })}
 <label className={s.field} style={{ marginTop: 16 }}>{t('correctionReason')}<textarea className="form-input" value={v.reason} minLength={5} maxLength={1000} required disabled={busy} onChange={e => setV({ ...v, reason: e.target.value })}/></label><div className={s.actions}><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={onClose}>{t('close')}</button><button className="btn btn-primary btn-sm" disabled={busy || conversionPatch === null}>{busy ? t('saving') : t('saveCorrection')}</button></div></form><details className={s.history}><summary>{t('history', { count: i.accounting.history.length })}</summary><ul>{i.accounting.history.map((h, index) => <li key={index}><span className={s.code}>{String(h.at).slice(0, 19).replace('T', ' ')} UTC</span> · {h.reason}{h.before && <div className={s.hint}>{t('previousCost', { amount: rp(h.before.totalIdr), rate: h.before.fxRateIdr ?? '—' })}</div>}</li>)}</ul></details></section></div>;
}
function HetznerDrift({ t, onError }) {
    const [data, setData] = useState(null), [busy, setBusy] = useState(false);
    const pending = useRef(false);
    async function scan() {
        if (pending.current)
            return;
        pending.current = true;
        setBusy(true);
        try {
            setData(await api.get('/api/admin/hetzner/servers/drift'));
        }
        catch (e) {
            onError(e.message);
            setData(null);
        }
        finally {
            pending.current = false;
            setBusy(false);
        }
    }
    async function cancel(row) {
        if (pending.current || !row.serverId || !confirm(t('confirmCancel', { number: row.serverNumber, account: row.accountLabel })))
            return;
        pending.current = true;
        setBusy(true);
        try {
            await api.post(`/api/admin/hetzner/servers/${row.serverId}/cancel-upstream`, {});
            setData(await api.get('/api/admin/hetzner/servers/drift'));
        }
        catch (e) {
            onError(e.message);
        }
        finally {
            pending.current = false;
            setBusy(false);
        }
    }
    return <section className={s.panel}><div className={s.panelTitle}><span>{t('liveDrift')}</span><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={scan}><RefreshCw size={14} className={busy ? 'spin' : ''}/>{t('scan')}</button></div><div className={`${s.content} ${s.drift}`}><p className={s.hint}>{t('driftHint')}</p>{data && (data.skipped ? <p>{t('scanSkipped')}</p> : <><p>{t('driftCounts', { ghosts: data.counts.ghosts, leaks: data.counts.leaks, total: data.counts.upstreamTotal })}</p>{data.incompleteCurrencies?.length > 0 && <p className={s.notice}>{t('incompleteScan', { currencies: data.incompleteCurrencies.join(', ') })}</p>}<ul>{data.ghosts.map(g => <li key={`g${g.serverNumber}`}>GHOST #{g.serverNumber} · {g.orderNumber} · {g.reason}</li>)}{data.leaks.map(l => <li key={`l${l.serverNumber}`}>LEAK #{l.serverNumber} · {l.accountLabel} · {l.orderNumber} {l.serverId && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => cancel(l)}>{t('cancelUpstream')}</button>}</li>)}</ul></>)}</div></section>;
}
