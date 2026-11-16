'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { API, Chip, Field, Money, Pager, Resource, Table, query, s, useFormatters, useLabel, useResource } from './shared';

const TYPES = ['PAYMENT', 'REFUND', 'PAYOUT', 'COMMISSION', 'BONUS', 'TOPUP', 'AFFILIATE_COMMISSION', 'AFFILIATE_FEE'];
const TX_STATUSES = ['PENDING', 'SUCCESS', 'FAILED'];
const OVERALL = ['VERIFIED', 'MISMATCH', 'UNMATCHED', 'UNVERIFIED', 'NOT_APPLICABLE'];
const PAGE_SIZE = 25;
const EMPTY_TX = { type: '', status: '', gateway: '', from: '', to: '', q: '' };
const EMPTY_PROVIDER = { kind: '', paid: '', overall: '', from: '', to: '', q: '' };

function Reasons({ codes }) {
  const label = useLabel('recon.reason');
  if (!codes || codes.length === 0) return <span className={s.muted}>—</span>;
  return <ul className={s.list}>{codes.map(code => <li key={code}>{label(code)}</li>)}</ul>;
}

function VerdictChip({ status }) {
  const t = useTranslations('financeCenter');
  const label = useLabel('recon.overall');
  return status ? <Chip status={status} label={label(status)} /> : <span className={s.muted} title={t('explorer.noVerdict')}>—</span>;
}

function Movement({ movement }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const settlement = useLabel('recon.settlement');
  return (
    <dl className={s.kv}>
      <div><dt>{t('explorer.field.externalId')}</dt><dd className={s.mono}>{movement.externalId}</dd></div>
      <div><dt>{t('explorer.field.kind')}</dt><dd>{t(`explorer.kind.${movement.kind}`)}</dd></div>
      <div><dt>{t('explorer.field.paid')}</dt><dd>{movement.paid ? t('common.yes') : t('common.no')}</dd></div>
      <div><dt>{t('explorer.field.settlement')}</dt><dd>{settlement(movement.settlement)}</dd></div>
      <div><dt>{t('explorer.field.gross')}</dt><dd><Money value={movement.gross} /></dd></div>
      <div><dt>{t('explorer.field.fee')}</dt><dd><Money value={movement.fee} /></dd></div>
      <div><dt>{t('explorer.field.net')}</dt><dd><Money value={movement.net} /></dd></div>
      <div><dt>{t('explorer.field.reference')}</dt><dd className={s.mono}>{movement.reference || '—'}</dd></div>
      <div><dt>{t('explorer.field.occurredAt')}</dt><dd>{f.date(movement.occurredAt)}</dd></div>
      <div><dt>{t('explorer.field.paidAt')}</dt><dd>{movement.paidAt ? f.date(movement.paidAt) : '—'}</dd></div>
      <div><dt>{t('explorer.field.source')}</dt><dd>{movement.source === 'IPAYMU_CSV' ? t('explorer.source.csv') : t('explorer.source.api')}{movement.mappingVerified ? '' : ` · ${t('explorer.mappingUnverified')}`}</dd></div>
    </dl>
  );
}

