'use client';

/*
 * Sales board — /admin/sales. Data: GET /api/admin/sales/board.
 *
 * THESIS: a sales leaderboard. Who sold, who bought and what sold are ranked boards that show how
 *   each row moved against the period before, instead of a wall of same-size stat tiles.
 * OWN-WORLD: the NodeKPT "Mission Control" admin: white boards on the slate page, one hairline,
 *   teal only for NodeKPT's own store, orange for marketplace sellers, JetBrains Mono for every rupiah.
 * STORY: the owner reads this month's sales and NodeKPT's share against the same days of last month,
 *   sees who carried it, who bought and what sold, then checks money in and profit per line.
 * FIRST VIEWPORT: period control top right; the "Who sold" board: total sales and NodeKPT's share,
 *   the NodeKPT/seller split, then the ranked sellers with NodeKPT's product lines one click away.
 * FORM: leaderboard-first, 7th of 7 grounded structures, seed d70137b1.
 * FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
 */

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { AlertTriangle, ArrowDown, ArrowUp, ChevronRight, Minus, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api';
import s from './salesBoard.module.css';

const C_NODEKPT = '#0d9488';
const C_SELLER = '#c2410c';
const C_WALLET = '#0369a1';
const C_GATEWAY = '#9333ea';
const C_MIXED = '#94a3b8';

const RANGES = ['month', 'lastmonth', '30d', '7d', 'custom'];
const RANGE_KEY = { month: 'rMonth', lastmonth: 'rLastMonth', '30d': 'r30d', '7d': 'r7d', custom: 'rCustom' };

// Supplier names are admin-only (white-label) and stay out of the i18n payload.
const LINE_LABEL = {
  HETZNER_ROBOT: 'Hetzner bare metal',
  HETZNER_CLOUD: 'Hetzner Cloud',
  KIMSUFI_OVH: 'Kimsufi',
  WEBHORIZON_MONTHLY: 'WebHorizon',
  HOSTHATCH_MONTHLY: 'HostHatch',
  DATALIX_MONTHLY: 'Datalix',
  VULTR_MONTHLY: 'Vultr',
  VPSTTT_MONTHLY: 'VPSTTT',
  PROXY_9PROXY: 'Proxy · 9proxy',
  PROXY_711: 'Proxy · 711Proxy',
  CLOUDEKA: 'Cloudeka',
  QDE_MONTHLY: 'QDE',
  LUXVPS_MONTHLY: 'Luxvps',
};
const LINE_KEY = {
  AUTO: 'lineAuto', MANUAL: 'lineManual', BAREMETAL: 'lineBaremetal',
  MANUAL_INVOICE: 'lineManualInvoice', WINDOWS_FEE: 'lineWindowsFee', OTHER: 'lineOther',
};
const PROFIT_LINES = [
  { key: 'hetzner', name: 'Hetzner bare metal' },
  { key: 'hetznerCloud', name: 'Hetzner Cloud' },
  { key: 'hetznerShared', name: 'Hetzner · shared' },
  { key: 'kimsufi', name: 'Kimsufi' },
  { key: 'webhorizon', name: 'WebHorizon' },
  { key: 'hosthatch', name: 'HostHatch' },
  { key: 'datalix', name: 'Datalix' },
  { key: 'vultr', name: 'Vultr' },
  { key: 'vpsttt', name: 'VPSTTT' },
  { key: 'proxy9', name: '9proxy' },
  { key: 'proxy711', name: '711Proxy' },
];
const GATEWAY_LABEL = { ipaymu: 'iPaymu', cryptomus: 'Cryptomus', paypal: 'PayPal', manual: 'Manual', midtrans: 'Midtrans', xendit: 'Xendit', duitku: 'Duitku' };

const idr = (v) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Math.round(Number(v) || 0));
const axisShort = (v) => new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(v) || 0);
const pctTxt = (v) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(v)}%`;
const lineName = (t, line) => LINE_LABEL[line] || (LINE_KEY[line] ? t(LINE_KEY[line]) : line);

/** "1–7 Okt 2026" for a [from, to) window, in WIB. */
function rangeLabel(fromIso, toIso, locale) {
  const from = new Date(fromIso);
  const to = new Date(new Date(toIso).getTime() - 1);
  const fmt = (dt, o) => new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { timeZone: 'Asia/Jakarta', ...o }).format(dt);
  const full = { day: 'numeric', month: 'short', year: 'numeric' };
  const y = (dt) => fmt(dt, { year: 'numeric' });
  const m = (dt) => fmt(dt, { month: 'short' });
  const d = (dt) => fmt(dt, { day: 'numeric' });
  if (y(from) !== y(to)) return `${fmt(from, full)} – ${fmt(to, full)}`;
  if (m(from) !== m(to)) return `${fmt(from, { day: 'numeric', month: 'short' })} – ${fmt(to, full)}`;
  if (d(from) !== d(to)) return `${d(from)}–${fmt(to, full)}`;
  return fmt(to, full);
}

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Rows glide to their new rank when the period changes (FLIP on offsetTop). Positions are re-read
 * every render so an expanded sub-list never leaves stale offsets; only a new row order animates.
 */
function useFlip(signature) {
  const nodes = useRef(new Map());
  const last = useRef(new Map());
  const lastSig = useRef(signature);
  useLayoutEffect(() => {
    const next = new Map();
    nodes.current.forEach((el, key) => next.set(key, el.offsetTop));
    if (lastSig.current !== signature && !prefersReducedMotion()) {
      next.forEach((top, key) => {
        const before = last.current.get(key);
        const el = nodes.current.get(key);
        if (before != null && before !== top && el?.animate) {
          el.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'translateY(0)' }], { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        }
      });
    }
    last.current = next;
    lastSig.current = signature;
  });
  return useCallback((key) => (el) => {
    if (el) nodes.current.set(key, el);
    else nodes.current.delete(key);
  }, []);
}

function Delta({ cur, prev, t }) {
  const c = Number(cur) || 0;
  const p = Number(prev) || 0;
  if (!p) {
    if (!c) return <span className={`${s.delta} ${s.flat}`}>—</span>;
    return <span className={`${s.delta} ${s.up}`}>{t('deltaNew')}</span>;
  }
  const pct = ((c - p) / Math.abs(p)) * 100;
  if (Math.abs(pct) < 0.05) return <span className={`${s.delta} ${s.flat}`}><Minus size={13} aria-hidden="true" />0%</span>;
  const up = pct > 0;
  const txt = pctTxt(Math.abs(pct));
  return (
    <span className={`${s.delta} ${up ? s.up : s.down}`} aria-label={t(up ? 'rankUp' : 'rankDown', { n: txt })}>
      {up ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />}{txt}
    </span>
  );
}

function RankCell({ rank, prevRank, t }) {
  let move = null;
  if (rank && prevRank && prevRank !== rank) {
    const up = prevRank > rank;
    const n = Math.abs(prevRank - rank);
    move = (
      <span className={`${s.move} ${up ? s.up : s.down}`} aria-label={t(up ? 'rankUp' : 'rankDown', { n })} title={t(up ? 'rankUp' : 'rankDown', { n })}>
        {up ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />}{n}
      </span>
    );
  }
  return <td className={s.cRank}><span className={s.rankNo}>{rank || '–'}</span>{move}</td>;
}

function SplitBar({ segments }) {
  const total = segments.reduce((a, x) => a + Math.max(0, x.value), 0);
  return (
    <>
      <div className={s.splitBar} aria-hidden="true">
        {segments.filter((x) => x.value > 0).map((x) => (
          <span key={x.label} className={s.splitSeg} style={{ flexGrow: x.value, background: x.color }} />
        ))}
      </div>
      <div className={s.legend}>
        {segments.map((x) => (
          <span key={x.label} className={s.legendItem}>
            <span className={s.swatch} style={{ background: x.color }} aria-hidden="true" />
            {x.label} <strong className={s.mono}>{total > 0 ? pctTxt((Math.max(0, x.value) / total) * 100) : '0%'}</strong>
            <span className={s.mono}>{idr(x.value)}</span>
          </span>
        ))}
      </div>
    </>
  );
}

function ShareCell({ value, total, color }) {
  const pct = total > 0 && value > 0 ? (value / total) * 100 : 0;
  return (
    <td className={s.cShare}>
      <div className={s.share}>
        <div className={s.shareTrack} aria-hidden="true"><div className={s.shareFill} style={{ width: `${Math.min(100, pct)}%`, background: color }} /></div>
        <span className={s.shareTxt}>{pctTxt(pct)}</span>
      </div>
    </td>
  );
}

function CostCaseNote({ profit, t }) {
  const items = profit?.costCases || [];
  if (!items.length) return null;
  const included = items.filter(item => item.includedInCost);
  const known = included.every(item => item.amountIdr != null);
  return <span className={s.caseNote}>{included.length
    ? t(known ? 'caseIncluded' : 'caseUnknown', { amount: idr(included.reduce((sum, item) => sum + (item.amountIdr || 0), 0)) })
    : t('caseReview')}</span>;
}

function MarginValue({ margin, t }) {
  const known = margin?.state !== 'INCOMPLETE' && Number.isFinite(margin?.netIdr);
  return <span data-margin-state={known ? margin.state : 'INCOMPLETE'}>
    {known ? idr(margin.netIdr) : t('marginUnknown')}
    {known && margin.state === 'ESTIMATE' && <span className={s.cellNote}>{t('marginEstimate')}</span>}
  </span>;
}

function MarginCosts({ profit, name, t }) {
  if (!profit || profit.margin?.state !== 'INCOMPLETE') return null;
  const estimate = profit.margin.estimate;
  const money = value => value == null ? t('marginUnknown') : idr(value);
  return <tr className={s.caseRow}><td colSpan={8}>
    <details className={`${s.parts} ${s.caseDetails}`}>
      <summary><ChevronRight size={13} aria-hidden="true" />{t('marginCostTitle', { name })}</summary>
      <p>{t(profit.costBasis === 'SUPPLIER_INVOICE' ? 'invoiceCoverageHint' : 'lineUnknownCost')}</p>
      <dl className={s.partList}>
        <dt>{t('caseCost')}</dt><dd>{money(profit.cogsIdr)}</dd>
        <dt>{t('caseFee')}</dt><dd>{money(profit.cardFeeIdr)}</dd>
        <dt>{t('beforeMissingCosts')}</dt><dd>{money(profit.netIdr)}</dd>
      </dl>
      {estimate ? <>
        <p>{t('estimateScope')}</p>
        <dl className={s.partList}>
          <dt>{t('modelCost')}</dt><dd>{money(estimate.cogsIdr)}</dd>
          <dt>{t('modelFee')}</dt><dd>{money(estimate.cardFeeIdr)}</dd>
          <dt>{t('modelNet')}</dt><dd>{money(estimate.netIdr)}</dd>
        </dl>
      </> : <p>{t('estimateUnavailable')}</p>}
    </details>
  </td></tr>;
}

function MarginCases({ profit, name, t }) {
  const locale = useLocale();
  const items = profit?.costCases || [];
  if (!items.length) return null;
  const money = value => value == null ? t('caseUnknownAmount') : idr(value);
  const when = value => value ? new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23', timeZone: 'Asia/Jakarta',
  }).format(new Date(value)) + ' WIB' : '—';
  return <tr className={s.caseRow}><td colSpan={8}>
    <details className={`${s.parts} ${s.caseDetails}`}>
      <summary><ChevronRight size={13} aria-hidden="true" />{t('caseTitle', { name, count: items.length })}</summary>
      <p>{t('caseBasis')}</p>
      <dl className={s.partList}>
        <dt>{t('caseSales')}</dt><dd>{money(profit.revenueIdr - profit.refundIdr)}</dd>
        <dt>{t('caseCost')}</dt><dd>{money(profit.cogsIdr)}</dd>
        <dt>{t('caseFee')}</dt><dd>{money(profit.cardFeeIdr)}</dd>
        <dt>{t('caseOverhead')}</dt><dd>{money(profit.overheadIdr)}</dd>
        <dt>{t(profit.complete ? 'caseResult' : 'caseProvisional')}</dt><dd>{money(profit.netIdr)}</dd>
      </dl>
      <ul className={s.caseList}>{items.map((item, i) => <li key={i}>
        <strong>{item.orderNumber || t('caseNoOrder')} · #{item.serverNumber ?? '—'} — {money(item.amountIdr)}</strong>
        <span>{t('caseInvoice', { number: item.invoiceNumber, amount: new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-GB', { maximumFractionDigits: 6 }).format(Number(item.amountNative)), currency: item.currency })}</span>
        {item.legacyBuyerRelease && <span>{t('caseLegacyRelease')}</span>}
        <span>{t(item.includedInCost ? 'caseCostIncluded' : 'caseCostReview')}</span>
        <span>{t('caseFeeAmount', { amount: money(item.feeIdr) })}</span>
        <span>{t('caseCancelled', { when: when(item.cancelledAt) })}</span>
        <span>{t('casePeriod', { from: when(item.billedFrom), until: when(item.billedUntil) })}</span>
        <span className={item.timingEstimated ? s.caseNote : undefined}>{t(item.timingEstimated ? 'caseEstimated' : 'caseTimestamped')}</span>
        <span>{item.supplierConfirmedAt ? t('caseConfirmed', { when: when(item.supplierConfirmedAt) }) : t('caseUnconfirmed')}</span>
      </li>)}</ul>
      <p>{t('caseHistory')}</p>
      <a href="/admin/hetzner">{t('caseManage')}</a>
    </details>
  </td></tr>;
}

/* ───────────────────────── Who sold ───────────────────────── */
function SellersBoard({ data, t, prevLabel }) {
  const [linesOpen, setLinesOpen] = useState(false);
  const sum = data.summary.cur;
  const prev = data.summary.prev;
  const parts = sum.takeParts || {};
  const rows = data.sellers.filter((x) => x.sales !== 0 || (x.isPlatform && x.lines?.length));
  const gone = data.sellers.filter((x) => x.sales === 0 && x.prevSales > 0 && !(x.isPlatform && x.lines?.length));
  const flip = useFlip(rows.map((x) => x.key).join('|'));
  const total = Math.max(0, sum.sales);

  return (
    <section className={s.board} aria-labelledby="sb-sell">
      <div className={s.boardHead}>
        <h2 id="sb-sell" className={s.boardTitle}>{t('sellTitle')}</h2>
        <div className={s.totals}>
          <div>
            <div className={s.figLabel}>{t('totalSales')}</div>
            <div className={s.figValue}>{idr(sum.sales)}</div>
            <p className={s.figNote}>{t('salesBasis')}</p>
            <div className={s.figMeta}>
              <Delta cur={sum.sales} prev={prev.sales} t={t} />
              <span>{t('prevAmount', { amount: idr(prev.sales), range: prevLabel })}</span>
            </div>
          </div>
          <div>
            <div className={s.figLabel}>{t('take')}</div>
            <div className={s.figValue}><MarginValue margin={sum.margin} t={t} /></div>
            {sum.margin?.netIdr != null && prev.margin?.netIdr != null && <div className={s.figMeta}>
              <Delta cur={sum.margin.netIdr} prev={prev.margin.netIdr} t={t} />
              <span>{t('prevAmount', { amount: idr(prev.margin.netIdr), range: prevLabel })}</span>
            </div>}
            <details className={s.parts}>
              <summary><ChevronRight size={13} aria-hidden="true" />{t('showParts')}</summary>
              <dl className={s.partList}>
                <dt>{t('beforeMissingCosts')}</dt><dd>{idr(sum.take)}</dd>
                <dt>{t('partResellerNet')}</dt><dd>{idr(parts.resellerNet)}</dd>
                {parts.ownSales ? <><dt>{t('partOwnSales')}</dt><dd>{idr(parts.ownSales)}</dd></> : null}
                <dt>{t('partSellerFees')}</dt><dd>{idr(parts.sellerFees)}</dd>
                {parts.platformIncome ? <><dt>{t('partPlatformIncome')}</dt><dd>{idr(parts.platformIncome)}</dd></> : null}
              </dl>
              <p className={s.figNote}>{t('takeWhat')}</p>
            </details>
            {sum.unknownCostIdr > 0 && (
              <p className={s.figWarn}><AlertTriangle size={13} aria-hidden="true" />{t('unknownCost', { amount: idr(sum.unknownCostIdr) })}</p>
            )}
          </div>
        </div>
        <div className={s.cashGuard}>
          <strong>{t('cashGuardTitle')}</strong>
          <p>{t('cashGuardHint')}</p>
          <Link href="/admin/finance-center#providers" prefetch={false}>{t('viewProviderReserve')}</Link>
          <Link href="/admin/finance-center#safe" prefetch={false}>{t('viewSafeFunds')}</Link>
        </div>
        <div className={s.split}>
          <SplitBar segments={[
            { label: t('splitNodekpt'), value: sum.nodekptSales, color: C_NODEKPT },
            { label: t('splitSeller'), value: sum.sellerSales, color: C_SELLER },
          ]} />
        </div>
      </div>

      {rows.length === 0 && gone.length === 0 ? (
        <p className={s.empty}>{t('noSales')}</p>
      ) : (
        <div className={s.tableWrap}>
          <table className={`${s.rank} ${s.stackable}`}>
            <thead>
              <tr>
                <th scope="col">{t('colRank')}</th>
                <th scope="col">{t('colSeller')}</th>
                <th scope="col">{t('colShare')}</th>
                <th scope="col" className={s.r}>{t('colSales')}</th>
                <th scope="col" className={s.r}>{t('colChange')}</th>
                <th scope="col" className={s.r}>{t('colOrders')}</th>
                <th scope="col" className={s.r}>{t('colBuyers')}</th>
                <th scope="col" className={s.r}>{t('colTake')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <Fragment key={x.key}>
                  <tr ref={flip(x.key)}>
                    <RankCell rank={x.rank} prevRank={x.prevRank} t={t} />
                    <td className={s.cWho}>
                      <div className={s.who}>
                        <span className={s.whoName}>{x.isPlatform ? 'NodeKPT' : (x.name || t('lineOther'))}</span>
                        <span className={s.tag}>
                          <span className={s.dot} style={{ background: x.isPlatform ? C_NODEKPT : C_SELLER }} aria-hidden="true" />
                          {x.isPlatform ? t('tagNodekpt') : t('tagSeller')}
                        </span>
                        <span className={`${s.whoSub} ${s.mOnly}`}>
                          {x.orders} {t('colOrders').toLowerCase()} · {x.buyers} {t('colBuyers').toLowerCase()} · {t('colTake')} <MarginValue margin={x.margin} t={t} />
                        </span>
                        {x.isPlatform && x.lines?.length > 0 && (
                          <button type="button" className={s.expandBtn} aria-expanded={linesOpen} aria-controls="sb-lines" onClick={() => setLinesOpen((v) => !v)}>
                            <ChevronRight size={13} aria-hidden="true" />{t('showLines')}
                          </button>
                        )}
                      </div>
                    </td>
                    <ShareCell value={x.sales} total={total} color={x.isPlatform ? C_NODEKPT : C_SELLER} />
                    <td className={`${s.r} ${s.cAmount}`}>
                      <span className={s.num}>{idr(x.sales)}</span>
                      <span className={s.numSub}>{idr(x.prevSales)}</span>
                      <span className={s.mOnly}><Delta cur={x.sales} prev={x.prevSales} t={t} /></span>
                    </td>
                    <td className={`${s.r} ${s.dOnly}`}><Delta cur={x.sales} prev={x.prevSales} t={t} /></td>
                    <td className={`${s.r} ${s.num} ${s.dOnly}`}>{x.orders}</td>
                    <td className={`${s.r} ${s.num} ${s.dOnly}`}>{x.buyers}</td>
                    <td className={`${s.r} ${s.dOnly}`}>
                      <span className={s.num}><MarginValue margin={x.margin} t={t} /></span>
                      <span className={s.cellNote}>{x.isPlatform ? t(x.margin?.state === 'INCOMPLETE' ? 'marginIncomplete' : 'marginCashHint') : t('takeFee')}</span>
                    </td>
                  </tr>
                  {x.isPlatform && linesOpen && x.lines.map((l, i) => (
                    <Fragment key={`${x.key}:${l.line}`}><tr className={s.subRow} id={i === 0 ? 'sb-lines' : undefined}>
                      <td className={s.cRank} aria-hidden="true" />
                      <td className={`${s.cWho} ${s.subName}`}>
                        {lineName(t, l.line)}
                        {l.margin?.state === 'INCOMPLETE' && <span className={s.subHint}>{t(l.costUntracked ? 'lineUnknownCost' : 'marginIncomplete')}</span>}
                        {l.takeIn && <span className={s.subHint}>{t('lineTakeIn', { line: PROFIT_LINES.find((p) => p.key === l.takeIn)?.name || l.takeIn })}</span>}
                        {!l.sales && !l.prevSales && l.take < 0 && <span className={s.subHint}>{t('lineCostOnly')}</span>}
                      </td>
                      <td className={s.dOnly} />
                      <td className={`${s.r} ${s.cAmount}`}>
                        <span className={s.num}>{idr(l.sales)}</span>
                        <span className={s.numSub}>{idr(l.prevSales)}</span>
                        {l.take != null && <span className={`${s.cellNote} ${s.mOnly}`}>{t('colTake')} <MarginValue margin={l.margin} t={t} /><CostCaseNote profit={data.profit?.[l.profitLine]} t={t} /></span>}
                      </td>
                      <td className={`${s.r} ${s.dOnly}`}><Delta cur={l.sales} prev={l.prevSales} t={t} /></td>
                      <td className={s.dOnly} />
                      <td className={s.dOnly} />
                      <td className={`${s.r} ${s.dOnly}`}>
                        {l.take == null ? <span className={s.numSub}>—</span> : <span className={s.num}><MarginValue margin={l.margin} t={t} /></span>}
                        <CostCaseNote profit={data.profit?.[l.profitLine]} t={t} />
                      </td>
                    </tr>
                    {!l.takeIn && <>
                      <MarginCosts profit={data.profit?.[l.profitLine]} name={lineName(t, l.line)} t={t} />
                      <MarginCases profit={data.profit?.[l.profitLine]} name={lineName(t, l.line)} t={t} />
                    </>}
                    </Fragment>
                  ))}
                </Fragment>
              ))}
              {gone.map((x) => (
                <tr key={x.key} className={s.goneRow}>
                  <td className={s.cRank}><span className={s.rankNo}>–</span></td>
                  <td className={s.cWho}>
                    <div className={s.who}>
                      <span className={s.whoName}>{x.isPlatform ? 'NodeKPT' : (x.name || t('lineOther'))}</span>
                      <span className={s.whoSub}>{t('gone', { amount: idr(x.prevSales) })}</span>
                    </div>
                  </td>
                  <td className={s.dOnly} />
                  <td className={`${s.r} ${s.cAmount}`}><span className={s.num}>{idr(0)}</span></td>
                  <td className={`${s.r} ${s.dOnly}`}><Delta cur={0} prev={x.prevSales} t={t} /></td>
                  <td className={s.dOnly} /><td className={s.dOnly} /><td className={s.dOnly} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/* ───────────────────────── Who bought ───────────────────────── */
function BuyersBoard({ data, t, prevLabel }) {
  const sum = data.summary.cur;
  const prev = data.summary.prev;
  const flip = useFlip(data.buyers.map((b) => b.id).join('|'));
  const m = sum.methods || {};
  const methodLabel = { wallet: t('mWallet'), gateway: t('mGateway'), mixed: t('mMixed') };
  const methodColor = { wallet: C_WALLET, gateway: C_GATEWAY, mixed: C_MIXED };
  const segments = [
    { label: t('mWallet'), value: m.wallet || 0, color: C_WALLET },
    { label: t('mGateway'), value: m.gateway || 0, color: C_GATEWAY },
    ...(m.mixed > 0 ? [{ label: t('mMixed'), value: m.mixed, color: C_MIXED }] : []),
  ];
  return (
    <section className={s.board} aria-labelledby="sb-buy">
      <div className={s.boardHead}>
        <div className={s.boardTitleRow}>
          <h2 id="sb-buy" className={s.boardTitle}>{t('buyTitle')}</h2>
          {data.buyers.length > 0 && <span className={s.boardNote}>{t('topOf', { n: data.buyers.length, total: sum.buyers })}</span>}
        </div>
        <div className={s.facts}>
          <span className={s.fact}>{t('buyersCount', { n: sum.buyers })} <Delta cur={sum.buyers} prev={prev.buyers} t={t} /></span>
          <span className={s.fact}>{t('buyersNew', { n: sum.newBuyers })}</span>
          <span className={s.fact}>{t('buyersAvg', { amount: idr(sum.avgPerBuyer) })}</span>
          <span className={s.factMuted}>{t('buyersPrev', { n: prev.buyers, range: prevLabel })}</span>
        </div>
        {(m.wallet || m.gateway || m.mixed) ? (
          <div className={s.payWrap}>
            <div className={s.payTitle}>{t('payTitle')}</div>
            <div className={s.split}><SplitBar segments={segments} /></div>
          </div>
        ) : null}
      </div>
      {data.buyers.length === 0 ? (
        <p className={s.empty}>{t('noBuyers')}</p>
      ) : (
        <div className={s.tableWrap}>
          <table className={`${s.rank} ${s.stackable}`}>
            <thead>
              <tr>
                <th scope="col">{t('colRank')}</th>
                <th scope="col">{t('colBuyer')}</th>
                <th scope="col" className={s.r}>{t('colSpent')}</th>
                <th scope="col" className={s.r}>{t('colChange')}</th>
                <th scope="col" className={s.r}>{t('colOrders')}</th>
                <th scope="col">{t('colPaidWith')}</th>
              </tr>
            </thead>
            <tbody>
              {data.buyers.map((b) => (
                <tr key={b.id} ref={flip(b.id)}>
                  <RankCell rank={b.rank} prevRank={b.prevRank} t={t} />
                  <td className={s.cWho}>
                    <div className={s.who}>
                      <span className={s.whoName}>{b.name || b.email || b.id.slice(0, 8)}</span>
                      {b.email && b.name && <span className={s.whoSub}>{b.email}</span>}
                      {b.isNew && <span><span className={s.badge}>{t('badgeNew')}</span></span>}
                      <span className={`${s.whoSub} ${s.mOnly}`}>{b.orders} {t('colOrders').toLowerCase()} · {methodLabel[b.method] || b.method}</span>
                    </div>
                  </td>
                  <td className={`${s.r} ${s.cAmount}`}>
                    <span className={s.num}>{idr(b.sales)}</span>
                    <span className={s.numSub}>{idr(b.prevSales)}</span>
                    <span className={s.mOnly}><Delta cur={b.sales} prev={b.prevSales} t={t} /></span>
                  </td>
                  <td className={`${s.r} ${s.dOnly}`}><Delta cur={b.sales} prev={b.prevSales} t={t} /></td>
                  <td className={`${s.r} ${s.num} ${s.dOnly}`}>{b.orders}</td>
                  <td className={s.dOnly}>
                    <span className={s.tag}><span className={s.dot} style={{ background: methodColor[b.method] || C_MIXED }} aria-hidden="true" />{methodLabel[b.method] || b.method}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/* ───────────────────────── What sold ───────────────────────── */
function ProductsBoard({ data, t }) {
  const flip = useFlip(data.products.map((p) => p.key).join('|'));
  return (
    <section className={s.board} aria-labelledby="sb-prod">
      <div className={s.boardHead}>
        <h2 id="sb-prod" className={s.boardTitle}>{t('prodTitle')}</h2>
      </div>
      {data.products.length === 0 ? (
        <p className={s.empty}>{t('noProducts')}</p>
      ) : (
        <div className={s.tableWrap}>
          <table className={`${s.rank} ${s.stackable}`}>
            <thead>
              <tr>
                <th scope="col">{t('colRank')}</th>
                <th scope="col">{t('colProduct')}</th>
                <th scope="col" className={s.r}>{t('colSales')}</th>
                <th scope="col" className={s.r}>{t('colChange')}</th>
                <th scope="col" className={s.r}>{t('colOrders')}</th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((p) => {
                const key = p.key;
                return (
                  <tr key={key} ref={flip(key)}>
                    <RankCell rank={p.rank} prevRank={p.prevRank} t={t} />
                    <td className={s.cWho}>
                      <div className={s.who}>
                        <span className={s.whoName}>{p.line === 'HETZNER_ROBOT' && p.name === 'Server Auction' ? t('cpuUnknown') : (p.name || lineName(t, p.line))}</span>
                        <span className={s.tag}>
                          <span className={s.dot} style={{ background: p.isPlatform ? C_NODEKPT : C_SELLER }} aria-hidden="true" />
                          {lineName(t, p.line)} · {p.isPlatform ? 'NodeKPT' : (p.sellerName || t('tagSeller'))}
                        </span>
                        <span className={`${s.whoSub} ${s.mOnly}`}>{p.orders} {t('colOrders').toLowerCase()}</span>
                      </div>
                    </td>
                    <td className={`${s.r} ${s.cAmount}`}>
                      <span className={s.num}>{idr(p.sales)}</span>
                      <span className={s.numSub}>{idr(p.prevSales)}</span>
                      <span className={s.mOnly}><Delta cur={p.sales} prev={p.prevSales} t={t} /></span>
                    </td>
                    <td className={`${s.r} ${s.dOnly}`}><Delta cur={p.sales} prev={p.prevSales} t={t} /></td>
                    <td className={`${s.r} ${s.num} ${s.dOnly}`}>{p.orders}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/* ───────────────────────── Charts ───────────────────────── */
function Gridlines({ max }) {
  return [1, 0.5].map((f) => (
    <span key={f} className={s.gridLine} style={{ bottom: `${f * 100}%` }}>
      <span className={s.gridLabel}>{axisShort(max * f)}</span>
    </span>
  ));
}

function DailyChart({ data, t, locale }) {
  const cur = data.daily.cur;
  const prev = data.daily.prev;
  const total = (d) => Math.max(0, (d?.nodekpt || 0) + (d?.seller || 0));
  const max = Math.max(1, ...cur.map(total), ...prev.map(total));
  const h = (v) => `${(Math.max(0, v) / max) * 100}%`;
  const n = cur.length;
  const every = n <= 14 ? 1 : Math.ceil(n / 8);
  const dayFmt = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const nice = (iso) => dayFmt.format(new Date(`${iso}T00:00:00Z`));
  return (
    <section className={s.board} aria-labelledby="sb-daily">
      <div className={s.boardHead}>
        <h2 id="sb-daily" className={s.boardTitle}>{t('dailyTitle')}</h2>
        <p className={s.boardSub}>{t('dailySub')}</p>
      </div>
      <div className={s.chart}>
        <div className={s.legend} style={{ marginTop: 0, marginBottom: 14 }}>
          <span className={s.legendItem}><span className={s.swatch} style={{ background: C_NODEKPT }} aria-hidden="true" />{t('splitNodekpt')}</span>
          <span className={s.legendItem}><span className={s.swatch} style={{ background: C_SELLER }} aria-hidden="true" />{t('splitSeller')}</span>
          <span className={s.legendItem}><span className={s.swatchGhost} aria-hidden="true" />{t('legendPrev')}</span>
        </div>
        <div className={s.plot}>
          <div className={s.bars} role="list">
            <Gridlines max={max} />
            {cur.map((d, i) => {
              const p = prev[i];
              const tip = t('dayTip', { day: nice(d.day), total: idr(d.nodekpt + d.seller), nodekpt: idr(d.nodekpt), seller: idr(d.seller), prev: p ? idr(p.nodekpt + p.seller) : '—' });
              const edge = i < n / 4 ? s.tipL : i >= (3 * n) / 4 ? s.tipR : '';
              return (
                <div key={d.day} className={`${s.col} ${edge}`} role="listitem" tabIndex={0} aria-label={tip} data-tip={tip}>
                  <div className={s.stack}>
                    {p && total(p) > 0 && <span className={s.ghost} style={{ height: h(total(p)) }} />}
                    <span className={s.bar} style={{ height: h(d.seller), background: C_SELLER }} />
                    <span className={s.bar} style={{ height: h(d.nodekpt), background: C_NODEKPT }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className={s.axis} aria-hidden="true">
            {cur.map((d, i) => (
              <span key={d.day} className={s.axisLabel}>{i % every === 0 || i === n - 1 ? Number(d.day.slice(8)) : ''}</span>
            ))}
          </div>
        </div>
        <details className={s.tableToggle}>
          <summary>{t('asTable')}</summary>
          <div className={s.tableWrap}>
            <table className={s.rank}>
              <thead><tr><th scope="col">{t('colDay')}</th><th scope="col" className={s.r}>{t('splitNodekpt')}</th><th scope="col" className={s.r}>{t('splitSeller')}</th><th scope="col" className={s.r}>{t('colTotal')}</th><th scope="col" className={s.r}>{t('colPrevDay')}</th></tr></thead>
              <tbody>
                {cur.map((d, i) => (
                  <tr key={d.day}>
                    <td>{nice(d.day)}</td>
                    <td className={`${s.r} ${s.num}`}>{idr(d.nodekpt)}</td>
                    <td className={`${s.r} ${s.num}`}>{idr(d.seller)}</td>
                    <td className={`${s.r} ${s.num}`}>{idr(d.nodekpt + d.seller)}</td>
                    <td className={`${s.r} ${s.num}`}>{prev[i] ? idr(prev[i].nodekpt + prev[i].seller) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </section>
  );
}

function MonthlyChart({ data, t, locale }) {
  const months = data.monthly || [];
  const max = Math.max(1, ...months.map((m) => Math.max(0, m.nodekpt + m.seller)), ...months.map((m) => Math.max(0, m.margin?.netIdr || 0)));
  const h = (v) => `${(Math.max(0, v) / max) * 100}%`;
  const monFmt = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  const nice = (ym) => monFmt.format(new Date(`${ym}-01T00:00:00Z`));
  return (
    <section className={s.board} aria-labelledby="sb-month">
      <div className={s.boardHead}>
        <h2 id="sb-month" className={s.boardTitle}>{t('monthTitle')}</h2>
        <p className={s.boardSub}>{t('monthSub')}</p>
      </div>
      <div className={s.chart}>
        <div className={s.legend} style={{ marginTop: 0, marginBottom: 14 }}>
          <span className={s.legendItem}><span className={s.swatch} style={{ background: C_NODEKPT }} aria-hidden="true" />{t('splitNodekpt')}</span>
          <span className={s.legendItem}><span className={s.swatch} style={{ background: C_SELLER }} aria-hidden="true" />{t('splitSeller')}</span>
          <span className={s.legendItem}><span className={s.swatchLine} aria-hidden="true" />{t('take')}</span>
        </div>
        <div className={s.plot}>
          <div className={s.bars} role="list">
            <Gridlines max={max} />
            {months.map((m, i) => {
              const tip = t('monthTip', { month: `${nice(m.month)}${m.partial ? ` (${t('toDate')})` : ''}`, total: idr(m.nodekpt + m.seller), take: m.margin?.netIdr == null ? t('marginUnknown') : `${idr(m.margin.netIdr)}${m.margin.state === 'ESTIMATE' ? ` (${t('marginEstimate')})` : ''}` });
              const edge = i === 0 ? s.tipL : i === months.length - 1 ? s.tipR : '';
              return (
                <div key={m.month} className={`${s.col} ${edge}`} role="listitem" tabIndex={0} aria-label={tip} data-tip={tip}>
                  <div className={s.stack} style={{ maxWidth: 44 }}>
                    <span className={s.bar} style={{ height: h(m.seller), background: C_SELLER }} />
                    <span className={s.bar} style={{ height: h(m.nodekpt), background: C_NODEKPT }} />
                    {m.margin?.netIdr > 0 && <span className={s.take} style={{ bottom: h(m.margin.netIdr) }} />}
                  </div>
                </div>
              );
            })}
          </div>
          <div className={s.axis} aria-hidden="true">
            {months.map((m) => (
              <span key={m.month} className={s.axisLabel}>{nice(m.month)}{m.partial && <small>{t('toDate')}</small>}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Money in ───────────────────────── */
function CashIn({ data, t, prevLabel }) {
  const byGw = new Map();
  let internal = 0;
  for (const r of data.cashIn.cur) {
    if (r.gateway === 'internal-transfer') { internal += r.amount; continue; }
    const g = byGw.get(r.gateway) || { gateway: r.gateway, topup: 0, topupN: 0, direct: 0, directN: 0 };
    if (r.source === 'topup') { g.topup += r.amount; g.topupN += r.count; } else { g.direct += r.amount; g.directN += r.count; }
    byGw.set(r.gateway, g);
  }
  const rows = [...byGw.values()].sort((a, b) => (b.topup + b.direct) - (a.topup + a.direct));
  const total = rows.reduce((a, r) => a + r.topup + r.direct, 0);
  const prevTotal = data.cashIn.prev.filter((r) => r.gateway !== 'internal-transfer').reduce((a, r) => a + r.amount, 0);
  const name = (g) => GATEWAY_LABEL[g] || (g === 'other' ? t('gwOther') : g);
  return (
    <section className={s.board} aria-labelledby="sb-cash">
      <div className={s.boardHead}>
        <h2 id="sb-cash" className={s.boardTitle}>{t('cashTitle')}</h2>
        <p className={s.boardSub}>{t('cashSub')}</p>
      </div>
      {rows.length === 0 ? (
        <p className={s.empty}>{t('cashNone')}</p>
      ) : (
        <ul className={s.cashList}>
          {rows.map((r) => (
            <li key={r.gateway} className={s.cashRow}>
              <div className={s.cashHead}><span className={s.whoName}>{name(r.gateway)}</span><span className={s.num}>{idr(r.topup + r.direct)}</span></div>
              <div className={s.cashParts}>
                {r.topupN > 0 && <span>{t('colTopups')} <span className={s.mono}>{idr(r.topup)}</span> · {t('cashTx', { n: r.topupN })}</span>}
                {r.directN > 0 && <span>{t('colDirect')} <span className={s.mono}>{idr(r.direct)}</span> · {t('cashTx', { n: r.directN })}</span>}
              </div>
            </li>
          ))}
          <li className={`${s.cashRow} ${s.cashTotalRow}`}>
            <div className={s.cashHead}><span className={s.whoName}>{t('colTotal')}</span><span className={s.num}>{idr(total)}</span></div>
            <div className={s.cashParts}>
              <Delta cur={total} prev={prevTotal} t={t} />
              <span>{t('prevAmount', { amount: idr(prevTotal), range: prevLabel })}</span>
            </div>
          </li>
        </ul>
      )}
      {internal > 0 && <p className={s.cashNote}>{t('cashInternal', { amount: idr(internal) })}</p>}
    </section>
  );
}

/* ───────────────────────── Profit per line + running fleet ───────────────────────── */
function ProfitDetails({ data, t, ts }) {
  const [fleet, setFleet] = useState({ state: 'idle', data: null });
  const profit = data.profit || {};
  const tot = profit.total || {};
  const isIdle = (o) => ['revenueIdr', 'cogsIdr', 'refundIdr', 'netIdr', 'cardFeeIdr', 'failedCostIdr'].every((f) => !o?.[f]);
  const lines = PROFIT_LINES.filter((d) => profit[d.key]);
  const shown = lines.filter((d) => !isIdle(profit[d.key]));
  const idleNames = lines.filter((d) => isIdle(profit[d.key])).map((d) => d.name);
  const all = lines.map((d) => profit[d.key]);
  const sumAll = (f) => all.reduce((a, o) => a + (o?.[f] || 0), 0);
  const columns = [...shown.map((d) => ({ key: d.key, name: d.name, o: profit[d.key] })), { key: 'tot', name: ts('colTotal'), o: tot }];
  const cell = (v) => v == null ? '—' : idr(v);
  const metrics = [
    { k: 'basis', label: ts('rInvoiceBasis'), get: o => <span className={s.numSub}>{ts(o.costBasis === 'SUPPLIER_INVOICE' ? 'invoiceBasis' : o.costBasis === 'UNTRACKED' ? 'untrackedBasis' : 'estimateBasis')}{o.complete === false && <><br/>{ts('incompleteBasis')}</>}</span> },
    { k: 'rev', label: ts('rRevenue'), get: (o) => cell(o.revenueIdr) },
    { k: 'cogs', label: ts('rCogs'), get: (o) => cell(o.cogsIdr), muted: true },
    { k: 'estimate', label: ts('rEstimatedCogs'), get: o => cell(o.estimatedCogsIdr), muted: true },
    { k: 'difference', label: ts('rCogsDifference'), get: o => cell(o.cogsDifferenceIdr), muted: true },
    { k: 'gross', label: ts('rGross'), get: (o) => o.margin?.state === 'INCOMPLETE' ? t('marginUnknown') : <>{cell(o.grossIdr)}{o.grossPct != null && <span className={s.numSub}>{o.grossPct}%</span>}</>, strong: true },
    { k: 'card', label: ts('rCardFee', { pct: profit.hetznerCardFeePct ?? 0 }), get: (o) => (o.cardFeeIdr ? cell(o.cardFeeIdr) : '—'), muted: true },
    { k: 'oh', label: ts('rOverhead', { pct: profit.overheadPercent ?? 0 }), get: (o) => cell(o.overheadIdr), muted: true },
    { k: 'ref', label: ts('rRefund'), get: (o) => cell(o.refundIdr), muted: true },
    { k: 'fail', label: ts('rFailed'), get: (o) => (o.failedCostIdr == null ? '—' : cell(o.failedCostIdr)), muted: true },
    { k: 'net', label: ts('rNet'), get: (o) => <MarginValue margin={o.margin} t={t} />, strong: true },
  ];
  const loadFleet = (e) => {
    if (!e.currentTarget.open || fleet.state !== 'idle') return;
    setFleet({ state: 'loading', data: null });
    api.get('/api/admin/sales/stats')
      .then((d) => setFleet({ state: 'ok', data: d }))
      .catch(() => setFleet({ state: 'error', data: null }));
  };
  const fleetRows = fleet.data ? [
    { name: 'Hetzner bare metal', o: fleet.data.hetzner },
    { name: 'Hetzner Cloud', o: fleet.data.hetznerCloud },
    { name: 'Kimsufi', o: fleet.data.kimsufi },
    { name: 'WebHorizon', o: fleet.data.webhorizon },
    { name: 'HostHatch', o: fleet.data.hosthatch },
    { name: 'Datalix', o: fleet.data.datalix },
  ].filter((r) => r.o && r.o.fleetSize > 0) : [];

  return (
    <details className={s.details} onToggle={loadFleet}>
      <summary>
        <span>
          <span className={s.boardTitle} style={{ display: 'block' }}>{t('detailsTitle')}</span>
          <span className={s.boardSub} style={{ display: 'block' }}>{t('detailsSub')}</span>
        </span>
        <ChevronRight size={18} className={s.chev} aria-hidden="true" />
      </summary>
      <div className={s.detailsBody}>
        <p className={s.cashNote}>{ts('invoiceScope')}{profit.hetznerAccounting && <><br/>{ts('invoiceWindow', { from: profit.hetznerAccounting.from, until: profit.hetznerAccounting.until })}</>}</p>
        <div className={s.tableWrap}>
          <table className={`${s.rank} ${s.receipt}`} style={{ minWidth: 150 + columns.length * 118 }}>
            <thead>
              <tr>
                <th scope="col">{ts('colMetric')}</th>
                {columns.map((c) => <th key={c.key} scope="col" className={s.r}>{c.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.k} className={m.strong ? s.strong : m.muted ? s.muted : undefined}>
                  <th scope="row" style={{ background: 'transparent', fontSize: '0.85rem', color: m.muted ? undefined : 'var(--text-primary)' }}>{m.label}</th>
                  {columns.map((c) => (
                    <td key={c.key} className={`${s.r} ${s.num}`} style={m.k === 'net' || m.k === 'gross' ? { color: (m.k === 'net' ? c.o.netIdr : c.o.grossIdr) < 0 ? '#b91c1c' : c.o.complete === false ? '#a16207' : '#0f766e' } : undefined}>{m.get(c.o)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className={s.notes}>
          <li>{ts('pRevenueStatuses')}</li>
          <li>{ts('pOverheadNote')}</li>
          <li>{ts('pRefundRealized')}</li>
          {idleNames.length > 0 && <li>{ts('pIdleLines', { names: idleNames.join(', ') })}</li>}
          {sumAll('freeHours') > 0 && <li>{ts('pFreeHours', { h: sumAll('freeHours').toLocaleString('id-ID') })}</li>}
          {sumAll('refundExcludedIdr') > 0 && <li>{ts('pRefundExcluded', { v: idr(sumAll('refundExcludedIdr')) })}</li>}
          {sumAll('failedRevenueIdr') > 0 && <li>{ts('pFailedInfo', { v: idr(sumAll('failedRevenueIdr')) })}</li>}
          {sumAll('revenueUnknownCostIdr') > 0 && <li>{ts('pUnknownCost', { v: idr(sumAll('revenueUnknownCostIdr')) })}</li>}
        </ul>

        <div>
          <h3 className={s.subTitle}>{t('fleetTitle')}</h3>
          <p className={s.boardSub} style={{ marginTop: 0, marginBottom: 10 }}>{t('fleetSub')}</p>
          {fleet.state === 'loading' && <p className={s.boardSub}>{t('fleetLoading')}</p>}
          {fleet.state === 'error' && <p className={s.boardSub} style={{ color: '#b91c1c' }}>{t('fleetFail')}</p>}
          {fleet.state === 'ok' && (
            <div className={s.tableWrap}>
              <table className={s.rank}>
                <thead>
                  <tr><th scope="col">{t('colLine')}</th><th scope="col" className={s.r}>{t('colActive')}</th><th scope="col" className={s.r}>{t('colRunRate')}</th><th scope="col" className={s.r}>{t('colCost')}</th><th scope="col" className={s.r}>{t('colMargin')}</th></tr>
                </thead>
                <tbody>
                  {fleetRows.map((r) => (
                    <tr key={r.name}>
                      <td className={s.whoName}>{r.name}</td>
                      <td className={`${s.r} ${s.num}`}>{r.o.fleetSize}</td>
                      <td className={`${s.r} ${s.num}`}>{idr(r.o.monthlyRunRateIdr)}</td>
                      <td className={`${s.r} ${s.num}`}>{idr(r.o.monthlyCostIdr)}</td>
                      <td className={`${s.r} ${s.num}`}>{r.o.marginPct == null ? '—' : `${r.o.marginPct}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </details>
  );
}

