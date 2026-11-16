'use client';
import { Fragment, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, CircleDashed } from 'lucide-react';
import { API, Chip, Field, Money, Pager, Resource, Table, query, s, useFormatters, useLabel, useResource } from './shared';

/**
 * Asal dana: every payment that came in through iPaymu — from whom, for what, and whose money each part is — plus the
 * period summary checked against Sales Stats and the iPaymu reconciliation run. Read only; amounts are formatted only.
 */
const PAGE_SIZE = 50;
const VIEWS = ['receipts', 'wallet', 'refunds'];
const GROUPS = ['store', 'line', 'client', 'method'];
const SPLIT_KEYS = ['sellerShare', 'affiliate', 'walletDeposit', 'tax', 'supplierCost', 'nodekptCertain', 'nodekptProvisional', 'unknown'];
const CHECK_ICON = { MATCHED: CheckCircle2, DIFFERENT: AlertTriangle, NO_RUN: CircleDashed };
const CHECK_TONE = { MATCHED: 'VERIFIED', DIFFERENT: 'MISMATCH', NO_RUN: 'NO_DATA' };

function SplitLine({ split }) {
  const t = useTranslations('financeCenter');
  const parts = SPLIT_KEYS.filter(k => split[k] !== '0.00');
  return (
    <span className={s.muted}>
      {t('origin.splitLabel')}{' '}
      {parts.map((k, i) => <span key={k}>{i > 0 ? ' · ' : ''}{t(`origin.split.${k}`)} <Money value={split[k]} /></span>)}
    </span>
  );
}

function CheckChip({ status }) {
  const t = useTranslations('financeCenter');
  const Icon = CHECK_ICON[status];
  return <Chip status={CHECK_TONE[status]} label={<>{Icon && <Icon size={12} aria-hidden="true" />}{t(`origin.checkStatus.${status}`)}</>} />;
}

function Receipts({ rows }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const purpose = useLabel('origin.purpose');
  const note = useLabel('origin.note');
  const verdict = useLabel('recon.overall');
  const settlement = useLabel('origin.settlement');
  const head = [
    ['at', t('origin.col.at')], ['c', t('origin.col.client')], ['p', t('origin.col.purpose')], ['m', t('origin.col.method')], ['g', t('origin.col.gross'), true],
    ['fee', t('origin.col.fee'), true], ['net', t('origin.col.net'), true], ['st', t('origin.col.settlement')], ['ip', t('origin.col.ipaymu')],
  ];
  return (
    <Table head={head}>
      {rows.map((r, n) => (
        // a manual mark-paid reference may cover several payments, so the reference alone is not unique
        <Fragment key={`${n}-${r.gateway}-${r.reference}`}>
          <tr>
            <td>{f.date(r.at)}</td>
            <td>{r.client ? <>{r.client.name}<br /><span className={s.muted}>{r.client.email}</span></> : '—'}</td>
            <td>
              <strong>{purpose(r.purpose)}</strong>
              {r.items.map(i => <span key={i.transactionId} className={s.muted}><br />{[i.orderNumber, i.packageName, i.storeName].filter(Boolean).join(' · ') || i.transactionId}</span>)}
            </td>
            <td>{r.method || '—'}</td>
            <td className={s.right}>
              <Money value={r.grossIdr} />
              {/* Fee and net are iPaymu's; when iPaymu's gross differs (e.g. the buyer paid the fee on top) show it */}
              {r.ipaymu && r.ipaymu.grossIdr !== r.grossIdr && <span className={s.muted}><br />{t('origin.ipaymuGross')} <Money value={r.ipaymu.grossIdr} /></span>}
            </td>
            <td className={s.right}>{r.ipaymu ? <Money value={r.ipaymu.feeIdr} /> : '—'}</td>
            <td className={s.right}>{r.ipaymu ? <Money value={r.ipaymu.netIdr} /> : '—'}</td>
            <td>{r.ipaymu?.settlement ? settlement(r.ipaymu.settlement) : '—'}</td>
            <td>{r.ipaymu ? (r.ipaymu.overallStatus ? <Chip status={r.ipaymu.overallStatus} label={verdict(r.ipaymu.overallStatus)} /> : <span className={s.muted}>{t('origin.notReconciled')}</span>) : <span className={s.muted}>{t('origin.notImported')}</span>}</td>
          </tr>
          <tr>
            <td colSpan={9}>
              <SplitLine split={r.split} />
              {r.notes.length > 0 && <><br /><span className={s.hint}>{r.notes.map(n => note(n)).join(' ')}</span></>}
            </td>
          </tr>
        </Fragment>
      ))}
    </Table>
  );
}

