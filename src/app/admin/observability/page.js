'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity, Database, Server, AlertCircle, CheckCircle, XCircle,
  Bug, Gauge, BookOpen, ChevronDown, ChevronUp, Copy, Check,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';

function ago(sec) {
  if (sec == null) return 'never';
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  return `${Math.floor(sec / 3600)}h`;
}

function StatusPill({ ok, label }) {
  const Icon = ok ? CheckCircle : XCircle;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 10px', fontSize: 11, fontWeight: 600,
      borderRadius: 999,
      background: ok ? '#dcfce7' : '#fee2e2',
      color: ok ? '#166534' : '#991b1b',
    }}>
      <Icon size={12} /> {label || (ok ? 'OK' : 'DOWN')}
    </span>
  );
}

function CopyBlock({ text }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text.trim()).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    });
  }
  return (
    <div style={{ position: 'relative', marginTop: 8 }}>
      <pre style={{
        background: '#0f172a', color: '#e2e8f0', padding: '12px 14px',
        borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: 12,
        lineHeight: 1.5, overflowX: 'auto', margin: 0,
      }}>{text.trim()}</pre>
      <button onClick={copy} title="Salin"
        style={{
          position: 'absolute', top: 8, right: 8, background: '#334155',
          color: '#fff', border: 'none', borderRadius: 6, padding: '4px 8px',
          fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
        }}>
        {copied ? <><Check size={12} /> Disalin</> : <><Copy size={12} /> Salin</>}
      </button>
    </div>
  );
}

