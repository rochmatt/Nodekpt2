'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import IpaymuEvidence from './IpaymuEvidence';
import BalanceBoundaries from './BalanceBoundaries';
import { api } from '../../lib/api';
import { API, Chip, ErrorNote, Field, Money, Pager, Resource, Table, query, s, useAction, useFormatters, useLabel, useResource } from './shared';

const OVERALL = ['VERIFIED', 'MISMATCH', 'UNMATCHED', 'UNVERIFIED', 'NOT_APPLICABLE'];
const MAX_CSV_BYTES = 2 * 1024 * 1024;

function ImportSummary({ result }) {
  const t = useTranslations('financeCenter');
  const x = result.summary;
  return (
    <div className={s.notice} data-tone="ok" role="status">
      <p>{result.replayed ? t('recon.import.replayed') : t('recon.import.saved')}</p>
      <p>{t('recon.import.counts', { rows: x.rows, created: x.newMovements, versions: x.newVersions, unchanged: x.unchanged, conflicts: x.conflicts })}</p>
      <p>{t('recon.import.coverageLine', { coverage: t(`recon.coverage.${result.coverage}`) })}</p>
    </div>
  );
}

function PullPanel({ onDone }) {
  const t = useTranslations('financeCenter');
  const [range, setRange] = useState({ from: '', to: '' });
  const action = useAction();
  const submit = async event => {
    event.preventDefault();
    const result = await action.run(() => api.post(`${API}/imports/history/pull`, range));
    if (result) onDone();
  };
  return (
    <form className={s.section} onSubmit={submit}>
      <h3 className={s.h2}>{t('recon.pull.title')}</h3>
      <p className={s.hint}>{t('recon.pull.hint')}</p>
      <div className={s.row}>
        <Field label={t('common.from')}><input className={s.input} type="date" required value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label={t('common.to')}><input className={s.input} type="date" required value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} /></Field>
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy}>{action.busy ? t('common.working') : t('recon.pull.submit')}</button>
      </div>
      <ErrorNote error={action.error} />
      {action.result && <ImportSummary result={action.result} />}
    </form>
  );
}

function FullHistoryPanel({ onDone }) {
  const t = useTranslations('financeCenter');
  const action = useAction();
  const pull = async () => {
    const result = await action.run(() => api.post(`${API}/imports/history/full`, {}));
    if (result) onDone();
  };
  return <section className={s.section}>
    <h3 className={s.h2}>{t('recon.full.title')}</h3>
    <p className={s.hint}>{t('recon.full.hint')}</p>
    <button type="button" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy} onClick={pull}>{action.busy ? t('common.working') : t('recon.full.submit')}</button>
    <ErrorNote error={action.error} />
    {action.result && <ImportSummary result={action.result} />}
  </section>;
}

