'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * Public /status/network — live VPS infrastructure status board.
 *
 * Aggregates every opt-in seller node with rolling uptime % over a window
 * (7/30/90 days). Auto-refreshes every 60 s. Renders status pill + uptime %
 * + latency + a 30-day sparkline per node so buyers can compare reliability
 * at a glance before purchasing.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Server, RefreshCw, Activity, MapPin, CheckCircle2, AlertTriangle, XCircle, HelpCircle } from 'lucide-react';

const API_BASE = '';
const REFRESH_MS = 60_000;

const STATUS_META = {
  online:   { labelKey: 'stateOnline',   bg: 'var(--tw-green-50)', fg: 'var(--tw-green-700)', dot: '#22c55e', Icon: CheckCircle2 },
  degraded: { labelKey: 'stateDegraded', bg: 'var(--tw-amber-50)', fg: 'var(--tw-amber-700)', dot: '#f59e0b', Icon: AlertTriangle },
  down:     { labelKey: 'stateDown',     bg: 'var(--tw-red-50)', fg: 'var(--tw-red-700)', dot: '#ef4444', Icon: XCircle },
  unknown:  { labelKey: 'stateUnknown',  bg: 'var(--tw-slate-100)', fg: 'var(--tw-slate-600)', dot: '#94a3b8', Icon: HelpCircle },
};

const WINDOWS = ['7d', '30d', '90d'];

function formatPct(v) {
  if (v == null) return '—';
  return v.toFixed(2) + '%';
}

function Sparkline({ data, color = 'var(--accent-primary)', emptyText }) {
  const tsn = useTranslations('statusNetwork');
  if (!data || data.length === 0) {
    return <div style={{ height: 28, fontSize: 11, color: '#94a3b8' }}>{emptyText}</div>;
  }
  const w = 120;
  const h = 28;
  const max = 100;
  const min = Math.min(95, ...data.map((d) => d.pct));   // zoom into 95–100 for visual punch
  const span = Math.max(1, max - min);
  const stepX = data.length > 1 ? w / (data.length - 1) : w;
  const pts = data.map((d, i) => {
    const x = i * stepX;
    const y = h - ((d.pct - min) / span) * h;
    return [x, y];
  });
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={tsn('sparkAria', { n: data.length })}>
      <path d={linePath} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r="1.5" fill={color} opacity={i === pts.length - 1 ? 1 : 0.3} />
      ))}
    </svg>
  );
}

function NodeCard({ node, t }) {
  const meta = STATUS_META[node.currentStatus] || STATUS_META.unknown;
  const stateLabel = t(meta.labelKey);
  const inner = (
    <article style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12,
      padding: 18, display: 'flex', flexDirection: 'column', gap: 12,
      height: '100%', transition: 'box-shadow 0.15s, border-color 0.15s',
    }}>
      <header style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <MapPin size={13} color="#64748b" />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{node.location || t('noLocation')}</span>
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2, fontWeight: 500, letterSpacing: 0.2 }}>
            {node.label || 'Node'}
          </div>
        </div>
        <div style={{
          background: meta.bg, color: meta.fg,
          padding: '4px 10px', borderRadius: 999,
          fontSize: 11, fontWeight: 600,
          display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: meta.dot }} />
          {stateLabel}
        </div>
      </header>

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
            {formatPct(node.uptimePct)}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>{t('uptimeWindow')}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <Sparkline data={node.sparkline} color={meta.dot} emptyText={t('noDataYet')} />
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
            {node.avgLatencyMs != null ? t('ms', { ms: node.avgLatencyMs }) : '—'}
          </div>
        </div>
      </div>

      <footer style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)' }}>
        {node.seller?.logoUrl ? (
          <img src={node.seller.logoUrl} alt="" width={20} height={20} style={{ borderRadius: 4, objectFit: 'cover' }} />
        ) : (
          <div style={{ width: 20, height: 20, borderRadius: 4, background: 'var(--border-color)' }} />
        )}
        <span style={{ fontSize: 12, color: 'var(--text-muted-strong)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {node.seller?.name || t('storeFallback')}
        </span>
      </footer>
    </article>
  );
  if (node.seller?.slug) {
    return (
      <Link href={`/marketplace/store/${node.seller.slug}`} style={{ textDecoration: 'none' }}>
        {inner}
      </Link>
    );
  }
  return inner;
}