function SetupGuide({ origin }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('sentry');

  return (
    <div className={styles.card} style={{ marginBottom: 16, padding: 0, overflow: 'hidden' }}>
      <button onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px', background: open ? '#f8fafc' : '#fff', border: 'none',
          cursor: 'pointer', textAlign: 'left',
        }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BookOpen size={18} color="#3b82f6" />
          <strong style={{ fontSize: 15 }}>Panduan Setup</strong>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>
            — Sentry + Uptime-Kuma + Prometheus
          </span>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && (
        <div style={{ padding: '0 18px 18px', borderTop: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', margin: '0 -18px 16px' }}>
            {[
              { id: 'sentry',     Icon: Bug,      label: 'Sentry (errors)' },
              { id: 'uptimekuma', Icon: Activity, label: 'Uptime-Kuma (probe)' },
              { id: 'prometheus', Icon: Gauge,    label: 'Prometheus + Grafana' },
            ].map((t) => {
              const Icon = t.Icon;
              const active = tab === t.id;
              return (
                <button key={t.id} onClick={() => setTab(t.id)}
                  style={{
                    padding: '10px 18px', background: 'transparent',
                    border: 'none', borderBottom: `3px solid ${active ? '#3b82f6' : 'transparent'}`,
                    cursor: 'pointer', fontSize: 13, fontWeight: active ? 700 : 500,
                    color: active ? '#1e40af' : 'var(--text-secondary)',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                  }}>
                  <Icon size={14} /> {t.label}
                </button>
              );
            })}
          </div>

          {tab === 'sentry' && (
            <div>
              <p style={{ fontSize: 13 }}>Sentry SaaS: <a href="https://sentry.io/signup/" target="_blank" rel="noreferrer">sentry.io/signup</a> (free plan 5k events/bulan). Atau self-hosted GlitchTip (Sentry-compatible API).</p>
              <ol style={{ paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
                <li>Bikin project Node.js → copy DSN</li>
                <li>Paste ke <strong>Settings → Observability → Sentry DSN</strong> (atau env <code>SENTRY_DSN</code>)</li>
                <li>Restart backend: <code>pm2 restart nodekpt-backend</code></li>
                <li>Trigger error test untuk verifikasi muncul di dashboard Sentry</li>
              </ol>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 10 }}>
                Sample rate tracing default 0.1 (10%). Naikkan kalau butuh detail performance, turunkan untuk hemat quota.
              </p>
            </div>
          )}

          {tab === 'uptimekuma' && (
            <div>
              <p style={{ fontSize: 13 }}>Self-hosted uptime monitor — Docker, ringan, dashboard publik.</p>
              <strong style={{ fontSize: 12 }}>1. Deploy via docker compose:</strong>
              <CopyBlock text={`
docker run -d --restart=always -p 3001:3001 \\
  -v uptime-kuma:/app/data \\
  --name uptime-kuma louislam/uptime-kuma:1
`} />
              <strong style={{ fontSize: 12, marginTop: 12, display: 'block' }}>2. Buka <code>http://server-ip:3001</code> → Add Monitor</strong>
              <ul style={{ fontSize: 13, paddingLeft: 18, marginTop: 6 }}>
                <li>Type: <strong>HTTP(s) - Keyword</strong></li>
                <li>URL: <code>{origin}/api/health/deep</code></li>
                <li>Keyword: <code>"ok":true</code></li>
                <li>Interval: 60s, Retries: 2</li>
                <li>Notification: Telegram / Discord / email (set di Settings)</li>
              </ul>
            </div>
          )}

          {tab === 'prometheus' && (
            <div>
              <p style={{ fontSize: 13 }}>Set <strong>Settings → Observability → Token endpoint /api/metrics</strong> dulu — endpoint disabled (404) saat token kosong.</p>
              <strong style={{ fontSize: 12 }}>Prometheus scrape config (<code>prometheus.yml</code>):</strong>
              <CopyBlock text={`
scrape_configs:
  - job_name: 'nodekpt-backend'
    metrics_path: /api/metrics
    scheme: https
    static_configs:
      - targets: ['${(origin || '').replace('https://','').replace('http://','')}']
    authorization:
      type: Bearer
      credentials: 'PASTE_TOKEN_FROM_SETTINGS_HERE'
    scrape_interval: 30s
`} />
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 12 }}>
                Grafana: import dashboard ID <strong>14282</strong> (Node.js prom-client) untuk default metrics, lalu custom panel untuk <code>http_request_duration_seconds</code> dan <code>worker_heartbeat_age_seconds</code>.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminObservabilityPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get('/api/admin/observability/summary');
      setData(d);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <Activity size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Observability
        </h1>
        <p className={styles.pageSubtitle}>Sentry errors, Prometheus metrics, worker heartbeats. Refresh tiap 30 detik.</p>
      </div>

      <SetupGuide origin={origin} />

      {loading && !data ? <div className="spinner" /> : !data ? null : (
        <>
          {/* Top row — Sentry / Metrics / Traffic */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className={styles.card} style={{ padding: 14, borderLeft: `4px solid ${data.sentry.enabled ? '#10b981' : '#94a3b8'}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Bug size={14} /> <strong style={{ fontSize: 13 }}>Sentry</strong>
              </div>
              <StatusPill ok={data.sentry.enabled} label={data.sentry.enabled ? 'Aktif' : 'Tidak diset'} />
              {!data.sentry.enabled && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>Set DSN di settings untuk aktifkan error tracking.</div>}
            </div>

            <div className={styles.card} style={{ padding: 14, borderLeft: `4px solid ${data.metrics.enabled ? '#10b981' : '#94a3b8'}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Gauge size={14} /> <strong style={{ fontSize: 13 }}>Endpoint /metrics</strong>
              </div>
              <StatusPill ok={data.metrics.enabled} label={data.metrics.enabled ? 'Token diset' : 'Disabled'} />
              {data.metrics.enabled && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6, fontFamily: 'var(--font-mono)' }}>{data.metrics.scrapeUrl}</div>
              )}
            </div>

            <div className={styles.card} style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <AlertCircle size={14} /> <strong style={{ fontSize: 13 }}>Error rate</strong>
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: data.traffic.errorRate > 0.05 ? '#dc2626' : '#166534' }}>
                {(data.traffic.errorRate * 100).toFixed(2)}%
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {data.traffic.errorRequestsSinceBoot} dari {data.traffic.totalRequestsSinceBoot} req (since boot)
              </div>
            </div>
          </div>

          {/* DB / Redis */}
          <div className={styles.card} style={{ marginBottom: 16 }}>
            <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>Dependencies</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div style={{ padding: 12, background: '#f8fafc', borderRadius: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <Database size={14} /> <strong style={{ fontSize: 13 }}>PostgreSQL</strong>
                </div>
                <StatusPill ok={data.health.db.ok} />
                {data.health.db.latencyMs != null && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    Latency: {data.health.db.latencyMs}ms
                  </div>
                )}
              </div>
              <div style={{ padding: 12, background: '#f8fafc', borderRadius: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <Database size={14} /> <strong style={{ fontSize: 13 }}>Redis</strong>
                </div>
                <StatusPill ok={data.health.redis.ok} />
                {data.health.redis.latencyMs != null && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    Latency: {data.health.redis.latencyMs}ms
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Workers */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>Worker Heartbeats ({data.health.workers.length})</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
              {data.health.workers.map((w) => (
                <div key={w.name} style={{
                  padding: 10, background: '#f8fafc', borderRadius: 8,
                  borderLeft: `3px solid ${w.alive ? '#10b981' : '#dc2626'}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Server size={13} />
                    <strong style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>{w.name}</strong>
                  </div>
                  <StatusPill ok={w.alive} label={w.alive ? 'Alive' : (w.ageSec == null ? 'Never' : 'Stale')} />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    Beat: {ago(w.ageSec)} ago
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
