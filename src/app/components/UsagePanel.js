'use client';

/**
 * UsagePanel — drop-in usage visualization for a VPS.
 *
 * Props:
 *  - fetchUrl: GET endpoint returning { series, bandwidth, snapshot }
 *  - refreshUrl: optional POST endpoint to force a fresh poll
 *  - allowRefresh: boolean
 *
 * Renders:
 *  - Bandwidth quota progress bar + warning banner (if >=80%)
 *  - Suspended banner (if bandwidth-suspended)
 *  - Stat tiles (current values): CPU, RAM, Disk, Net In, Net Out, Uptime
 *  - Range selector (1h / 24h / 7d / 30d / 90d) scoping 4 charts (CPU, memory, network, disk I/O)
 *    drawn from the hypervisor RRD when the API sends it, else from our stored samples.
 *
 * Pure SVG charts (UsageChart) — no chart library dependency.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, AlertTriangle, Ban, Activity, Cpu, MemoryStick, HardDrive, ArrowDownToLine, ArrowUpFromLine, Clock, Zap, Infinity as InfinityIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import TopupModal from './TopupModal';
import UsageChart from './UsageChart';
import { chartData, fmtBitRate, fmtByteRate, fmtMem, summarize } from '../lib/usageGraph.mjs';
import cs from './usageCharts.module.css';

const RANGES = [
  { key: '1h',  labelKey: 'range1h' },
  { key: '24h', labelKey: 'range24h' },
  { key: '7d',  labelKey: 'range7d' },
  { key: '30d', labelKey: 'range30d' },
  { key: '90d', labelKey: 'range90d' },
];

function fmtBytes(n) {
  const b = Number(n || 0);
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
  if (b < 1099511627776) return (b / 1073741824).toFixed(2) + ' GB';
  return (b / 1099511627776).toFixed(2) + ' TB';
}

function fmtUptime(sec, t) {
  const s = Number(sec || 0);
  if (s < 60) return t('upSec', { n: s });
  const m = Math.floor(s / 60);
  if (m < 60) return t('upMin', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('upHour', { h, m: m % 60 });
  const d = Math.floor(h / 24);
  return t('upDay', { d, h: h % 24 });
}

function StatTile({ icon: Icon, label, value, sub }) {
  return (
    <div data-usage-tile style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10,
      padding: 12, display: 'flex', flexDirection: 'column',
      gap: 4,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-tertiary)', fontSize: 12 }}>
        {Icon && <Icon size={14} />} {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </div>
  );
}

export default function UsagePanel({ fetchUrl, refreshUrl, allowRefresh = true, showHeader = true, vpsId, allowTopup = true }) {
  const t = useTranslations('usage');
  const [range, setRange] = useState('24h');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0); // only the latest range request may land
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [topupOpen, setTopupOpen] = useState(false);

  // First load shows the loading text; later loads keep the charts (dimmed, aria-busy).
  const load = useCallback(async () => {
    const n = ++seq.current;
    setBusy(true);
    setError('');
    try {
      const r = await api.get(`${fetchUrl}?range=${range}`);
      if (n === seq.current) setData(r);
    } catch (e) {
      if (n === seq.current) setError(e.message || t('loadFailed'));
    } finally {
      if (n === seq.current) { setLoading(false); setBusy(false); }
    }
  }, [fetchUrl, range, t]);

  useEffect(() => { load(); }, [load]);

  async function onRefresh() {
    if (!refreshUrl) return;
    setRefreshing(true);
    try {
      await api.post(refreshUrl);
      await load();
    } catch (e) {
      setError(e.message || t('refreshFailed'));
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>{t('loading')}</div>;
  }
  if (error && !data) {
    return <div style={{ padding: 24, color: '#ef4444', display: 'flex', alignItems: 'center', gap: 6 }}><AlertTriangle size={14} /> {error}</div>;
  }

  const { series, bandwidth, snapshot } = data || {};
  const points = series?.points || [];
  const isDaily = series?.bucket === 'daily';

  const rxVals = points.map((p) => Number(p.rx || 0));
  const txVals = points.map((p) => Number(p.tx || 0));

  const cd = chartData(series);
  const cpuMax = summarize(cd.points.map((p) => p.cpu))?.max;
  const stepText = (sec) => (sec >= 86400 ? t('stepDay', { n: Math.round(sec / 86400) })
    : sec >= 3600 ? t('stepHour', { n: Math.round(sec / 3600) }) : t('stepMin', { n: Math.max(1, Math.round(sec / 60)) }));
  const sourceNote = cd.source === 'rrd' ? t('sourceRrd', { step: stepText(cd.step) }) : isDaily ? t('sourceStoredDaily') : t('sourceStored');
  const CHARTS = [
    { id: 'cpu', title: t('chartCpu'), kind: 'pct', series: [{ key: 'cpu', label: 'CPU' }], fmtValue: (v) => `${v.toFixed(1)}%` },
    { id: 'mem', title: t('chartMem'), kind: 'mem', series: [{ key: 'memUsed', label: t('memUsed') }],
      fmtValue: (v, p) => (p.memTotal ? t('memOf', { used: fmtMem(v), total: fmtMem(p.memTotal) }) : fmtMem(v)) },
    { id: 'net', title: t('chartNet'), kind: 'bits', series: [{ key: 'netIn', label: t('netIn') }, { key: 'netOut', label: t('netOut'), dashed: true }], fmtValue: fmtBitRate },
    { id: 'disk', title: t('chartDisk'), kind: 'bytes', series: [{ key: 'diskRead', label: t('diskRead') }, { key: 'diskWrite', label: t('diskWrite'), dashed: true }],
      fmtValue: fmtByteRate, emptyText: cd.hasDiskIo ? null : t('diskIoNA') },
  ];

  // Bandwidth bar
  const bwUsed = Number(bandwidth?.usedBytes || 0);
  const bwQuota = Number(bandwidth?.quotaBytes || 0);
  const bwPct = bandwidth?.pct || 0;
  const bwSuspended = !!bandwidth?.suspendedAt;
  const bwWarn = bwPct >= 80 && !bwSuspended;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {showHeader && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div role="group" aria-label={t('rangeLabel')} style={{ display: 'flex', gap: 4, background: 'var(--bg-secondary)', padding: 3, borderRadius: 8 }}>
            {RANGES.map((r) => (
              <button key={r.key} type="button" data-usage-range={r.key} aria-pressed={range === r.key} className={cs.rangeBtn} onClick={() => setRange(r.key)}
                style={{
                  padding: '5px 12px', borderRadius: 6, border: 'none',
                  background: range === r.key ? 'var(--bg-card)' : 'transparent',
                  color: range === r.key ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  fontWeight: range === r.key ? 600 : 500,
                  fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap',
                  boxShadow: range === r.key ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                }}>
                {t(r.labelKey)}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {allowTopup && vpsId && !bandwidth?.unmetered && (
              <button onClick={() => setTopupOpen(true)}
                style={{
                  padding: '6px 12px', borderRadius: 6, border: 'none',
                  background: 'var(--accent-primary)', color: 'var(--text-inverse)',
                  fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  boxShadow: '0 1px 2px rgba(13,148,136,0.3)',
                }}>
                <Zap size={12} /> {t('topupBw')}
              </button>
            )}
            {allowRefresh && refreshUrl && (
              <button onClick={onRefresh} disabled={refreshing}
                style={{
                  padding: '6px 12px', borderRadius: 6,
                  border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--accent-primary)',
                  fontSize: 12, fontWeight: 600, cursor: refreshing ? 'wait' : 'pointer', whiteSpace: 'nowrap',
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                }}>
                <RefreshCw size={12} className={refreshing ? 'spin' : ''} />
                {refreshing ? t('refreshing') : t('refreshNow')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Suspended banner */}
      {bwSuspended && (
        <div style={{
          background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 8,
          padding: 12, display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap',
        }}>
          <Ban size={18} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13, flex: '1 1 200px', minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: 'var(--tw-red-800)' }}>{t('suspendedTitle')}</div>
            <div style={{ color: 'var(--tw-red-900)', marginTop: 2 }}>
              {t('suspendedCycle', { date: new Date(bandwidth.cycleEnd).toLocaleDateString('id-ID') })}
              {allowTopup && t('suspendedTopup')}
            </div>
          </div>
          {allowTopup && vpsId && (
            <button onClick={() => setTopupOpen(true)}
              style={{
                padding: '6px 12px', borderRadius: 6, border: 'none',
                background: '#dc2626', color: 'var(--text-inverse)', fontSize: 12, fontWeight: 600,
                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                flexShrink: 0,
              }}>
              <Zap size={12} /> {t('topupNow')}
            </button>
          )}
        </div>
      )}

      {/* 80% warning */}
      {bwWarn && (
        <div style={{
          background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8,
          padding: 12, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
        }}>
          <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0 }} />
          <div style={{ fontSize: 13, color: 'var(--tw-amber-800)', flex: '1 1 200px', minWidth: 0 }}>
            {t.rich('warnUsed', { pct: bwPct.toFixed(1), b: (c) => <strong>{c}</strong> })}
            {allowTopup ? t('warnTopup') : t('warnNoTopup')}
          </div>
          {allowTopup && vpsId && (
            <button onClick={() => setTopupOpen(true)}
              style={{
                padding: '5px 10px', borderRadius: 6, border: 'none',
                background: '#d97706', color: 'var(--text-inverse)', fontSize: 11, fontWeight: 600,
                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                flexShrink: 0,
              }}>
              <Zap size={11} /> {t('topup')}
            </button>
          )}
        </div>
      )}

      {/* Bandwidth meter */}
      {bandwidth && !bandwidth.unmetered && (
        <div style={{
          background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 16,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '2px 12px', marginBottom: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
              {t('cycleTitle')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              {new Date(bandwidth.cycleStart).toLocaleDateString('id-ID')} → {new Date(bandwidth.cycleEnd).toLocaleDateString('id-ID')}
            </div>
          </div>
          <div style={{
            position: 'relative', height: 10, background: 'var(--bg-secondary)', borderRadius: 999, overflow: 'hidden',
          }}>
            <div style={{
              position: 'absolute', left: 0, top: 0, bottom: 0,
              width: `${Math.min(100, bwPct)}%`,
              background: bwSuspended ? '#dc2626' : bwPct >= 80 ? '#d97706' : 'var(--accent-primary)',
              transition: 'width 0.3s',
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 8, fontSize: 12 }}>
            <span style={{ color: 'var(--text-muted-strong)', minWidth: 0 }}>
              {t.rich('usedOf', { used: fmtBytes(bwUsed), quota: fmtBytes(bwQuota), b: (c) => <strong>{c}</strong> })}
              {bandwidth?.extraQuotaBytes && Number(bandwidth.extraQuotaBytes) > 0 && (
                <span style={{ color: 'var(--accent-primary)', marginLeft: 6, fontSize: 11, fontWeight: 600 }}>
                  {t('extraTopup', { amount: fmtBytes(bandwidth.extraQuotaBytes) })}
                </span>
              )}
            </span>
            <span style={{ fontWeight: 600, color: bwSuspended ? 'var(--tw-red-600)' : bwPct >= 80 ? '#d97706' : 'var(--accent-primary)' }}>
              {bwPct.toFixed(1)}%
            </span>
          </div>
        </div>
      )}

      {bandwidth?.unmetered && (
        <div style={{
          background: 'var(--tw-green-50)', border: '1px solid var(--tw-green-200)', borderRadius: 8,
          padding: 10, fontSize: 13, color: 'var(--tw-green-800)', display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <InfinityIcon size={15} /> {t('unmetered')}
        </div>
      )}

      {/* Stat tiles — 128px min keeps them two-up on a 360px phone (was one tall
          column) and all six in one row on desktop (was 5 + an orphan). */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 128px), 1fr))', gap: 12,
      }}>
        <StatTile
          icon={Cpu}
          label="CPU"
          value={snapshot?.cpuPct != null ? snapshot.cpuPct.toFixed(1) + '%' : '—'}
          sub={cpuMax != null ? t('cpuMax', { pct: cpuMax.toFixed(1) }) : null}
        />
        <StatTile
          icon={MemoryStick}
          label="RAM"
          value={snapshot?.ramUsedMb != null ? (snapshot.ramUsedMb / 1024).toFixed(2) + ' GB' : '—'}
        />
        <StatTile
          icon={HardDrive}
          label="Disk"
          value={snapshot?.diskUsedGb != null ? snapshot.diskUsedGb.toFixed(1) + ' GB' : '—'}
        />
        <StatTile
          icon={ArrowDownToLine}
          label="Net In"
          value={fmtBytes(rxVals[rxVals.length - 1] || 0)}
          sub={isDaily ? t('dailyCumul') : t('sinceBoot')}
        />
        <StatTile
          icon={ArrowUpFromLine}
          label="Net Out"
          value={fmtBytes(txVals[txVals.length - 1] || 0)}
          sub={isDaily ? t('dailyCumul') : t('sinceBoot')}
        />
        <StatTile
          icon={Clock}
          label="Uptime"
          value={fmtUptime(snapshot?.uptimeSec, t)}
          sub={snapshot?.status || ''}
        />
      </div>

      {error && data && <div role="alert" style={{ fontSize: 12, color: 'var(--tw-red-600)', display: 'flex', alignItems: 'center', gap: 6 }}><AlertTriangle size={13} /> {error}</div>}

      <div data-usage-charts aria-busy={busy} className={cs.charts}>
        {CHARTS.map((c) => <UsageChart key={c.id} {...c} points={cd.points} range={series?.range || range} step={cd.step} />)}
      </div>
      <p data-usage-source className={cs.source}>{sourceNote}</p>

      <div style={{ fontSize: 11, color: '#94a3b8', textAlign: 'right' }}>
        {snapshot?.capturedAt ? t('updated', { date: new Date(snapshot.capturedAt).toLocaleString('id-ID') }) : t('neverPolled')}
        {' · '}
        {t('pollingNote')}
      </div>

      <TopupModal
        open={topupOpen}
        vpsId={vpsId}
        onClose={() => { setTopupOpen(false); load(); }}
      />

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
}
