// Graphs tab helpers (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-graphs-design.md).
// Tests: tests/usage-graph.test.mjs. Times are ms; network is bits/s, disk I/O bytes/s, memory bytes.

const GiB = 2 ** 30;
const MiB = 2 ** 20;
const WIB_OFFSET = 7 * 3600e3;
const TZ = 'Asia/Jakarta';
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Pick the hypervisor RRD when present, else our stored samples (no disk I/O there). */
export function chartData(series) {
  const rrd = series?.rrd;
  if (rrd && Array.isArray(rrd.points) && rrd.points.length >= 2) {
    const points = rrd.points.map((p) => ({
      t: Date.parse(p.t), cpu: num(p.cpu), memUsed: num(p.memUsed), memTotal: num(p.memTotal),
      netIn: num(p.netIn) == null ? null : p.netIn * 8, netOut: num(p.netOut) == null ? null : p.netOut * 8,
      diskRead: num(p.diskRead), diskWrite: num(p.diskWrite),
    }));
    return { source: 'rrd', step: rrd.step, points, hasDiskIo: points.some((p) => p.diskRead != null || p.diskWrite != null) };
  }
  const list = Array.isArray(series?.points) ? series.points : [];
  if (series?.bucket === 'daily') {
    return { source: 'stored', step: 86400, hasDiskIo: false, points: list.map((p) => ({
      t: Date.parse(p.t), cpu: num(p.cpuAvg), memUsed: num(p.ramAvg) == null ? null : p.ramAvg * MiB, memTotal: null,
      netIn: (Number(p.rx) * 8) / 86400, netOut: (Number(p.tx) * 8) / 86400, diskRead: null, diskWrite: null,
    })) };
  }
  const rate = (cur, prev, dt) => {
    if (prev == null || !(dt > 0)) return null;
    const d = Number(cur) - Number(prev);
    return d < 0 ? null : (d * 8) / dt; // counter went down → VM rebooted → unknown
  };
  return { source: 'stored', step: 300, hasDiskIo: false, points: list.map((p, i) => {
    const prev = list[i - 1];
    const dt = prev ? (Date.parse(p.t) - Date.parse(prev.t)) / 1000 : 0;
    return {
      t: Date.parse(p.t), cpu: num(p.cpu),
      memUsed: num(p.ramUsed) == null ? null : p.ramUsed * MiB, memTotal: num(p.ramTotal) == null ? null : p.ramTotal * MiB,
      netIn: rate(p.rx, prev?.rx, dt), netOut: rate(p.tx, prev?.tx, dt), diskRead: null, diskWrite: null,
    };
  }) };
}

/** 0..top in round steps (1/2/2.5/5 × 10^n), at most `intervals` steps, the tightest top wins. */
export function niceTicks(max, intervals = 4) {
  if (!(max > 0)) return [0, 1];
  const mag = 10 ** Math.floor(Math.log10(max / intervals));
  let best = null;
  for (const m of [1, 2, 2.5, 5, 10, 20, 25, 50]) {
    const s = m * mag, n = Math.ceil(max / s - 1e-9);
    if (n <= intervals && (!best || n * s < best.top - 1e-9)) best = { s, n, top: n * s };
  }
  return Array.from({ length: best.n + 1 }, (_, i) => Number((i * best.s).toPrecision(12)));
}

const UNITS = {
  bits: [[1, 'bps'], [1e3, 'Kbps'], [1e6, 'Mbps'], [1e9, 'Gbps']],
  bytes: [[1, 'B/s'], [1024, 'KB/s'], [MiB, 'MB/s'], [GiB, 'GB/s']],
  mem: [[1, 'B'], [1024, 'KB'], [MiB, 'MB'], [GiB, 'GB']],
};
const trim = (v) => String(Number(v.toFixed(2)));
function unitFor(kind, v) {
  const list = UNITS[kind];
  let u = list[0];
  for (const x of list) if (Math.abs(v) >= x[0]) u = x;
  return u;
}
const fmtUnit = (kind) => (v) => { const [div, suffix] = unitFor(kind, v); return `${trim(v / div)} ${suffix}`; };
export const fmtBitRate = fmtUnit('bits');
export const fmtByteRate = fmtUnit('bytes');
export function fmtMem(v) { return v >= GiB ? `${trim(v / GiB)} GB` : `${Math.round(v / MiB)} MB`; }
export const fmtPct = (v) => `${trim(v)}%`;

/** Y-axis ticks [{ v, label }] in one unit chosen by the max, so the labels stay round. */
export function axisTicks(max, kind) {
  if (kind === 'pct') return niceTicks(100).map((v) => ({ v, label: `${v}%` }));
  const [div, suffix] = unitFor(kind, max > 0 ? max : 1);
  return niceTicks(max / div).map((v) => ({ v: v * div, label: `${trim(v)} ${suffix}` }));
}

const STEPS = [1, 2, 5, 10, 15, 20, 30, 60, 120, 180, 240, 360, 720, 1440, 2880, 10080, 20160, 43200].map((m) => m * 60e3);
/** Round WIB times inside [start, end], at most `max` of them. */
export function timeTicks(start, end, max = 6) {
  for (const step of STEPS) {
    const out = [];
    for (let t = Math.ceil((start + WIB_OFFSET) / step) * step - WIB_OFFSET; t <= end; t += step) out.push(t);
    if (out.length <= max) return out;
  }
  return [start, end];
}

const fmts = new Map();
function dtf(locale, opts) {
  const key = locale + JSON.stringify(opts);
  if (!fmts.has(key)) fmts.set(key, new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', { timeZone: TZ, ...opts }));
  return fmts.get(key);
}
const CLOCK = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
const DAY = { day: 'numeric', month: 'short' };
const isShort = (range) => range === '1h' || range === '24h';
/** Axis label: WIB clock for 1h/24h, day + month for longer ranges. */
export function fmtTime(ms, range, locale) { return dtf(locale, isShort(range) ? CLOCK : DAY).format(ms); }
/** Tooltip / table time: day + month, plus the WIB clock unless the data is daily. */
export function fmtWhen(ms, step, locale) { return dtf(locale, step >= 86400 ? DAY : { ...DAY, ...CLOCK }).format(ms) + (step >= 86400 ? '' : ' WIB'); }

export function summarize(values) {
  const v = (values || []).filter((x) => num(x) != null);
  if (!v.length) return null;
  return { latest: v.at(-1), avg: v.reduce((a, b) => a + b, 0) / v.length, max: Math.max(...v) };
}