function OtherRows({ view, rows }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const note = useLabel('origin.note');
  const head = view === 'wallet'
    ? [['at', t('origin.col.at')], ['c', t('origin.col.client')], ['i', t('origin.col.item')], ['a', t('origin.col.wallet'), true], ['n', t('origin.col.note')]]
    : [['at', t('origin.col.at')], ['c', t('origin.col.client')], ['i', t('origin.col.item')], ['a', t('origin.col.refund'), true], ['o', t('origin.col.origin')]];
  return (
    <Table head={head}>
      {rows.map((r, n) => (
        <tr key={`${r.transactionId || r.orderId}-${n}`}>
          <td>{f.date(r.at)}</td>
          <td>{r.client ? <>{r.client.name}<br /><span className={s.muted}>{r.client.email}</span></> : '—'}</td>
          <td>{[r.orderNumber, r.packageName, r.storeName].filter(Boolean).join(' · ') || '—'}</td>
          <td className={s.right}><Money value={view === 'wallet' ? r.walletIdr : r.amountIdr} /></td>
          <td>{view === 'wallet' ? note(r.note) : <span className={s.mono}>{r.originReference || t('origin.noOrigin')}</span>}</td>
        </tr>
      ))}
    </Table>
  );
}

function Summary({ period }) {
  const t = useTranslations('financeCenter');
  const groupLabel = useLabel('origin.line');
  const [groupBy, setGroupBy] = useState('store');
  const resource = useResource(`${API}/fund-origin/summary${query({ ...period, groupBy })}`);
  const head = [
    ['k', t(`origin.groupBy.${groupBy}`)], ['in', t('origin.col.in'), true], ['h', t('origin.col.held'), true], ['c', t('origin.split.nodekptCertain'), true],
    ['p', t('origin.split.nodekptProvisional'), true], ['u', t('origin.split.unknown'), true], ['s', t('origin.split.supplierCost'), true], ['n', t('origin.col.count'), true],
  ];
  return (
    <section className={s.section} aria-label={t('origin.summaryTitle')}>
      <div className={s.sectionHead}>
        <h3 className={s.h2}>{t('origin.summaryTitle')}</h3>
        <Field label={t('origin.groupByLabel')}>
          <select className={s.input} value={groupBy} onChange={e => setGroupBy(e.target.value)}>{GROUPS.map(g => <option key={g} value={g}>{t(`origin.groupBy.${g}`)}</option>)}</select>
        </Field>
      </div>
      <Resource resource={resource}>
        {data => (
          <div className={s.stack}>
            <Table head={head} foot={(
              <tfoot>
                <tr>
                  <th scope="row">{t('origin.total')}</th>
                  <td className={s.right}><Money value={data.totals.inIdr} /></td><td className={s.right}><Money value={data.totals.heldIdr} /></td>
                  <td className={s.right}><Money value={data.totals.nodekptCertainIdr} /></td><td className={s.right}><Money value={data.totals.nodekptProvisionalIdr} /></td>
                  <td className={s.right}><Money value={data.totals.unknownIdr} /></td><td className={s.right}><Money value={data.totals.supplierCostIdr} /></td>
                  <td className={s.right}>{data.totals.count}</td>
                </tr>
              </tfoot>
            )}>
              {data.groups.map(g => (
                <tr key={g.key}>
                  <td>{g.label || groupLabel(g.key)}</td>
                  <td className={s.right}><Money value={g.inIdr} /></td><td className={s.right}><Money value={g.heldIdr} /></td>
                  <td className={s.right}><Money value={g.nodekptCertainIdr} /></td><td className={s.right}><Money value={g.nodekptProvisionalIdr} /></td>
                  <td className={s.right}><Money value={g.unknownIdr} /></td><td className={s.right}><Money value={g.supplierCostIdr} /></td>
                  <td className={s.right}>{g.count}</td>
                </tr>
              ))}
            </Table>
            <dl className={s.kv}>
              <div><dt>{t('origin.ipaymuFee')}</dt><dd><Money value={data.totals.ipaymuFeeIdr} /></dd></div>
              <div><dt>{t('origin.ipaymuFeeBorne')}</dt><dd><Money value={data.totals.ipaymuFeeBorneIdr} /></dd></div>
              <div><dt>{t('origin.certainAfterFee')}</dt><dd><Money value={data.totals.nodekptCertainAfterFeeIdr} /></dd></div>
              <div><dt>{t('origin.refunds')}</dt><dd><Money value={data.totals.refundsIdr} /></dd></div>
              <div><dt>{t('origin.unknownOrigin')}</dt><dd><Money value={data.totals.unknownOriginIdr} /></dd></div>
            </dl>
            <div className={s.stack}>
              <h4 className={s.h3}>{t('origin.checkTitle')}</h4>
              <p className={s.row}>
                <span>{t('origin.checkSales')}</span><CheckChip status={data.check.sales.status} />
                <span className={s.muted}>{t('origin.checkSalesDetail')} <Money value={data.check.sales.fundOriginInIdr} /> · <Money value={data.check.sales.salesCashInIdr} /> · {t('origin.difference')} <Money value={data.check.sales.differenceIdr} /></span>
                {data.check.sales.notInSalesStatsIdr !== '0.00' && <span className={s.muted}>{t('origin.notInSalesStats')} <Money value={data.check.sales.notInSalesStatsIdr} /></span>}
              </p>
              <p className={s.row}>
                <span>{t('origin.checkIpaymu')}</span><CheckChip status={data.check.ipaymu.status} />
                {data.check.ipaymu.status === 'NO_RUN'
                  ? <span className={s.muted}>{data.check.ipaymu.reason === 'window_too_long' ? t('origin.noRunTooLong', { days: data.check.ipaymu.maxDays }) : t('origin.noRun')}</span>
                  : <span className={s.muted}>{t('origin.checkIpaymuDetail')} <Money value={data.check.ipaymu.ipaymuInIdr} /> · <Money value={data.check.ipaymu.bridgeInIdr} /> · {t('origin.difference')} <Money value={data.check.ipaymu.differenceIdr} /></span>}
              </p>
            </div>
          </div>
        )}
      </Resource>
    </section>
  );
}

