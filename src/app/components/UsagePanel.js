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
 *  - Sparkline tiles: CPU, RAM, Disk, Net In, Net Out, Uptime
 *  - Range selector (24h / 7d / 30d / 90d)
 *
 * Pure SVG sparklines — no chart library dependency.
 */
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, AlertTriangle, Ban, Activity, Cpu, MemoryStick, HardDrive, ArrowDownToLine, ArrowUpFromLine, Clock, Zap, Infinity as InfinityIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import TopupModal from './TopupModal';

const RANGES = [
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

function Sparkline({ values, color = '#0d9488', max, height = 40, width = 200 }) {
  const t = useTranslations('usage');
  if (!values || values.length < 2) {
    return (
      <div style={{
        height, width: '100%', display: 'flex', alignItems: 'center',
        justifyContent: 'center', color: '#94a3b8', fontSize: 11,
      }}>{t('noData')}</div>
    );
  }
  const m = max ?? Math.max(...values, 1);
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - (v / m) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const path = `M ${pts[0]} L ${pts.slice(1).join(' L ')}`;
  const area = `M 0,${height} L ${pts.join(' L ')} L ${width},${height} Z`;
  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"
         style={{ display: 'block' }}>
      <path d={area} fill={color} fillOpacity={0.12} />
      <path d={path} fill="none" stroke={color} strokeWidth={1.5} />
    </svg>
  );
}

function StatTile({ icon: Icon, label, value, sub, sparkValues, sparkColor, sparkMax }) {
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10,
      padding: 12, minHeight: 100, display: 'flex', flexDirection: 'column',
      gap: 4,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-tertiary)', fontSize: 12 }}>
        {Icon && <Icon size={14} />} {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
      <div style={{ marginTop: 'auto' }}>
        <Sparkline values={sparkValues} color={sparkColor} max={sparkMax} />
      </div>
    </div>
  );
}

export default function UsagePanel({ fetchUrl, refreshUrl, allowRefresh = true, showHeader = true, vpsId, allowTopup = true }) {
  const t = useTranslations('usage');
  const [range, setRange] = useState('24h');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [topupOpen, setTopupOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api.get(`${fetchUrl}?range=${range}`);
      setData(r);
    } catch (e) {
      setError(e.message || t('loadFailed'));
    } finally {
      setLoading(false);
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

  // Extract series arrays for sparklines
  const cpuVals = points.map((p) => p.cpu ?? p.cpuAvg ?? 0);
  const ramVals = points.map((p) => p.ramUsed ?? p.ramAvg ?? 0);
  const diskVals = points.map((p) => p.diskUsed ?? 0);
  const rxVals = points.map((p) => Number(p.rx || 0));
  const txVals = points.map((p) => Number(p.tx || 0));

  // For raw 24h, network is cumulative — compute rolling delta for nicer graph
  let rxDelta = rxVals, txDelta = txVals;
  if (!isDaily && points.length > 1) {
    rxDelta = rxVals.map((v, i) => i === 0 ? 0 : Math.max(0, v - rxVals[i - 1]));
    txDelta = txVals.map((v, i) => i === 0 ? 0 : Math.max(0, v - txVals[i - 1]));
  }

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
          <div style={{ display: 'flex', gap: 4, background: 'var(--bg-secondary)', padding: 3, borderRadius: 8 }}>
            {RANGES.map((r) => (
              <button key={r.key} onClick={() => setRange(r.key)}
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
          sub={isDaily ? t('cpuMax', { pct: (Math.max(...cpuVals) || 0).toFixed(1) }) : t('samples', { n: points.length })}
          sparkValues={cpuVals}
          sparkColor="#0d9488"
          sparkMax={100}
        />
        <StatTile
          icon={MemoryStick}
          label="RAM"
          value={snapshot?.ramUsedMb != null ? (snapshot.ramUsedMb / 1024).toFixed(2) + ' GB' : '—'}
          sparkValues={ramVals}
          sparkColor="#3b82f6"
        />
        <StatTile
          icon={HardDrive}
          label="Disk"
          value={snapshot?.diskUsedGb != null ? snapshot.diskUsedGb.toFixed(1) + ' GB' : '—'}
          sparkValues={diskVals}
          sparkColor="#8b5cf6"
        />
        <StatTile
          icon={ArrowDownToLine}
          label="Net In"
          value={fmtBytes(rxVals[rxVals.length - 1] || 0)}
          sub={isDaily ? t('dailyCumul') : t('sampleDelta')}
          sparkValues={rxDelta}
          sparkColor="#10b981"
        />
        <StatTile
          icon={ArrowUpFromLine}
          label="Net Out"
          value={fmtBytes(txVals[txVals.length - 1] || 0)}
          sub={isDaily ? t('dailyCumul') : t('sampleDelta')}
          sparkValues={txDelta}
          sparkColor="#f59e0b"
        />
        <StatTile
          icon={Clock}
          label="Uptime"
          value={fmtUptime(snapshot?.uptimeSec, t)}
          sub={snapshot?.status || ''}
          sparkValues={[]}
        />
      </div>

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