function Skeleton() {
  return (
    <div className={s.skel} aria-busy="true">
      <div className={s.skelBlock} style={{ height: 64 }} />
      <div className={s.skelBlock} style={{ height: 360 }} />
      <div className={s.skelBlock} style={{ height: 280 }} />
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */
export default function SalesBoard() {
  const t = useTranslations('salesBoard');
  const ts = useTranslations('sales');
  const locale = useLocale();
  const [query, setQuery] = useState({ range: 'month', n: 0 });
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState({ from: '', to: '' });
  const [state, setState] = useState({ data: null, loading: true, error: false });

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ range: query.range });
    if (query.range === 'custom') { qs.set('from', query.from); qs.set('to', query.to); }
    api.get(`/api/admin/sales/board?${qs.toString()}`)
      .then((d) => { if (alive) setState({ data: d, loading: false, error: false }); })
      .catch(() => { if (alive) setState((p) => ({ ...p, loading: false, error: true })); });
    return () => { alive = false; };
  }, [query]);

  const load = (next) => {
    setState((p) => ({ ...p, loading: true, error: false }));
    setQuery((q) => ({ ...next, n: q.n + 1 }));
  };
  const choose = (range) => {
    if (range === 'custom') { setCustomOpen(true); return; }
    setCustomOpen(false);
    load({ range });
  };
  const draftOk = Boolean(draft.from && draft.to && draft.from <= draft.to);
  const applyCustom = () => { if (draftOk) load({ range: 'custom', from: draft.from, to: draft.to }); };
  const refresh = () => load({ ...query });

  const { data, loading, error } = state;
  if (!data) {
    if (error) {
      return (
        <div className={s.page}>
          <div className={s.error} role="alert">
            <AlertTriangle size={16} aria-hidden="true" /> {t('loadFail')}
            <button type="button" className={s.iconBtn} onClick={refresh}>{t('retry')}</button>
          </div>
        </div>
      );
    }
    return <Skeleton />;
  }

  const activeRange = customOpen ? 'custom' : query.range;
  const curLabel = rangeLabel(data.cur.from, data.cur.to, locale);
  const prevLabel = rangeLabel(data.prev.from, data.prev.to, locale);

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{t('title')}</h1>
        <p className={s.subtitle}>{t('subtitle')}</p>
        <div className={s.toolbar}>
          <div className={s.seg} role="group" aria-label={t('periodAria')}>
            {RANGES.map((r) => (
              <button key={r} type="button" className={s.segBtn} aria-pressed={activeRange === r} onClick={() => choose(r)}>
                {t(RANGE_KEY[r])}
              </button>
            ))}
          </div>
          <button type="button" className={s.iconBtn} onClick={refresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? s.spin : undefined} aria-hidden="true" />{t('refresh')}
          </button>
          <span className={s.compare} aria-live="polite">
            {loading ? t('updating') : `${curLabel} · ${t('compareTo', { range: prevLabel })}`}
          </span>
        </div>
        {customOpen && (
          <div className={s.custom}>
            <label>{t('from')}<input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} /></label>
            <label>{t('to')}<input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} /></label>
            <button type="button" className={s.applyBtn} disabled={!draftOk || loading} onClick={applyCustom}>{t('apply')}</button>
          </div>
        )}
      </header>

      {error && (
        <div className={s.error} role="alert">
          <AlertTriangle size={16} aria-hidden="true" /> {t('loadFail')}
          <button type="button" className={s.iconBtn} onClick={refresh}>{t('retry')}</button>
        </div>
      )}

      <div className={`${s.content} ${loading ? s.busy : ''}`} aria-busy={loading}>
        <SellersBoard data={data} t={t} prevLabel={prevLabel} />
        <BuyersBoard data={data} t={t} prevLabel={prevLabel} />
        <ProductsBoard data={data} t={t} />
        <div className={s.duo}>
          <DailyChart data={data} t={t} locale={locale} />
          <CashIn data={data} t={t} prevLabel={prevLabel} />
        </div>
        <MonthlyChart data={data} t={t} locale={locale} />
        <ProfitDetails data={data} t={t} ts={ts} />
        <section aria-labelledby="sb-defs">
          <h2 id="sb-defs" className={s.defsTitle}>{t('defTitle')}</h2>
          <ul className={s.defs}>
            <li>{t('def1')}</li>
            <li>{t('def2')}</li>
            <li>{t('def3')}</li>
            <li>{t('def4')}</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
