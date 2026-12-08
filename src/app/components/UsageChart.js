'use client';

/**
 * One Graphs-tab time-series chart (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-graphs-design.md).
 * Drawn at the real container width so text keeps its size on phones; pointer + keyboard crosshair,
 * a screen-reader summary and an on-demand data table. Helpers: lib/usageGraph.mjs.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { axisTicks, fmtTime, fmtWhen, summarize, timeTicks } from '../lib/usageGraph.mjs';
import s from './usageCharts.module.css';

const H = 180, PAD_L = 64, PAD_R = 10, PAD_T = 10, PAD_B = 24;

/** series: [{ key, label, dashed? }] (≤ 2); fmtValue(v, point) → text; kind: pct | mem | bits | bytes. */
export default function UsageChart({ id, title, kind, series, points, range, step, fmtValue, emptyText }) {
  const t = useTranslations('usage');
  const locale = useLocale();
  const wrap = useRef(null);
  const [w, setW] = useState(0);
  const [hover, setHover] = useState(null);
  const [kbd, setKbd] = useState(false);
  const [open, setOpen] = useState(false);
  const descId = useId();
  const has = (p) => series.some((x) => p[x.key] != null);
  const empty = points.filter(has).length < 2;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [empty]);

  const legend = series.length > 1 && (
    <ul data-chart-legend className={s.legend}>
      {series.map((x, i) => (
        <li key={x.key}>
          <svg width="18" height="6" aria-hidden="true"><line x1="1" x2="17" y1="3" y2="3" className={`${s.key} ${i ? s.c2 : s.c1}`} strokeDasharray={x.dashed ? '5 4' : undefined} /></svg>
          {x.label}
        </li>
      ))}
    </ul>
  );
  const head = <figcaption className={s.head}><span className={s.title}>{title}</span>{legend}</figcaption>;
  if (empty) {
    return <figure data-usage-chart={id} className={s.chart}>{head}<p data-chart-empty className={s.empty}>{emptyText || t('noData')}</p></figure>;
  }

  const t0 = points[0].t, t1 = points.at(-1).t;
  const plotW = Math.max(1, w - PAD_L - PAD_R), plotH = H - PAD_T - PAD_B;
  const maxV = Math.max(0, ...points.flatMap((p) => series.map((x) => p[x.key] ?? 0)));
  const yTicks = axisTicks(maxV, kind);
  const top = yTicks.at(-1).v || 1;
  const X = (tm) => PAD_L + (t1 > t0 ? (tm - t0) / (t1 - t0) : 0) * plotW;
  const Y = (v) => PAD_T + plotH - (Math.min(v, top) / top) * plotH;
  const xTicks = timeTicks(t0, t1, Math.max(2, Math.min(6, Math.floor(plotW / 64))));
  const line = (key) => {
    let d = '', pen = false;
    for (const p of points) {
      if (p[key] == null) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p[key]).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const filled = points.filter((p) => p[series[0].key] != null);
  const base = (PAD_T + plotH).toFixed(1);
  const area = series.length === 1 && `M${X(filled[0].t).toFixed(1)},${base}${filled.map((p) => `L${X(p.t).toFixed(1)},${Y(p[series[0].key]).toFixed(1)}`).join('')}L${X(filled.at(-1).t).toFixed(1)},${base}Z`;

  const hi = hover != null && hover < points.length ? hover : null;
  const rowsAt = (p) => series.map((x) => ({ label: x.label, value: p[x.key] == null ? '—' : fmtValue(p[x.key], p) }));
  const tip = hi != null && { x: X(points[hi].t), when: fmtWhen(points[hi].t, step, locale), rows: rowsAt(points[hi]) };
  const nearest = (clientX) => {
    const x = clientX - wrap.current.getBoundingClientRect().left;
    const tm = t0 + ((x - PAD_L) / plotW) * (t1 - t0);
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(p.t - tm) < Math.abs(points[best].t - tm)) best = i; });
    return best;
  };
  const onKeyDown = (e) => {
    const last = points.length - 1;
    const moves = { ArrowLeft: hi == null ? last : Math.max(0, hi - 1), ArrowRight: hi == null ? last : Math.min(last, hi + 1), Home: 0, End: last };
    if (e.key === 'Escape') { setHover(null); return; }
    if (!(e.key in moves)) return;
    e.preventDefault();
    setKbd(true);
    setHover(moves[e.key]);
  };
  const summary = series.map((x) => {
    const sm = summarize(points.map((p) => p[x.key]));
    if (!sm) return '';
    const text = t('chartSummary', { latest: fmtValue(sm.latest, points.at(-1)), avg: fmtValue(sm.avg, {}), max: fmtValue(sm.max, {}) });
    return series.length > 1 ? `${x.label}: ${text}` : text;
  }).join(' ');
  const anchor = (x) => (x < PAD_L + 18 ? 'start' : x > w - PAD_R - 18 ? 'end' : 'middle');

  return (
    <figure data-usage-chart={id} className={s.chart}>
      {head}
      <div ref={wrap} data-chart-plot className={s.plot} tabIndex={0} role="group" aria-label={`${title}. ${t('chartKeys')}`} aria-describedby={descId}
        onPointerMove={(e) => { setKbd(false); setHover(nearest(e.clientX)); }} onPointerLeave={() => setHover(null)}
        onKeyDown={onKeyDown} onBlur={() => setHover(null)}>
        {w > 0 && (
          <svg width={w} height={H} className={s.svg} aria-hidden="true">
            {yTicks.map((y) => (
              <g key={y.v}>
                <line className={s.grid} x1={PAD_L} x2={w - PAD_R} y1={Y(y.v)} y2={Y(y.v)} />
                <text data-y-tick className={s.tick} x={PAD_L - 8} y={Y(y.v)} dy="0.32em" textAnchor="end">{y.label}</text>
              </g>
            ))}
            {xTicks.map((tm) => <text key={tm} data-x-tick className={s.tick} x={X(tm)} y={H - 6} textAnchor={anchor(X(tm))}>{fmtTime(tm, range, locale)}</text>)}
            {area && <path className={s.area} d={area} />}
            {series.map((x, i) => <path key={x.key} data-series={x.key} className={`${s.line} ${i ? s.c2 : s.c1}`} d={line(x.key)} strokeDasharray={x.dashed ? '5 4' : undefined} />)}
            {tip && (
              <g>
                <line data-chart-crosshair className={s.crosshair} x1={tip.x} x2={tip.x} y1={PAD_T} y2={PAD_T + plotH} />
                {series.map((x, i) => points[hi][x.key] != null && <circle key={x.key} className={i ? s.dot2 : s.dot1} cx={tip.x} cy={Y(points[hi][x.key])} r="4" />)}
              </g>
            )}
          </svg>
        )}
        <div data-chart-tooltip className={s.tooltip} aria-hidden="true" hidden={!tip}
          style={tip ? { left: tip.x, transform: `translateX(${tip.x > w * 0.6 ? 'calc(-100% - 12px)' : '12px'})` } : undefined}>
          {tip && <>
            <div className={s.tipTime}>{tip.when}</div>
            {tip.rows.map((r, i) => (
              <div key={r.label} className={s.tipRow}>
                <svg width="12" height="6" aria-hidden="true"><line x1="1" x2="11" y1="3" y2="3" className={`${s.key} ${i ? s.c2 : s.c1}`} strokeDasharray={series[i].dashed ? '3 2' : undefined} /></svg>
                <strong>{r.value}</strong>{series.length > 1 && <span>{r.label}</span>}
              </div>
            ))}
          </>}
        </div>
      </div>
      <p id={descId} className="sr-only">{summary}</p>
      <p data-chart-live className="sr-only" aria-live="polite">{kbd && tip ? `${tip.when}: ${tip.rows.map((r) => `${r.label} ${r.value}`).join(', ')}` : ''}</p>
      <details data-chart-table className={s.table} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>{t('showData')}</summary>
        {open && (
          <div className={s.tableWrap}>
            <table>
              <caption className="sr-only">{title}</caption>
              <thead><tr><th scope="col">{t('colTime')}</th>{series.map((x) => <th key={x.key} scope="col">{x.label}</th>)}</tr></thead>
              <tbody>{points.map((p) => <tr key={p.t}><td>{fmtWhen(p.t, step, locale)}</td>{rowsAt(p).map((r) => <td key={r.label}>{r.value}</td>)}</tr>)}</tbody>
            </table>
          </div>
        )}
      </details>
    </figure>
  );
}