function CsvPanel({ onDone }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const kindLabel = useLabel('recon.exceptionKind');
  const [form, setForm] = useState({ content: '', fileName: '', locale: 'plain', expectedRowCount: '', periodFrom: '', periodTo: '' });
  const [reviewed, setReviewed] = useState(false);
  const [fileError, setFileError] = useState('');
  const preview = useAction();
  const commit = useAction();
  const change = patch => { setForm(prev => ({ ...prev, ...patch })); setReviewed(false); preview.reset(); commit.reset(); };
  const body = () => ({
    content: form.content, locale: form.locale, fileName: form.fileName || undefined, expectedRowCount: form.expectedRowCount || undefined,
    periodFrom: form.periodFrom || undefined, periodTo: form.periodTo || undefined,
  });
  const readFile = async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) { setFileError(t('recon.csv.tooLarge')); return; }
    setFileError('');
    change({ content: await file.text(), fileName: file.name });
  };
  const doPreview = async event => { event.preventDefault(); setReviewed(false); commit.reset(); await preview.run(() => api.post(`${API}/imports/csv/preview`, body())); };
  const doCommit = async () => {
    const result = await commit.run(() => api.post(`${API}/imports/csv/commit`, { ...body(), previewHash: preview.result.previewHash }));
    if (result) onDone();
  };
  const p = preview.result;

  return (
    <form className={s.section} onSubmit={doPreview}>
      <h3 className={s.h2}>{t('recon.csv.title')}</h3>
      <p className={s.notice} data-tone="warn">{t('recon.csv.unverifiedMapping')}</p>
      <div className={s.row}>
        <Field label={t('recon.csv.file')} grow><input className={s.input} type="file" accept=".csv,text/csv,text/plain" onChange={readFile} /></Field>
        <Field label={t('recon.csv.locale')}>
          <select className={s.input} value={form.locale} onChange={e => change({ locale: e.target.value })}>
            <option value="plain">{t('recon.csv.localePlain')}</option><option value="id">{t('recon.csv.localeId')}</option>
          </select>
        </Field>
      </div>
      {fileError && <p className={s.notice} data-tone="bad" role="alert">{fileError}</p>}
      <Field label={t('recon.csv.paste')}><textarea className={s.input} value={form.content} onChange={e => change({ content: e.target.value, fileName: '' })} spellCheck={false} /></Field>
      <div className={s.row}>
        <Field label={t('recon.csv.expectedRows')}><input className={s.input} inputMode="numeric" value={form.expectedRowCount} onChange={e => change({ expectedRowCount: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label={t('recon.csv.periodFrom')}><input className={s.input} type="date" value={form.periodFrom} onChange={e => change({ periodFrom: e.target.value })} /></Field>
        <Field label={t('recon.csv.periodTo')}><input className={s.input} type="date" value={form.periodTo} onChange={e => change({ periodTo: e.target.value })} /></Field>
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={preview.busy || !form.content}>{preview.busy ? t('common.working') : t('recon.csv.preview')}</button>
      </div>
      <p className={s.hint}>{t('recon.csv.coverageHint')}</p>
      <ErrorNote error={preview.error} />

      {p && (
        <div className={s.stack} aria-live="polite">
          <h4 className={s.h3}>{t('recon.csv.previewTitle')}</h4>
          <ul className={s.stats}>
            <li className={s.stat}><span>{t('recon.csv.rows')}</span><strong>{p.summary.rows}</strong></li>
            <li className={s.stat}><span>{t('recon.csv.newRows')}</span><strong>{p.summary.newMovements}</strong></li>
            <li className={s.stat}><span>{t('recon.csv.versionRows')}</span><strong>{p.summary.newVersions}</strong></li>
            <li className={s.stat}><span>{t('recon.csv.unchangedRows')}</span><strong>{p.summary.unchanged}</strong></li>
            <li className={s.stat}><span>{t('recon.csv.conflictRows')}</span><strong>{p.summary.conflicts}</strong></li>
            <li className={s.stat}><span>{t('recon.csv.paidReceipts')}</span><strong>{p.summary.paidReceipts}</strong></li>
          </ul>
          <dl className={s.kv}>
            <div><dt>{t('recon.csv.merchant')}</dt><dd className={s.mono}>{p.merchant.environment} · {p.merchant.merchantRef}</dd></div>
            <div><dt>{t('recon.csv.coverage')}</dt><dd><Chip status={p.coverage} label={t(`recon.coverage.${p.coverage}`)} /></dd></div>
            <div><dt>{t('recon.csv.delimiter')}</dt><dd className={s.mono}>{p.delimiter === '\t' ? 'TAB' : p.delimiter}</dd></div>
            <div><dt>{t('recon.csv.timezone')}</dt><dd>{t('recon.csv.timezoneValue')}</dd></div>
          </dl>
          <p className={s.hint}>{p.coverageNote}</p>
          <div>
            <h4 className={s.h3}>{t('recon.csv.columns')}</h4>
            <ul className={s.list}>
              {Object.entries(p.columns).map(([field, header]) => <li key={field}><span className={s.mono}>{header}</span> → {t(`recon.csv.field.${field}`)}</li>)}
            </ul>
            {p.unmappedColumns.length > 0 && <p className={s.hint}>{t('recon.csv.unmapped', { columns: p.unmappedColumns.join(', ') })}</p>}
          </div>
          {p.exceptions.length > 0 && (
            <div className={s.stack}>
              <h4 className={s.h3}>{t('recon.csv.exceptions', { count: p.exceptions.length })}</h4>
              <Table head={[['row', t('recon.csv.row')], ['kind', t('recon.csv.kind')], ['detail', t('recon.csv.detail')]]}>
                {p.exceptions.slice(0, 50).map(e => <tr key={`${e.rowNumber}-${e.kind}`}><td>{e.rowNumber}</td><td>{kindLabel(e.kind)}</td><td className={s.wrap}>{e.detail}</td></tr>)}
              </Table>
              <p className={s.notice} data-tone="bad">{t('recon.csv.cannotCommit')}</p>
            </div>
          )}
          {p.conflicts.length > 0 && (
            <div className={s.stack}>
              <h4 className={s.h3}>{t('recon.csv.conflicts', { count: p.conflicts.length })}</h4>
              <ul className={s.list}>{p.conflicts.slice(0, 50).map(c => <li key={`${c.rowNumber}-${c.kind}`}>{t('recon.csv.row')} {c.rowNumber} · {kindLabel(c.kind)} — {c.detail}</li>)}</ul>
              <p className={s.hint}>{t('recon.csv.conflictHint')}</p>
            </div>
          )}
          {p.sample.length > 0 && (
            <div className={s.stack}>
              <h4 className={s.h3}>{t('recon.csv.sample')}</h4>
              <Table head={[['row', t('recon.csv.row')], ['id', t('explorer.field.externalId')], ['kind', t('explorer.field.kind')], ['paid', t('explorer.field.paid')], ['gross', t('explorer.field.gross'), true], ['fee', t('explorer.field.fee'), true], ['at', t('explorer.field.occurredAt')]]}>
                {p.sample.map(m => (
                  <tr key={m.rowNumber}>
                    <td>{m.rowNumber}</td><td className={s.mono}>{m.externalId}</td><td>{t(`explorer.kind.${m.kind}`)}</td><td>{m.paid ? t('common.yes') : t('common.no')}</td>
                    <td className={s.right}><Money value={m.gross} /></td><td className={s.right}><Money value={m.fee} /></td><td>{f.date(m.occurredAt)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
          {p.canCommit && !commit.result && (
            <div className={s.confirm}>
              <label className={s.check}><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} /><span>{t('recon.csv.reviewed')}</span></label>
              <div><button type="button" className={`${s.btn} ${s.btnPrimary}`} disabled={!reviewed || commit.busy} onClick={doCommit}>{commit.busy ? t('common.working') : t('recon.csv.commit')}</button></div>
            </div>
          )}
          <ErrorNote error={commit.error} />
          {commit.result && <ImportSummary result={commit.result} />}
        </div>
      )}
    </form>
  );
}

function ImportsTable({ refreshKey }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const resource = useResource(`${API}/imports${query({ page, pageSize: 10, r: refreshKey })}`);
  return (
    <section className={s.section}>
      <h3 className={s.h2}>{t('recon.imports.title')}</h3>
      <Resource resource={resource}>
        {data => (
          <>
            <Table head={[['at', t('recon.imports.at')], ['source', t('recon.imports.source')], ['period', t('recon.imports.period')], ['coverage', t('recon.csv.coverage')], ['rows', t('recon.csv.rows'), true], ['new', t('recon.csv.newRows'), true], ['conf', t('recon.csv.conflictRows'), true], ['by', t('recon.imports.by')], ['x', '']]}>
              {data.imports.map(i => (
                <tr key={i.id}>
                  <td>{f.date(i.importedAt)}</td>
                  <td>{i.source === 'IPAYMU_CSV' ? t('explorer.source.csv') : t('explorer.source.api')}{i.mappingVerified ? '' : ` · ${t('explorer.mappingUnverified')}`}{i.fileName ? <><br /><span className={s.mono}>{i.fileName}</span></> : null}</td>
                  <td>{i.periodFrom ? `${f.date(i.periodFrom)} → ${f.date(i.periodTo)}` : '—'}</td>
                  <td><Chip status={i.coverage} label={t(`recon.coverage.${i.coverage}`)} /></td>
                  <td className={s.right}>{i.rowCount}</td><td className={s.right}>{i.newMovements}</td><td className={s.right}>{i.conflictRows}</td>
                  <td className={s.mono}>{i.importedBy}</td>
                  <td>{i.conflictRows > 0 && <button type="button" className={s.link} onClick={() => setOpen(open === i.id ? null : i.id)}>{t('recon.imports.exceptions')}</button>}</td>
                </tr>
              ))}
            </Table>
            {data.imports.length === 0 && <p className={s.hint}>{t('recon.imports.empty')}</p>}
            {open && <ImportExceptions id={open} />}
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Resource>
    </section>
  );
}

function ImportExceptions({ id }) {
  const t = useTranslations('financeCenter');
  const kindLabel = useLabel('recon.exceptionKind');
  const resource = useResource(`${API}/imports/${encodeURIComponent(id)}/exceptions`);
  return (
    <Resource resource={resource}>
      {({ exceptions }) => (
        <div className={s.stack}>
          <h4 className={s.h3}>{t('recon.imports.exceptions')}</h4>
          <ul className={s.list}>{exceptions.map(e => <li key={e.id}>{e.externalId || '—'} · {kindLabel(e.kind)} — {e.detail}</li>)}</ul>
        </div>
      )}
    </Resource>
  );
}

function RunDetail({ id, onClose }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const overallLabel = useLabel('recon.overall');
  const referenceLabel = useLabel('recon.referenceStatus');
  const amountLabel = useLabel('recon.amountStatus');
  const reasonLabel = useLabel('recon.reason');
  const bridgeReason = useLabel('recon.bridgeReason');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const resource = useResource(`${API}/reconciliation/runs/${encodeURIComponent(id)}${query({ status, page, pageSize: 50 })}`);
  return (
    <section className={s.detail} aria-label={t('recon.run.detail')}>
      <div className={s.sectionHead}>
        <h3 className={s.h2}>{t('recon.run.detail')}</h3>
        <div className={s.row}>
          <a className={s.btn} href={`${API}/reports/reconciliation-items${query({ runId: id, format: 'csv' })}`} download>{t('recon.run.exportCsv')}</a>
          <a className={s.btn} href={`${API}/reports/reconciliation-items${query({ runId: id, format: 'xlsx' })}`} download>{t('recon.run.exportXlsx')}</a>
          <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={onClose}>{t('common.close')}</button>
        </div>
      </div>
      <Resource resource={resource}>
        {({ run, items, total, page: current, pageSize }) => {
          const x = run.summary;
          return (
            <>
              <dl className={s.kv}>
                <div><dt>{t('recon.run.window')}</dt><dd>{f.date(run.windowFrom)} → {f.date(run.windowTo)}</dd></div>
                <div><dt>{t('recon.csv.coverage')}</dt><dd><Chip status={run.coverage} label={t(`recon.coverage.${run.coverage}`)} /></dd></div>
                <div><dt>{t('recon.run.rule')}</dt><dd className={s.mono}>{run.ruleVersion}</dd></div>
                <div><dt>{t('recon.run.hash')}</dt><dd className={`${s.mono} ${s.wrap}`}>{run.contentHash}</dd></div>
                <div><dt>{t('recon.run.createdAt')}</dt><dd>{f.date(run.createdAt)} · {run.createdBy}</dd></div>
              </dl>
              {x.mappingVerified === false && <p className={s.notice} data-tone="warn">{t('recon.run.unverifiedMapping')}</p>}
              {x.openConflicts > 0 && <p className={s.notice} data-tone="bad">{t('recon.run.openConflicts', { count: x.openConflicts })}</p>}
              <ul className={s.stats}>
                {OVERALL.map(k => <li key={k} className={s.stat}><span>{overallLabel(k)}</span><strong>{x.byOverall[k]}</strong></li>)}
              </ul>
              <ul className={s.stats}>
                <li className={s.stat}><span>{t('recon.run.gross')}</span><strong><Money value={x.gross} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.fee')}</span><strong><Money value={x.fee} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.net')}</span><strong><Money value={x.net} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.booked')}</span><strong><Money value={x.booked} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.unexplained')}</span><strong><Money value={x.unexplained} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.settled', { count: x.settled.count })}</span><strong><Money value={x.settled.net} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.pending', { count: x.pending.count })}</span><strong><Money value={x.pending.net} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.settlementUnknown', { count: x.settlementUnknown.count })}</span><strong><Money value={x.settlementUnknown.net} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.withdrawals', { count: x.withdrawals.count })}</span><strong><Money value={x.withdrawals.amount} /></strong></li>
                <li className={s.stat}><span>{t('recon.run.internalOnly')}</span><strong>{x.internalWithoutProvider}</strong></li>
              </ul>
              <div className={s.stack}>
                <h4 className={s.h3}>{t('recon.run.bridge')} <Chip status={x.bridge.status} label={t(`recon.bridge.${x.bridge.status}`)} /></h4>
                {x.bridge.status === 'VERIFIED' ? (
                  <dl className={s.kv}>
                    <div><dt>{t('recon.run.expectedClosing')}</dt><dd><Money value={x.bridge.expectedClosing} /></dd></div>
                    <div><dt>{t('recon.run.variance')}</dt><dd><Money value={x.bridge.variance} /></dd></div>
                  </dl>
                ) : (
                  <>
                    <p className={s.hint}>{t('recon.run.bridgeUnverified')}</p>
                    <ul className={s.list}>{(x.bridge.reasons || []).map(code => <li key={code}>{bridgeReason(code)}</li>)}</ul>
                  </>
                )}
                <p className={s.hint}>{x.dateBasis}</p>
              </div>
              <div className={s.row}>
                <Field label={t('recon.run.filter')}>
                  <select className={s.input} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
                    <option value="">{t('common.all')}</option>{OVERALL.map(k => <option key={k} value={k}>{overallLabel(k)}</option>)}
                  </select>
                </Field>
              </div>
              <Table head={[['id', t('explorer.field.externalId')], ['ref', t('explorer.field.reference')], ['verdict', t('explorer.verdict')], ['refs', t('recon.run.referenceCol')], ['amt', t('recon.run.amountCol')], ['gross', t('explorer.field.gross'), true], ['fee', t('explorer.field.fee'), true], ['booked', t('recon.run.booked'), true], ['diff', t('explorer.difference'), true], ['why', t('explorer.reasons')]]}>
                {items.map(i => (
                  <tr key={i.id}>
                    <td className={s.mono}><span className={s.clip} title={i.externalId}>{i.externalId}</span></td>
                    <td className={s.mono}><span className={s.clip} title={i.reference || ''}>{i.reference || '—'}</span></td>
                    <td><Chip status={i.overallStatus} label={overallLabel(i.overallStatus)} /></td>
                    <td>{referenceLabel(i.referenceStatus)}</td><td>{amountLabel(i.amountStatus)}</td>
                    <td className={s.right}><Money value={i.gross} /></td><td className={s.right}><Money value={i.fee} /></td>
                    <td className={s.right}><Money value={i.booked} /></td><td className={s.right}><Money value={i.difference} /></td>
                    <td><ul className={s.list}>{i.reasons.map(code => <li key={code}>{reasonLabel(code)}</li>)}</ul></td>
                  </tr>
                ))}
              </Table>
              <Pager page={current} pageSize={pageSize} total={total} onPage={setPage} />
            </>
          );
        }}
      </Resource>
    </section>
  );
}

function RunsPanel({ canRun, canAttest, refreshKey, onRan }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const overallLabel = useLabel('recon.overall');
  const [range, setRange] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const action = useAction();
  const resource = useResource(`${API}/reconciliation/runs${query({ page, pageSize: 10, r: refreshKey })}`);
  const submit = async event => {
    event.preventDefault();
    const result = await action.run(() => api.post(`${API}/reconciliation/runs`, range));
    if (result) { onRan(); setPage(1); setOpen(result.runId); }
  };
  return (
    <section className={s.stack}>
      <form className={s.section} onSubmit={submit}>
        <h3 className={s.h2}>{t('recon.runs.title')}</h3>
        <p className={s.hint}>{t('recon.runs.hint')}</p>
          <div className={s.row}>
            <Field label={t('common.from')}><input className={s.input} type="date" required value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} /></Field>
            <Field label={t('common.to')}><input className={s.input} type="date" required value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} /></Field>
            {canRun && <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy}>{action.busy ? t('common.working') : t('recon.runs.submit')}</button>}
          </div>
        {!canRun && <p className={s.notice}>{t('common.noPermissionWrite')}</p>}
        <ErrorNote error={action.error} />
      </form>
      {range.from && range.to && <BalanceBoundaries key={`${range.from}:${range.to}:${refreshKey}`} range={range} canAttest={canAttest} />}
      {open && <RunDetail key={open} id={open} onClose={() => setOpen(null)} />}
      <div className={s.section}>
        <h3 className={s.h2}>{t('recon.runs.history')}</h3>
        <Resource resource={resource}>
          {data => (
            <>
              <Table head={[['at', t('recon.run.createdAt')], ['win', t('recon.run.window')], ['cov', t('recon.csv.coverage')], ['bridge', t('recon.run.bridge')], ['counts', t('recon.runs.counts')], ['x', '']]}>
                {data.runs.map(r => (
                  <tr key={r.id}>
                    <td>{f.date(r.createdAt)}</td><td>{f.date(r.windowFrom)} → {f.date(r.windowTo)}</td>
                    <td><Chip status={r.coverage} label={t(`recon.coverage.${r.coverage}`)} /></td>
                    <td><Chip status={r.bridgeStatus} label={t(`recon.bridge.${r.bridgeStatus}`)} /></td>
                    <td>{OVERALL.filter(k => r.summary.byOverall[k] > 0).map(k => `${overallLabel(k)} ${r.summary.byOverall[k]}`).join(' · ') || '—'}</td>
                    <td><button type="button" className={s.link} onClick={() => { setOpen(r.id); setRange({ from: new Date(new Date(r.windowFrom).getTime() + 7 * 36e5).toISOString().slice(0, 10), to: new Date(new Date(r.windowTo).getTime() + 7 * 36e5 - 1).toISOString().slice(0, 10) }); }}>{t('explorer.open')}</button></td>
                  </tr>
                ))}
              </Table>
              {data.runs.length === 0 && <p className={s.hint}>{t('recon.runs.empty')}</p>}
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </>
          )}
        </Resource>
      </div>
    </section>
  );
}