function Versions({ versions }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  if (!versions || versions.length === 0) return null;
  return (
    <div className={s.stack}>
      <h4 className={s.h3}>{t('explorer.versions')}</h4>
      <Table head={[['v', '#'], ['status', t('explorer.field.status')], ['gross', t('explorer.field.gross'), true], ['fee', t('explorer.field.fee'), true], ['at', t('explorer.recordedAt')], ['hash', t('explorer.hash')]]}>
        {versions.map(v => (
          <tr key={v.versionNo}>
            <td>{v.versionNo}</td><td>{v.paid ? t('explorer.paidYes') : t('explorer.paidNo')} · {v.providerStatus}</td>
            <td className={s.right}><Money value={v.grossIdr} /></td><td className={s.right}><Money value={v.feeIdr} /></td>
            <td>{f.date(v.recordedAt)}</td><td className={s.mono}><span className={s.clip} title={v.payloadHash}>{v.payloadHash}</span></td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

function History({ rows }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  if (!rows || rows.length === 0) return <p className={s.hint}>{t('explorer.noRuns')}</p>;
  return (
    <Table head={[['run', t('explorer.runAt')], ['verdict', t('explorer.verdict')], ['diff', t('explorer.difference'), true], ['why', t('explorer.reasons')]]}>
      {rows.map(r => (
        <tr key={r.runId}><td>{f.date(r.runAt)}</td><td><VerdictChip status={r.overallStatus} /></td><td className={s.right}><Money value={r.differenceIdr} /></td><td><Reasons codes={r.reasons} /></td></tr>
      ))}
    </Table>
  );
}

function Journal({ entries }) {
  const t = useTranslations('financeCenter');
  if (!entries || entries.length === 0) return <p className={s.hint}>{t('explorer.noJournal')}</p>;
  return <ul className={s.list}>{entries.map(e => <li key={e.id}>#{e.entryNo} · {e.purpose}</li>)}</ul>;
}

function TransactionDetail({ id, onClose }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const stateLabel = useLabel('explorer.providerState');
  const resource = useResource(`${API}/explorer/transactions/${encodeURIComponent(id)}`);
  return (
    <section className={s.detail} aria-label={t('explorer.detailTitle')}>
      <div className={s.sectionHead}>
        <h3 className={s.h2}>{t('explorer.detailTitle')}</h3>
        <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={onClose}>{t('common.close')}</button>
      </div>
      <Resource resource={resource}>
        {({ transaction: tx, order, siblings, provider, reconciliation, journal, providerReference }) => (
          <>
            <dl className={s.kv}>
              <div><dt>{t('explorer.field.id')}</dt><dd className={s.mono}>{tx.id}</dd></div>
              <div><dt>{t('explorer.field.type')}</dt><dd>{t(`explorer.type.${tx.type}`)}</dd></div>
              <div><dt>{t('explorer.field.status')}</dt><dd><Chip status={tx.status} label={t(`explorer.txStatus.${tx.status}`)} /></dd></div>
              <div><dt>{t('explorer.field.amount')}</dt><dd><Money value={tx.amountIdr} /></dd></div>
              <div><dt>{t('explorer.field.platformFee')}</dt><dd><Money value={tx.platformFeeIdr} /></dd></div>
              <div><dt>{t('explorer.field.gateway')}</dt><dd>{tx.gateway || '—'}</dd></div>
              <div><dt>{t('explorer.field.gatewayRef')}</dt><dd className={s.mono}>{tx.gatewayRef || '—'}</dd></div>
              <div><dt>{t('explorer.field.user')}</dt><dd className={s.mono}>{tx.userId}</dd></div>
              <div><dt>{t('explorer.field.order')}</dt><dd className={s.mono}>{tx.orderId || '—'}</dd></div>
              <div><dt>{t('explorer.field.createdAt')}</dt><dd>{f.date(tx.createdAt)}</dd></div>
            </dl>
            {order && (
              <dl className={s.kv} aria-label={t('explorer.order')}>
                <div><dt>{t('explorer.order')}</dt><dd className={s.mono}>{order.orderNumber}</dd></div>
                <div><dt>{t('explorer.field.status')}</dt><dd>{order.status}</dd></div>
                <div><dt>{t('explorer.field.amount')}</dt><dd><Money value={order.amountIdr} /></dd></div>
                <div><dt>{t('explorer.field.paidAt')}</dt><dd>{order.paidAt ? f.date(order.paidAt) : '—'}</dd></div>
              </dl>
            )}
            <div className={s.stack}>
              <h4 className={s.h3}>{t('explorer.providerSide')} <Chip status={provider.state} label={stateLabel(provider.state)} /></h4>
              {providerReference && <p className={s.hint}>{t('explorer.providerRef')}: <span className={s.mono}>{providerReference}</span></p>}
              {provider.state === 'NOT_IN_IMPORTED_DATA' && <p className={s.hint}>{t('explorer.notImportedHint')}</p>}
              {provider.movement && <Movement movement={provider.movement} />}
              <Versions versions={provider.versions} />
            </div>
            <div className={s.stack}><h4 className={s.h3}>{t('explorer.reconHistory')}</h4><History rows={reconciliation} /></div>
            <div className={s.stack}><h4 className={s.h3}>{t('explorer.journal')}</h4><Journal entries={journal} /></div>
            {Object.keys(tx.metadata).length > 0 && (
              <div className={s.stack}><h4 className={s.h3}>{t('explorer.metadata')}</h4><pre className={s.pre}>{JSON.stringify(tx.metadata, null, 2)}</pre><p className={s.hint}>{t('explorer.metadataHint')}</p></div>
            )}
            {siblings.length > 0 && (
              <div className={s.stack}>
                <h4 className={s.h3}>{t('explorer.siblings')}</h4>
                <Table head={[['id', t('explorer.field.id')], ['type', t('explorer.field.type')], ['status', t('explorer.field.status')], ['amount', t('explorer.field.amount'), true]]}>
                  {siblings.map(x => <tr key={x.id}><td className={s.mono}>{x.id}</td><td>{t(`explorer.type.${x.type}`)}</td><td>{t(`explorer.txStatus.${x.status}`)}</td><td className={s.right}><Money value={x.amountIdr} /></td></tr>)}
                </Table>
              </div>
            )}
          </>
        )}
      </Resource>
    </section>
  );
}

function MovementDetail({ id, onClose }) {
  const t = useTranslations('financeCenter');
  const resource = useResource(`${API}/explorer/provider-records/${encodeURIComponent(id)}`);
  const f = useFormatters();
  return (
    <section className={s.detail} aria-label={t('explorer.providerDetailTitle')}>
      <div className={s.sectionHead}>
        <h3 className={s.h2}>{t('explorer.providerDetailTitle')}</h3>
        <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={onClose}>{t('common.close')}</button>
      </div>
      <Resource resource={resource}>
        {({ movement, versions, reconciliation, importExceptions, journal }) => (
          <>
            {movement && <Movement movement={movement} />}
            <Versions versions={versions} />
            <div className={s.stack}><h4 className={s.h3}>{t('explorer.reconHistory')}</h4><History rows={reconciliation} /></div>
            {reconciliation[0] && reconciliation[0].internalRefs.length > 0 && (
              <div className={s.stack}>
                <h4 className={s.h3}>{t('explorer.internalRecords')}</h4>
                <ul className={s.list}>{reconciliation[0].internalRefs.map(r => <li key={r.id} className={s.mono}>{r.type} · {r.id}</li>)}</ul>
              </div>
            )}
            {importExceptions.length > 0 && (
              <div className={s.stack}>
                <h4 className={s.h3}>{t('explorer.importExceptions')}</h4>
                <ul className={s.list}>{importExceptions.map((e, i) => <li key={`${e.kind}-${i}`}>{f.date(e.at)} · {e.kind} — {e.detail}</li>)}</ul>
              </div>
            )}
            <div className={s.stack}><h4 className={s.h3}>{t('explorer.journal')}</h4><Journal entries={journal} /></div>
          </>
        )}
      </Resource>
    </section>
  );
}

export default function ExplorerTab({ capabilities }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const stateLabel = useLabel('explorer.providerState');
  const canExplore = capabilities.can.explore;
  const [view, setView] = useState(canExplore ? 'transactions' : 'provider');
  const [draft, setDraft] = useState({ transactions: EMPTY_TX, provider: EMPTY_PROVIDER });
  const [applied, setApplied] = useState({ transactions: EMPTY_TX, provider: EMPTY_PROVIDER });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);

  const filters = applied[view];
  const path = view === 'transactions'
    ? `${API}/explorer/transactions${query({ ...filters, page, pageSize: PAGE_SIZE })}`
    : `${API}/explorer/provider-records${query({ ...filters, page, pageSize: PAGE_SIZE })}`;
  const resource = useResource(path);
  const set = (key, value) => setDraft(prev => ({ ...prev, [view]: { ...prev[view], [key]: value } }));
  const d = draft[view];
  const submit = event => { event.preventDefault(); setApplied(prev => ({ ...prev, [view]: draft[view] })); setPage(1); setSelected(null); };
  const reset = () => { setDraft(prev => ({ ...prev, [view]: view === 'transactions' ? EMPTY_TX : EMPTY_PROVIDER })); setApplied(prev => ({ ...prev, [view]: view === 'transactions' ? EMPTY_TX : EMPTY_PROVIDER })); setPage(1); };
  const switchView = next => { setView(next); setPage(1); setSelected(null); };
  const exportAvailable = canExplore && capabilities.reports.some(r => r.kind === 'transactions' && r.available);

  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('explorer.notice')}</p>
      <div className={s.row}>
        <div className={s.seg} role="group" aria-label={t('explorer.viewLabel')}>
          <button type="button" aria-pressed={view === 'transactions'} onClick={() => switchView('transactions')} disabled={!canExplore}>{t('explorer.viewTransactions')}</button>
          <button type="button" aria-pressed={view === 'provider'} onClick={() => switchView('provider')} disabled={!capabilities.merchant.configured}>{t('explorer.viewProvider')}</button>
        </div>
        {view === 'transactions' && exportAvailable && (
          <a className={s.btn} href={`${API}/reports/transactions${query({ ...filters, format: 'csv' })}`} download>{t('explorer.exportCsv')}</a>
        )}
      </div>
      {!capabilities.merchant.configured && <p className={s.notice} data-tone="warn">{t('explorer.merchantMissing')}</p>}
      {!canExplore && <p className={s.notice} data-tone="warn">{t('explorer.noTransactionsAccess')}</p>}

      <form className={s.section} onSubmit={submit} aria-label={t('explorer.filters')}>
        <div className={s.row}>
          {view === 'transactions' ? (
            <>
              <Field label={t('explorer.field.type')}><select className={s.input} value={d.type} onChange={e => set('type', e.target.value)}><option value="">{t('common.all')}</option>{TYPES.map(x => <option key={x} value={x}>{t(`explorer.type.${x}`)}</option>)}</select></Field>
              <Field label={t('explorer.field.status')}><select className={s.input} value={d.status} onChange={e => set('status', e.target.value)}><option value="">{t('common.all')}</option>{TX_STATUSES.map(x => <option key={x} value={x}>{t(`explorer.txStatus.${x}`)}</option>)}</select></Field>
              <Field label={t('explorer.field.gateway')}><input className={s.input} value={d.gateway} onChange={e => set('gateway', e.target.value)} placeholder="ipaymu" maxLength={40} /></Field>
            </>
          ) : (
            <>
              <Field label={t('explorer.field.kind')}><select className={s.input} value={d.kind} onChange={e => set('kind', e.target.value)}><option value="">{t('common.all')}</option>{['RECEIPT', 'WITHDRAWAL'].map(x => <option key={x} value={x}>{t(`explorer.kind.${x}`)}</option>)}</select></Field>
              <Field label={t('explorer.field.paid')}><select className={s.input} value={d.paid} onChange={e => set('paid', e.target.value)}><option value="">{t('common.all')}</option><option value="true">{t('common.yes')}</option><option value="false">{t('common.no')}</option></select></Field>
              <Field label={t('explorer.verdict')}><select className={s.input} value={d.overall} onChange={e => set('overall', e.target.value)}><option value="">{t('common.all')}</option>{OVERALL.map(x => <option key={x} value={x}>{t(`recon.overall.${x}`)}</option>)}</select></Field>
            </>
          )}
          <Field label={t('common.from')}><input className={s.input} type="date" value={d.from} onChange={e => set('from', e.target.value)} /></Field>
          <Field label={t('common.to')}><input className={s.input} type="date" value={d.to} onChange={e => set('to', e.target.value)} /></Field>
          <Field label={t('explorer.search')} grow><input className={s.input} value={d.q} onChange={e => set('q', e.target.value)} placeholder={t('explorer.searchPlaceholder')} maxLength={100} /></Field>
          <button type="submit" className={`${s.btn} ${s.btnPrimary}`}>{t('common.apply')}</button>
          <button type="button" className={s.btn} onClick={reset}>{t('common.reset')}</button>
        </div>
      </form>

      {selected && view === 'transactions' && <TransactionDetail key={selected} id={selected} onClose={() => setSelected(null)} />}
      {selected && view === 'provider' && <MovementDetail key={selected} id={selected} onClose={() => setSelected(null)} />}

      <Resource resource={resource}>
        {data => (
          <div className={s.stack}>
            {view === 'transactions' ? (
              <Table head={[['at', t('explorer.field.createdAt')], ['type', t('explorer.field.type')], ['status', t('explorer.field.status')], ['amount', t('explorer.field.amount'), true], ['ref', t('explorer.field.gatewayRef')], ['provider', t('explorer.providerSide')], ['verdict', t('explorer.verdict')], ['journal', t('explorer.journal')], ['open', '']]}>
                {data.rows.map(row => (
                  <tr key={row.id}>
                    <td>{f.date(row.createdAt)}</td><td>{t(`explorer.type.${row.type}`)}</td>
                    <td><Chip status={row.status} label={t(`explorer.txStatus.${row.status}`)} /></td>
                    <td className={s.right}><Money value={row.amountIdr} /></td>
                    <td><span className={`${s.mono} ${s.clip}`} title={row.gatewayRef || ''}>{row.gatewayRef || '—'}</span></td>
                    <td><Chip status={row.provider.state} label={stateLabel(row.provider.state)} /></td>
                    <td><VerdictChip status={row.reconciliation && row.reconciliation.overallStatus} /></td>
                    <td className={s.mono}>{row.journal.map(j => `#${j.entryNo}`).join(' ') || '—'}</td>
                    <td><button type="button" className={s.link} onClick={() => setSelected(row.id)}>{t('explorer.open')}</button></td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Table head={[['at', t('explorer.field.occurredAt')], ['id', t('explorer.field.externalId')], ['kind', t('explorer.field.kind')], ['paid', t('explorer.field.paid')], ['gross', t('explorer.field.gross'), true], ['fee', t('explorer.field.fee'), true], ['net', t('explorer.field.net'), true], ['verdict', t('explorer.verdict')], ['journal', t('explorer.journal')], ['open', '']]}>
                {data.rows.map(row => (
                  <tr key={row.movementId}>
                    <td>{f.date(row.occurredAt)}</td><td><span className={`${s.mono} ${s.clip}`} title={row.externalId}>{row.externalId}</span></td>
                    <td>{t(`explorer.kind.${row.kind}`)}</td><td>{row.paid ? t('common.yes') : t('common.no')}</td>
                    <td className={s.right}><Money value={row.grossIdr} /></td><td className={s.right}><Money value={row.feeIdr} /></td><td className={s.right}><Money value={row.netIdr} /></td>
                    <td><VerdictChip status={row.reconciliation && row.reconciliation.overallStatus} /></td>
                    <td className={s.mono}>{row.journal.map(j => `#${j.entryNo}`).join(' ') || '—'}</td>
                    <td><button type="button" className={s.link} onClick={() => setSelected(row.movementId)}>{t('explorer.open')}</button></td>
                  </tr>
                ))}
              </Table>
            )}
            {data.rows.length === 0 && <p className={s.hint}>{t('explorer.empty')}</p>}
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </div>
        )}
      </Resource>
    </div>
  );
}
