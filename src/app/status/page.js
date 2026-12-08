'use client';

/**
 * Public /status page. Polls /api/public/status every 30s and renders a single
 * headline banner + per-component rows.
 *
 * Layout & colour cues mirror the Atlassian / GitHub / Stripe status pages so
 * users with status-page muscle memory feel at home: green = operational,
 * amber = degraded, red = down. Each component row is keyboard-friendly and
 * the page itself stays usable when the API is unreachable (errors render in
 * the same shell, no white screen).
 */
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Activity, Globe, ShoppingCart, Server, BarChart2 } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const REFRESH_MS = 30_000;

const STATUS_META = {
  operational: { labelKey: 'stateOperational',  bg: 'var(--tw-green-50)', fg: 'var(--tw-green-700)', dot: '#22c55e', icon: CheckCircle2 },
  degraded:    { labelKey: 'stateDegraded',     bg: 'var(--tw-amber-50)', fg: 'var(--tw-amber-700)', dot: '#f59e0b', icon: AlertTriangle },
  down:        { labelKey: 'stateDown',         bg: 'var(--tw-red-50)', fg: 'var(--tw-red-700)', dot: '#ef4444', icon: XCircle },
};

const COMPONENT_ICONS = {
  web:          Globe,
  checkout:     ShoppingCart,
  provisioning: Server,
  monitoring:   BarChart2,
};

// Component ids served by /api/public/status (backend services/observability/publicStatus.js).
const STATUS_COMPONENTS = ['web', 'checkout', 'provisioning', 'monitoring'];

