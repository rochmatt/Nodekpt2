// node --test tests/usage-graph.test.mjs
// Graphs tab helpers (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-graphs-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chartData, niceTicks, axisTicks, timeTicks, fmtTime, fmtBitRate, fmtByteRate, fmtMem, summarize } from '../src/app/lib/usageGraph.mjs';

const GB = 2 ** 30;
const iso = (ms) => new Date(ms).toISOString();
const T0 = Date.UTC(2026, 11, 3, 7, 0); // 14:00 WIB

test('RRD source: ms times, network turned into bits/s, disk I/O kept', () => {
  const d = chartData({ range: '1h', bucket: 'raw', points: [], rrd: { step: 60, points: [
    { t: iso(T0), cpu: 5, memUsed: 2 * GB, memTotal: 4 * GB, netIn: 1000, netOut: 500, diskRead: 2048, diskWrite: null },
    { t: iso(T0 + 60e3), cpu: 7, memUsed: 2 * GB, memTotal: 4 * GB, netIn: 2000, netOut: 0, diskRead: 0, diskWrite: 4096 },
  ] } });
  assert.equal(d.source, 'rrd');
  assert.equal(d.step, 60);
  assert.equal(d.hasDiskIo, true);
  assert.deepEqual(d.points[0], { t: T0, cpu: 5, memUsed: 2 * GB, memTotal: 4 * GB, netIn: 8000, netOut: 4000, diskRead: 2048, diskWrite: null });
});

test('stored raw fallback: rates from cumulative counters, a counter reset gives a gap, no disk I/O', () => {
  const p = (min, rx, tx) => ({ t: iso(T0 + min * 60e3), cpu: 1, ramUsed: 1024, ramTotal: 2048, rx: String(rx), tx: String(tx) });
  const d = chartData({ range: '1h', bucket: 'raw', points: [p(0, 1000, 0), p(5, 31000, 3000), p(10, 500, 600)], rrd: null });
  assert.equal(d.source, 'stored');
  assert.equal(d.step, 300);
  assert.equal(d.hasDiskIo, false);
  assert.equal(d.points[0].netIn, null);
  assert.equal(d.points[1].netIn, (30000 * 8) / 300);
  assert.equal(d.points[1].netOut, (3000 * 8) / 300);
  assert.equal(d.points[2].netIn, null); // VM rebooted → counter went down
  assert.equal(d.points[1].memUsed, GB);
  assert.equal(d.points[1].memTotal, 2 * GB);
  assert.equal(d.points[1].diskRead, null);
});

test('stored daily fallback: per-day bytes become an average bit rate', () => {
  const d = chartData({ range: '30d', bucket: 'daily', points: [
    { t: '2026-12-01', cpuAvg: 3, ramAvg: 512, rx: String(86400), tx: '0' },
    { t: '2026-12-02', cpuAvg: 4, ramAvg: 1024, rx: '0', tx: String(864000) },
  ] });
  assert.equal(d.step, 86400);
  assert.equal(d.points[0].t, Date.UTC(2026, 11, 1));
  assert.equal(d.points[0].netIn, 8);
  assert.equal(d.points[1].netOut, 80);
  assert.equal(d.points[1].memUsed, GB);
});

test('empty or missing series gives no points', () => {
  assert.deepEqual(chartData(null).points, []);
  assert.deepEqual(chartData({ points: [], rrd: null }).points, []);
});

test('niceTicks: round steps that cover the max', () => {
  assert.deepEqual(niceTicks(100), [0, 25, 50, 75, 100]);
  assert.deepEqual(niceTicks(7.3), [0, 2.5, 5, 7.5]);
  assert.deepEqual(niceTicks(1800), [0, 500, 1000, 1500, 2000]);
  assert.deepEqual(niceTicks(0), [0, 1]);
  const t = niceTicks(123456);
  assert.ok(t.at(-1) >= 123456 && t.length >= 3 && t.length <= 6);
});

test('axisTicks: round numbers in the unit the max calls for', () => {
  assert.deepEqual(axisTicks(39, 'pct').map((x) => x.label), ['0%', '25%', '50%', '75%', '100%']);
  assert.deepEqual(axisTicks(56000, 'bytes').map((x) => x.label), ['0 KB/s', '20 KB/s', '40 KB/s', '60 KB/s']);
  assert.deepEqual(axisTicks(36000, 'bits').map((x) => x.label), ['0 Kbps', '10 Kbps', '20 Kbps', '30 Kbps', '40 Kbps']);
  assert.deepEqual(axisTicks(3.2 * GB, 'mem').map((x) => x.label), ['0 GB', '1 GB', '2 GB', '3 GB', '4 GB']);
  assert.equal(axisTicks(56000, 'bytes').at(-1).v, 60 * 1024);
});

test('timeTicks: round WIB times inside the window, 3–7 of them', () => {
  const start = T0 + 3 * 60e3, end = start + 3600e3; // 14:03–15:03 WIB
  const t = timeTicks(start, end);
  assert.ok(t.length >= 3 && t.length <= 7, String(t.length));
  assert.ok(t.every((x) => x >= start && x <= end));
  assert.ok(t.every((x) => (x / 60e3) % 10 === 0)); // on 10-minute marks
  const phone = timeTicks(T0 + 7 * 60e3, T0 + 66 * 60e3, 3); // 1h on a phone: room for 3 labels
  assert.deepEqual(phone.map((x) => (x - T0) / 60e3), [20, 40, 60]);
  const day = timeTicks(T0 - 86400e3, T0);
  assert.ok(day.every((x) => ((x / 3600e3) + 7) % 2 === 0), 'whole even WIB hours');
  const week = timeTicks(T0 - 7 * 86400e3, T0);
  assert.ok(week.every((x) => ((x / 3600e3) + 7) % 24 === 0), 'WIB midnights');
});

test('fmtTime: WIB clock for short ranges, day + month for long ones', () => {
  assert.equal(fmtTime(T0 + 5 * 60e3, '1h', 'en'), '14:05');
  assert.equal(fmtTime(T0 + 5 * 60e3, '24h', 'id'), '14.05');
  assert.equal(fmtTime(T0, '7d', 'en'), 'Dec 3');
  assert.equal(fmtTime(T0, '30d', 'id'), '3 Des');
  assert.equal(fmtTime(Date.UTC(2026, 11, 3, 18, 0), '7d', 'en'), 'Dec 4'); // 01:00 WIB next day
});

test('unit formatters', () => {
  assert.equal(fmtBitRate(0), '0 bps');
  assert.equal(fmtBitRate(850), '850 bps');
  assert.equal(fmtBitRate(1500), '1.5 Kbps');
  assert.equal(fmtBitRate(12_000_000), '12 Mbps');
  assert.equal(fmtByteRate(512), '512 B/s');
  assert.equal(fmtByteRate(1536), '1.5 KB/s');
  assert.equal(fmtByteRate(5 * 1048576), '5 MB/s');
  assert.equal(fmtMem(1.5 * GB), '1.5 GB');
  assert.equal(fmtMem(512 * 1048576), '512 MB');
});

test('summarize ignores gaps', () => {
  assert.deepEqual(summarize([1, null, 3, 2]), { latest: 2, avg: 2, max: 3 });
  assert.equal(summarize([null, undefined]), null);
});