export default function FundOriginTab() {
  const t = useTranslations('financeCenter');
  const [draft, setDraft] = useState({ from: '', to: '', q: '' });
  const [filters, setFilters] = useState({ from: '', to: '', q: '' });
  const [view, setView] = useState('receipts');
  const [page, setPage] = useState(1);
  const resource = useResource(`${API}/fund-origin${query({ ...filters, view, page, pageSize: PAGE_SIZE })}`);
  const apply = event => { event.preventDefault(); setFilters(draft); setPage(1); };
  const period = { from: filters.from, to: filters.to };
  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('origin.notice')}</p>
      <form className={s.row} onSubmit={apply}>
        <Field label={t('common.from')}><input className={s.input} type="date" value={draft.from} onChange={e => setDraft({ ...draft, from: e.target.value })} /></Field>
        <Field label={t('common.to')}><input className={s.input} type="date" value={draft.to} onChange={e => setDraft({ ...draft, to: e.target.value })} /></Field>
        <Field label={t('origin.search')} grow><input className={s.input} maxLength={100} value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} placeholder={t('origin.searchPlaceholder')} /></Field>
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`}>{t('origin.apply')}</button>
        <a className={s.btn} href={`${API}/reports/fund-origin${query({ ...filters, view, format: 'csv' })}`} download>{t('origin.exportCsv')}</a>
      </form>
      <div className={s.row} role="group" aria-label={t('origin.viewLabel')}>
        {VIEWS.map(v => (
          <button key={v} type="button" className={`${s.btn} ${s.btnSmall} ${v === view ? s.btnPrimary : ''}`} aria-pressed={v === view} onClick={() => { setView(v); setPage(1); }}>{t(`origin.view.${v}`)}</button>
        ))}
      </div>
      <Resource resource={resource}>
        {data => (
          <section className={s.section} aria-label={t(`origin.view.${view}`)}>
            <p className={s.hint}>{t(`origin.viewHint.${view}`, { from: data.window.from, to: data.window.to })}</p>
            {view === 'receipts' ? <Receipts rows={data.rows} /> : <OtherRows view={view} rows={data.rows} />}
            {data.rows.length === 0 && <p className={s.hint}>{t('origin.empty')}</p>}
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </section>
        )}
      </Resource>
      <Summary period={period} />
    </div>
  );
}