export default function StatusPage() {
  const t = useTranslations('status');
  const tc = useTranslations('common');
  const dateLocale = useLocale() === 'id' ? 'id-ID' : 'en-GB';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [lastFetch, setLastFetch] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/public/status`, { cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      setData(d);
      setErr(null);
    } catch (e) {
      setErr(e.message || 'Status check failed');
    } finally {
      setLoading(false);
      setLastFetch(new Date());
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const overall = data?.overall || null;
  const pendingMeta = { bg: 'var(--bg-card)', fg: 'var(--text-secondary)', dot: 'var(--text-tertiary)', icon: Activity };
  const meta = STATUS_META[overall] || pendingMeta;
  const components = data?.components || STATUS_COMPONENTS.map(id => ({ id, status: null }));
  const Icon = meta.icon;

  return (
    <section className="flush-x-sm" style={{ maxWidth: 800, margin: '0 auto', padding: '32px 20px 60px' }}>
      <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
        {t('title')}
      </h1>
      <p style={{ color: 'var(--text-tertiary)', margin: '6px 0 24px', fontSize: 14 }}>
        {t('subtitle')}
      </p>

      {/* Headline banner */}
      <div style={{
        background: meta.bg, color: meta.fg,
        border: `1px solid color-mix(in srgb, ${meta.dot} 20%, transparent)`, borderRadius: 12,
        padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16,
        marginBottom: 24,
      }}>
        <Icon size={32} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 18 }}>
            {!overall && (loading ? tc('loading') : t('stateUnknown'))}
            {overall === 'operational' && t('allOk')}
            {overall === 'degraded' && t('someDegraded')}
            {overall === 'down' && t('allDown')}
          </div>
          <div style={{ fontSize: 12, marginTop: 4, minHeight: '1.6em' }}>
            {lastFetch ? t('updatedAt', { time: new Date(lastFetch).toLocaleString(dateLocale) }) : '\u00a0'}
          </div>
        </div>
        <button
          onClick={load}
          disabled={loading}
          aria-label={t('refresh')}
          style={{
            background: 'transparent', border: 'none', cursor: 'pointer',
            color: meta.fg, padding: 6, opacity: loading ? 0.5 : 0.85,
          }}
        >
          <RefreshCw size={18} className={loading ? 'sp' : ''} />
        </button>
      </div>

      {/* Per-component rows */}
      <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>
        {t('components')}
      </h2>
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, overflow: 'hidden' }}>
        {components.map((c, i) => {
          const cm = STATUS_META[c.status] || pendingMeta;
          const CIcon = COMPONENT_ICONS[c.id] || Activity;
          return (
            // Wraps on a phone: the status pill drops under the text instead of squeezing the
            // name + description into a one-word-per-line column.
            <div key={c.id} style={{
              display: 'flex', alignItems: 'center', gap: 14, rowGap: 8, flexWrap: 'wrap',
              padding: '16px clamp(14px, 4vw, 20px)',
              borderTop: i === 0 ? 'none' : '1px solid var(--bg-secondary)',
            }}>
              <div style={{
                width: 38, height: 38, borderRadius: 10,
                background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: cm.fg, flexShrink: 0,
              }}>
                <CIcon size={18} />
              </div>
              <div style={{ flex: '1 1 160px', minWidth: 0 }}>
                {/* API copy is Indonesian-only; known component ids get UI-language text. */}
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{STATUS_COMPONENTS.includes(c.id) ? t(`comp_${c.id}_name`) : c.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{STATUS_COMPONENTS.includes(c.id) ? t(`comp_${c.id}_desc`) : c.description}</div>
              </div>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 999,
                background: cm.bg, color: cm.fg, fontSize: 12, fontWeight: 700,
                flexShrink: 0, marginLeft: 'auto', minWidth: 124, justifyContent: 'center',
              }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: cm.dot }} />
                {cm.labelKey ? t(cm.labelKey) : loading ? tc('loading') : t('stateUnknown')}
              </div>
            </div>
          );
        })}
        {/* Empty / loading state — show only on the very first fetch so a brief
            refresh blip doesn't blank the list. */}
        {err && !data && (
          <div style={{ padding: 30, textAlign: 'center', color: 'var(--tw-red-700)', fontSize: 13 }}>
            {t('loadFailed', { err })}
          </div>
        )}
      </div>

      {/* Latency mini-stats */}
      {(
        <div style={{ display: 'flex', gap: 16, marginTop: 24, flexWrap: 'wrap' }}>
          <Stat label="Database" value={data?.metrics?.dbLatencyMs} unit="ms" />
          <Stat label="Redis" value={data?.metrics?.redisLatencyMs} unit="ms" />
        </div>
      )}

      {/* Cross-link to network status */}
      <div style={{
        marginTop: 24, padding: '16px 20px',
        background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)', borderRadius: 12,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
            {t('networkLink')}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted-strong)', marginTop: 2 }}>
            {t('networkLinkDesc')}
          </div>
        </div>
        <a href="/status/network" style={{
          fontSize: 13, color: 'var(--text-inverse)', background: 'var(--accent-primary)', textDecoration: 'none',
          padding: '8px 16px', borderRadius: 8, fontWeight: 500, whiteSpace: 'nowrap',
        }}>
          {t('openNetwork')}
        </a>
      </div>

      <p style={{ marginTop: 32, fontSize: 12, color: 'var(--text-muted-strong)', textAlign: 'center' }}>
        {t('issuesNotListed')} <a href="mailto:support@nodekpt.com" style={{ color: 'var(--accent-link)', fontWeight: 600 }}>support@nodekpt.com</a>.
      </p>

      <style>{`
        .sp { animation: stsp 1s linear infinite; }
        @keyframes stsp { to { transform: rotate(360deg); } }
      `}</style>
    </section>
  );
}

function Stat({ label, value, unit }) {
  return (
    <div style={{
      flex: '1 1 160px', minWidth: 160,
      background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10,
      padding: '12px 14px',
    }}>
      <div style={{ fontSize: 11, color: 'var(--text-muted-strong)', fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
        {value ?? '—'}<span style={{ fontSize: 12, color: 'var(--text-muted-strong)', marginLeft: 4 }}>{unit}</span>
      </div>
    </div>
  );
}
