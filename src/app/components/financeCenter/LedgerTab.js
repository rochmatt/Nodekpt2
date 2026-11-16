'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { API, Chip, ErrorNote, Field, Money, Pager, Resource, Table, query, s, useAction, useFormatters, useLabel, useResource } from './shared';

const PURPOSES = ['TOPUP_RECEIPT', 'REVERSAL'];
const PAGE_SIZE = 25;

function Lines({ lines }) {
  const t = useTranslations('financeCenter');
  return (
    <Table head={[['n', '#'], ['acc', t('ledger.account')], ['dr', t('ledger.debit'), true], ['cr', t('ledger.credit'), true], ['memo', t('ledger.memo')]]}>
      {lines.map(l => (
        <tr key={l.lineNo}>
          <td>{l.lineNo}</td><td><span className={s.mono}>{l.accountCode}</span> {l.accountName}</td>
          <td className={s.right}>{l.debit === null ? '' : <Money value={l.debit} />}</td><td className={s.right}>{l.credit === null ? '' : <Money value={l.credit} />}</td>
          <td className={s.wrap}>{l.memo || ''}</td>
        </tr>
      ))}
    </Table>
  );
}

function EntryDetail({ id, canLedger, onClose, onChanged }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const resource = useResource(`${API}/ledger/entries/${encodeURIComponent(id)}`);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [checked, setChecked] = useState(false);
  const action = useAction();
  const reverse = async () => {
    const result = await action.run(() => api.post(`${API}/ledger/entries/${encodeURIComponent(id)}/reverse`, { reason: reason.trim() }));
    if (result) { setConfirming(false); resource.reload(); onChanged(); }
  };
  return (
    <section className={s.detail} aria-label={t('ledger.detail')}>
      <div className={s.sectionHead}>
        <h3 className={s.h2}>{t('ledger.detail')}</h3>
        <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={onClose}>{t('common.close')}</button>
      </div>
      <Resource resource={resource}>
        {e => (
          <>
            <dl className={s.kv}>
              <div><dt>{t('ledger.entryNo')}</dt><dd className={s.mono}>#{e.entryNo}</dd></div>
              <div><dt>{t('ledger.purpose')}</dt><dd>{t(`ledger.purposeName.${e.purpose}`)}</dd></div>
              <div><dt>{t('ledger.occurredAt')}</dt><dd>{f.date(e.occurredAt)}</dd></div>
              <div><dt>{t('ledger.postedAt')}</dt><dd>{f.date(e.postedAt)} · {e.createdBy}</dd></div>
              <div><dt>{t('ledger.rule')}</dt><dd className={s.mono}>{e.ruleVersion}</dd></div>
              <div><dt>{t('ledger.source')}</dt><dd className={`${s.mono} ${s.wrap}`}>{e.sourceType} · {e.sourceId}</dd></div>
              {e.reversedBy && <div><dt>{t('ledger.reversedBy')}</dt><dd className={s.mono}>#{e.reversedBy.entryNo}</dd></div>}
              {e.reversalOf && <div><dt>{t('ledger.reversalOf')}</dt><dd className={s.mono}>{e.reversalOf}</dd></div>}
            </dl>
            {e.memo && <p className={s.hint}>{e.memo}</p>}
            <Lines lines={e.lines} />
            {e.evidence && <div className={s.stack}><h4 className={s.h3}>{t('ledger.evidence')}</h4><pre className={s.pre}>{JSON.stringify(e.evidence, null, 2)}</pre></div>}
            {canLedger && !e.reversalOf && !e.reversedBy && (
              confirming ? (
                <div className={s.confirm}>
                  <p>{t('ledger.reverseExplain')}</p>
                  <Field label={t('ledger.reverseReason')}><input className={s.input} value={reason} onChange={e2 => setReason(e2.target.value)} minLength={10} maxLength={350} /></Field>
                  <label className={s.check}><input type="checkbox" checked={checked} onChange={e2 => setChecked(e2.target.checked)} /><span>{t('ledger.reverseChecked')}</span></label>
                  <div className={s.row}>
                    <button type="button" className={`${s.btn} ${s.btnDanger}`} disabled={!checked || reason.trim().length < 10 || action.busy} onClick={reverse}>{action.busy ? t('common.working') : t('ledger.reverseSubmit')}</button>
                    <button type="button" className={s.btn} onClick={() => setConfirming(false)}>{t('common.cancel')}</button>
                  </div>
                  <ErrorNote error={action.error} />
                </div>
              ) : <div><button type="button" className={`${s.btn} ${s.btnDanger}`} onClick={() => setConfirming(true)}>{t('ledger.reverse')}</button></div>
            )}
          </>
        )}
      </Resource>
    </section>
  );
}

function Entries({ canLedger, refreshKey, onChanged }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const empty = { purpose: '', q: '', from: '', to: '' };
  const [draft, setDraft] = useState(empty);
  const [applied, setApplied] = useState(empty);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const resource = useResource(`${API}/ledger/entries${query({ ...applied, page, pageSize: PAGE_SIZE, r: refreshKey })}`);
  const submit = event => { event.preventDefault(); setApplied(draft); setPage(1); setSelected(null); };
  return (
    <div className={s.stack}>
      <form className={s.section} onSubmit={submit}>
        <div className={s.row}>
          <Field label={t('ledger.purpose')}><select className={s.input} value={draft.purpose} onChange={e => setDraft({ ...draft, purpose: e.target.value })}><option value="">{t('common.all')}</option>{PURPOSES.map(p => <option key={p} value={p}>{t(`ledger.purposeName.${p}`)}</option>)}</select></Field>
          <Field label={t('common.from')}><input className={s.input} type="date" value={draft.from} onChange={e => setDraft({ ...draft, from: e.target.value })} /></Field>
          <Field label={t('common.to')}><input className={s.input} type="date" value={draft.to} onChange={e => setDraft({ ...draft, to: e.target.value })} /></Field>
          <Field label={t('explorer.search')} grow><input className={s.input} value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} maxLength={100} /></Field>
          <button type="submit" className={`${s.btn} ${s.btnPrimary}`}>{t('common.apply')}</button>
          <a className={s.btn} href={`${API}/reports/ledger-lines${query({ from: applied.from, to: applied.to, format: 'csv' })}`} download>{t('ledger.exportCsv')}</a>
        </div>
      </form>
      {selected && <EntryDetail key={selected} id={selected} canLedger={canLedger} onClose={() => setSelected(null)} onChanged={onChanged} />}
      <Resource resource={resource}>
        {data => (
          <>
            <Table head={[['n', t('ledger.entryNo')], ['at', t('ledger.occurredAt')], ['p', t('ledger.purpose')], ['m', t('ledger.memo')], ['t', t('ledger.total'), true], ['s', t('ledger.state')], ['x', '']]}>
              {data.entries.map(e => (
                <tr key={e.id}>
                  <td className={s.mono}>#{e.entryNo}</td><td>{f.date(e.occurredAt)}</td><td>{t(`ledger.purposeName.${e.purpose}`)}</td>
                  <td className={s.wrap}>{e.memo || ''}</td><td className={s.right}><Money value={e.total} /></td>
                  <td>{e.reversalOf ? <Chip status="PENDING" label={t('ledger.isReversal')} /> : e.reversedByEntryNo ? <Chip status="REJECTED" label={t('ledger.reversedByNo', { no: e.reversedByEntryNo })} /> : <Chip status="VERIFIED" label={t('ledger.active')} />}</td>
                  <td><button type="button" className={s.link} onClick={() => setSelected(e.id)}>{t('explorer.open')}</button></td>
                </tr>
              ))}
            </Table>
            {data.entries.length === 0 && <p className={s.hint}>{t('ledger.empty')}</p>}
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Resource>
    </div>
  );
}

function TrialBalance({ refreshKey }) {
  const t = useTranslations('financeCenter');
  const [draft, setDraft] = useState({ from: '', to: '' });
  const [applied, setApplied] = useState({ from: '', to: '' });
  const resource = useResource(`${API}/ledger/trial-balance${query({ ...applied, r: refreshKey })}`);
  const submit = event => { event.preventDefault(); setApplied(draft); };
  return (
    <div className={s.stack}>
      <form className={s.section} onSubmit={submit}>
        <div className={s.row}>
          <Field label={t('common.from')}><input className={s.input} type="date" value={draft.from} onChange={e => setDraft({ ...draft, from: e.target.value })} /></Field>
          <Field label={t('common.to')}><input className={s.input} type="date" value={draft.to} onChange={e => setDraft({ ...draft, to: e.target.value })} /></Field>
          <button type="submit" className={`${s.btn} ${s.btnPrimary}`}>{t('common.apply')}</button>
          <a className={s.btn} href={`${API}/reports/trial-balance${query({ ...applied, format: 'csv' })}`} download>{t('ledger.exportCsv')}</a>
        </div>
      </form>
      <Resource resource={resource}>
        {tb => (
          <>
            <p className={s.notice} data-tone="warn">{t('ledger.trialNote')}</p>
            <p><Chip status={tb.balanced ? 'balanced' : 'unbalanced'} label={tb.balanced ? t('ledger.balanced') : t('ledger.unbalanced')} /> <Chip status="UNVERIFIED" label={t('ledger.openingUnverified')} /></p>
            <Table
              head={[['c', t('ledger.account')], ['ty', t('ledger.type')], ['dr', t('ledger.debit'), true], ['cr', t('ledger.credit'), true], ['net', t('ledger.netNormal'), true]]}
              foot={<tfoot><tr><td colSpan={2}>{t('ledger.totals')}</td><td className={s.right}><Money value={tb.totalDebit} /></td><td className={s.right}><Money value={tb.totalCredit} /></td><td /></tr></tfoot>}
            >
              {tb.accounts.map(a => (
                <tr key={a.code}>
                  <td><span className={s.mono}>{a.code}</span> {a.name}</td><td>{t(`ledger.accountType.${a.type}`)}</td>
                  <td className={s.right}><Money value={a.debit} /></td><td className={s.right}><Money value={a.credit} /></td><td className={s.right}><Money value={a.net} /></td>
                </tr>
              ))}
            </Table>
            {tb.accounts.length === 0 && <p className={s.hint}>{t('ledger.empty')}</p>}
          </>
        )}
      </Resource>
    </div>
  );
}

function TopupPostings({ canLedger, onChanged }) {
  const t = useTranslations('financeCenter');
  const skipLabel = useLabel('ledger.skip');
  const [runId, setRunId] = useState('');
  const [checked, setChecked] = useState(false);
  const runs = useResource(`${API}/reconciliation/runs?pageSize=20`);
  const f = useFormatters();
  const action = useAction();
  const preview = useResource(runId ? `${API}/ledger/topup-candidates${query({ runId })}` : null);
  const post = async () => {
    const result = await action.run(() => api.post(`${API}/ledger/topup-postings`, { runId }));
    if (result) { setChecked(false); preview.reload(); onChanged(); }
  };
  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('ledger.topupNotice')}</p>
      <Resource resource={runs}>
        {({ runs: list }) => (
          <Field label={t('ledger.pickRun')}>
            <select className={s.input} value={runId} onChange={e => { setRunId(e.target.value); setChecked(false); action.reset(); }}>
              <option value="">—</option>
              {list.map(r => <option key={r.id} value={r.id}>{f.date(r.windowFrom)} → {f.date(r.windowTo)} · {f.date(r.createdAt)}</option>)}
            </select>
          </Field>
        )}
      </Resource>
      {runId && (
        <Resource resource={preview}>
          {({ candidates }) => {
            const ready = candidates.filter(c => c.status === 'READY');
            return (
              <>
                <Table head={[['id', t('explorer.field.externalId')], ['st', t('ledger.candidateStatus')], ['why', t('ledger.candidateWhy')], ['lines', t('ledger.lines')]]}>
                  {candidates.map(c => (
                    <tr key={c.itemId}>
                      <td className={s.mono}>{c.externalId}</td>
                      <td><Chip status={c.status} label={t(`ledger.candidate.${c.status}`)} />{c.entryNo ? <> #{c.entryNo}</> : null}</td>
                      <td>{c.reason ? skipLabel(c.reason) : '—'}</td>
                      <td>{c.lines ? <ul className={s.list}>{c.lines.map((l, i) => <li key={i}>{l.account} · {l.debit ? `${t('ledger.debitShort')} ` : `${t('ledger.creditShort')} `}<Money value={l.debit || l.credit} /></li>)}</ul> : '—'}</td>
                    </tr>
                  ))}
                </Table>
                {candidates.length === 0 && <p className={s.hint}>{t('ledger.noCandidates')}</p>}
                {canLedger && ready.length > 0 && !action.result && (
                  <div className={s.confirm}>
                    <p>{t('ledger.postExplain', { count: ready.length })}</p>
                    <label className={s.check}><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /><span>{t('ledger.postChecked')}</span></label>
                    <div><button type="button" className={`${s.btn} ${s.btnPrimary}`} disabled={!checked || action.busy} onClick={post}>{action.busy ? t('common.working') : t('ledger.postSubmit', { count: ready.length })}</button></div>
                  </div>
                )}
                {!canLedger && ready.length > 0 && <p className={s.notice}>{t('common.noPermissionWrite')}</p>}
                <ErrorNote error={action.error} />
                {action.result && (
                  <div className={s.notice} data-tone={action.result.failed ? 'bad' : 'ok'} role="status">
                    <p>{t('ledger.postResult', { posted: action.result.posted, already: action.result.alreadyPosted, skipped: action.result.skipped, failed: action.result.failed })}</p>
                    {action.result.errors.map(err => <p key={err.externalId}>{err.externalId}: {err.error}</p>)}
                  </div>
                )}
              </>
            );
          }}
        </Resource>
      )}
    </div>
  );
}

function Accounts() {
  const t = useTranslations('financeCenter');
  const resource = useResource(`${API}/ledger/accounts`);
  return (
    <Resource resource={resource}>
      {({ accounts }) => (
        <div className={s.stack}>
          <p className={s.hint}>{t('ledger.accountsHint')}</p>
          <Table head={[['c', t('ledger.code')], ['n', t('ledger.account')], ['ty', t('ledger.type')], ['side', t('ledger.normalSide')], ['d', t('ledger.description')]]}>
            {accounts.map(a => <tr key={a.id}><td className={s.mono}>{a.code}</td><td>{a.name}</td><td>{t(`ledger.accountType.${a.type}`)}</td><td>{t(`ledger.side.${a.normalSide}`)}</td><td className={s.wrap}>{a.description || ''}</td></tr>)}
          </Table>
        </div>
      )}
    </Resource>
  );
}

export default function LedgerTab({ capabilities }) {
  const t = useTranslations('financeCenter');
  const [view, setView] = useState('entries');
  const [refresh, setRefresh] = useState(0);
  const bump = () => setRefresh(n => n + 1);
  const views = ['entries', 'trial', 'topup', 'accounts'];
  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('ledger.notice')}</p>
      <div className={s.seg} role="group" aria-label={t('ledger.viewLabel')}>
        {views.map(v => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{t(`ledger.view.${v}`)}</button>)}
      </div>
      {view === 'entries' && <Entries canLedger={capabilities.can.ledger} refreshKey={refresh} onChanged={bump} />}
      {view === 'trial' && <TrialBalance refreshKey={refresh} />}
      {view === 'topup' && <TopupPostings canLedger={capabilities.can.ledger} onChanged={bump} />}
      {view === 'accounts' && <Accounts />}
    </div>
  );
}