export default function StatusNetworkPage() {
  const t = useTranslations('statusNetwork');
  const tCommon = useTranslations('common');
  const tStatus = useTranslations('status');
  const timeLocale = useLocale() === 'id' ? 'id-ID' : 'en-GB';
  const [windowKey, setWindowKey] = useState('30d');
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [lastFetch, setLastFetch] = useState(null);
  const [locationFilter, setLocationFilter] = useState('all');

  const load = useCallback(async (w) => {
    try {
      const r = await previewFetch(`${API_BASE}/api/public/nodes/uptime?window=${w}`, { cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      setData(d);
      setErr(null);
    } catch (e) {
      setErr(e.message || 'Status board unavailable');
    } finally {
      setLastFetch(new Date());
    }
  }, []);

  useEffect(() => {
    // Initial fetch + recurring refresh. setState-in-effect is legitimate here:
    // we synchronize React state with the public uptime API, polling on a timer.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(windowKey);
    const t = setInterval(() => load(windowKey), REFRESH_MS);
    return () => clearInterval(t);
  }, [load, windowKey]);

  const loading = !data && !err;

  const locations = useMemo(() => {
    const set = new Set();
    (data?.nodes || []).forEach((n) => { if (n.location) set.add(n.location); });
    return ['all', ...[...set].sort()];
  }, [data]);

  const visibleNodes = useMemo(() => {
    if (!data?.nodes) return [];
    return locationFilter === 'all'
      ? data.nodes
      : data.nodes.filter((n) => n.location === locationFilter);
  }, [data, locationFilter]);

  const summary = data?.summary || { total: 0, online: 0, degraded: 0, down: 0, avgUptimePct: null };

  return (
    <main className="flush-x-sm" style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 20px 60px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            {t('title')}
          </h1>
          <p style={{ color: 'var(--text-tertiary)', margin: '6px 0 0', fontSize: 14 }}>
            {t('subtitle')}
          </p>
        </div>
        <Link href="/status" style={{
          fontSize: 13, color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 500,
          padding: '8px 14px', border: '1px solid var(--tint-accent-line)', borderRadius: 8,
          background: 'var(--tint-accent-bg)',
        }}>
          {t('backToPlatform')}
        </Link>
      </div>

      {/* Summary KPI cards */}
      <div style={{
        // 130px min: two-up on a phone (160px stacked all five into one tall column).
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))', gap: 12,
        marginTop: 24, marginBottom: 24,
      }}>
        <KpiBox label={t('totalNodes')} value={summary.total} icon={Server} color="#0d9488" />
        <KpiBox label={t('online')} value={summary.online} icon={CheckCircle2} color="#22c55e" />
        <KpiBox label={t('degraded')} value={summary.degraded || 0} icon={AlertTriangle} color="#f59e0b" />
        <KpiBox label={t('down')} value={summary.down} icon={XCircle} color="#ef4444" />
        <KpiBox
          label={t('avgUptime', { window: t('windowDays', { days: windowKey === '7d' ? 7 : windowKey === '30d' ? 30 : 90 }) })}
          value={summary.avgUptimePct != null ? formatPct(summary.avgUptimePct) : '—'}
          icon={Activity} color="#0ea5e9"
        />
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {WINDOWS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWindowKey(w)}
              style={{
                padding: '6px 14px', borderRadius: 7, fontSize: 13, fontWeight: 500,
                border: `1px solid ${windowKey === w ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                background: windowKey === w ? 'var(--accent-primary)' : 'var(--bg-card)',
                color: windowKey === w ? 'var(--text-inverse)' : 'var(--tw-slate-600)',
                cursor: 'pointer', transition: 'all 0.15s',
              }}
            >
              {t('windowDays', { days: w === '7d' ? 7 : w === '30d' ? 30 : 90 })}
            </button>
          ))}
        </div>
        {locations.length > 1 && (
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            style={{
              padding: '7px 12px', borderRadius: 7, border: '1px solid var(--border-color)',
              fontSize: 13, color: 'var(--text-muted-strong)', background: 'var(--bg-card)', cursor: 'pointer',
            }}
          >
            {locations.map((l) => (
              <option key={l} value={l}>{l === 'all' ? t('allLocations') : l}</option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={() => load(windowKey)}
          disabled={loading}
          style={{
            background: 'transparent', border: '1px solid var(--border-color)', borderRadius: 7,
            padding: '7px 10px', cursor: 'pointer', color: 'var(--text-muted-strong)',
            opacity: loading ? 0.5 : 1, display: 'flex', alignItems: 'center', gap: 6, fontSize: 13,
          }}
          aria-label="Refresh"
        >
          <RefreshCw size={14} className={loading ? 'sp' : ''} />
          {tCommon('refresh')}
        </button>
        {lastFetch && (
          <span style={{ fontSize: 12, color: '#94a3b8', marginLeft: 'auto' }}>
            {tStatus('updatedAt', { time: lastFetch.toLocaleTimeString(timeLocale) })}
          </span>
        )}
      </div>

      {/* Error state */}
      {err && (
        <div style={{
          background: 'var(--tw-red-50)', color: 'var(--tw-red-700)', border: '1px solid var(--tw-red-300)',
          borderRadius: 12, padding: '12px 16px', fontSize: 14, marginBottom: 16,
        }}>
          {tCommon('error')}: {err}
        </div>
      )}

      {/* Empty state */}
      {!loading && !err && visibleNodes.length === 0 && (
        <div style={{
          background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12,
          padding: 40, textAlign: 'center', color: '#94a3b8',
        }}>
          <Server size={36} color="#cbd5e1" style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 15, color: 'var(--text-muted-strong)', fontWeight: 500, marginBottom: 4 }}>
            {t('noNodesPublished')}
          </div>
          <div style={{ fontSize: 13 }}>
            {t('noNodesHelper')}
          </div>
        </div>
      )}

      {/* Grid */}
      {visibleNodes.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
          gap: 14,
        }}>
          {visibleNodes.map((n) => (
            <NodeCard key={n.id} node={n} t={t} />
          ))}
        </div>
      )}

      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0); }
          to { transform: rotate(360deg); }
        }
        :global(.sp) { animation: spin 1.2s linear infinite; }
      `}</style>
    </main>
  );
}

function KpiBox({ label, value, icon: Icon, color }) {
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12,
      padding: 16, display: 'flex', alignItems: 'center', gap: 14,
    }}>
      <div style={{
        width: 38, height: 38, borderRadius: 10,
        background: `color-mix(in srgb, ${color} 8%, transparent)`, color,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        <Icon size={18} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 19, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</div>
      </div>
    </div>
  );
}