export default function ReconcileTab({ capabilities }) {
  const t = useTranslations('financeCenter');
  const [refresh, setRefresh] = useState(0);
  const bump = () => setRefresh(n => n + 1);
  const { merchant, can } = capabilities;
  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('recon.notice')}</p>
      {!merchant.configured ? <p className={s.notice} data-tone="bad">{t('explorer.merchantMissing')}</p> : (
        <p className={s.hint}>{t('recon.merchant', { environment: merchant.environment, ref: merchant.merchantRef })}</p>
      )}
      {merchant.configured && merchant.environment === 'sandbox' && <p className={s.notice} data-tone="warn">{t('recon.sandbox')}</p>}
      {merchant.configured && <IpaymuEvidence canRefresh={can.import && can.attest} refreshKey={refresh} onDone={bump} />}
      {can.import && merchant.configured ? (
        <div className={s.two}><PullPanel onDone={bump} /><CsvPanel onDone={bump} /></div>
      ) : <p className={s.notice}>{t('common.noPermissionWrite')}</p>}
      {can.import && merchant.configured && <FullHistoryPanel onDone={bump} />}
      <ImportsTable refreshKey={refresh} />
      {merchant.configured && <RunsPanel canAttest={can.attest} canRun={can.reconcile} refreshKey={refresh} onRan={bump} />}
    </div>
  );
}
