'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Ban, TrendingUp, Server, RefreshCw, Play } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';

function fmtBytes(n) {
  const b = Number(n || 0);
  if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
  if (b < 1099511627776) return (b / 1073741824).toFixed(2) + ' GB';
  return (b / 1099511627776).toFixed(2) + ' TB';
}

export default function AdminUsagePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/usage/overview');
      setData(r);
    } catch (e) {
      addToast(e.message || 'Gagal memuat data', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function unsuspend(vpsId, resetUsage = false) {
    if (!confirm(resetUsage
      ? 'Unsuspend + reset usage ke 0?\n(Buyer dapat full quota lagi)'
      : 'Unsuspend VPS ini?\n(Usage tetap dihitung, akan suspend lagi kalau quota habis)'
    )) return;
    setActing(vpsId);
    try {
      await api.post(`/api/admin/vps/${vpsId}/unsuspend-bandwidth`, { resetUsage, reason: 'admin-action' });
      addToast('VPS unsuspended', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal unsuspend', 'error');
    } finally {
      setActing(null);
    }
  }

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Memuat…</div>;
  }
  if (!data) {
    return <div style={{ padding: 40, color: '#ef4444' }}>Gagal memuat data.</div>;
  }

  const { summary, suspended, topConsumers } = data;
  const overallPct = Number(summary.totalQuotaBytes) > 0
    ? (Number(summary.totalUsedBytes) / Number(summary.totalQuotaBytes)) * 100
    : 0;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Usage & Bandwidth</h1>
          <p className={styles.pageSubtitle}>Ringkasan konsumsi resource & bandwidth seluruh marketplace</p>
        </div>
        <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><Server size={18} /></div>
          <div className={styles.statValue}>{summary.runningVps}</div>
          <div className={styles.statLabel}>VPS Running</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>dari {summary.totalVps} total</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#047857' }}><Activity size={18} /></div>
          <div className={styles.statValue}>{summary.activeCycles}</div>
          <div className={styles.statLabel}>Cycle Aktif</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#92400e' }}><TrendingUp size={18} /></div>
          <div className={styles.statValue}>{fmtBytes(summary.totalUsedBytes)}</div>
          <div className={styles.statLabel}>Total Used</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>
            dari {fmtBytes(summary.totalQuotaBytes)} ({overallPct.toFixed(1)}%)
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fee2e2', color: '#b91c1c' }}><Ban size={18} /></div>
          <div className={styles.statValue}>{summary.suspendedCount}</div>
          <div className={styles.statLabel}>Suspended (BW)</div>
        </div>
      </div>

      {/* Suspended VPS */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          🚫 VPS Suspended — Bandwidth Habis
        </h3>
        {suspended.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>✓</div>
            <div className={styles.emptyTitle}>Tidak ada VPS yang ter-suspend</div>
          </div>
        ) : (
          <ResponsiveTable
            data={suspended}
            rowKey={(c) => c.vpsId}
            columns={[
              { key: 'hostname', header: 'Hostname', primary: true, cellStyle: { fontFamily: 'var(--font-mono)' }, render: (c) => <Link href={`/admin/orders?vpsId=${c.vpsId}`} style={{ color: '#0d9488', fontFamily: 'var(--font-mono)' }}>{c.hostname}</Link> },
              { key: 'buyer', header: 'Buyer', render: (c) => c.buyerName || '-' },
              { key: 'node', header: 'Node', render: (c) => c.nodeName || '-' },
              { key: 'used', header: 'Used', render: (c) => fmtBytes(c.usedBytes) },
              { key: 'quota', header: 'Quota', render: (c) => fmtBytes(c.quotaBytes) },
              { key: 'suspendedAt', header: 'Disuspend', cellStyle: { fontSize: 12, color: '#64748b' }, render: (c) => new Date(c.suspendedAt).toLocaleString('id-ID') },
              {
                key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                render: (c) => (
                  <>
                    <button onClick={() => unsuspend(c.vpsId, false)} disabled={acting === c.vpsId} className="btn btn-sm" style={{ background: '#0d9488', color: '#fff', marginRight: 4 }}><Play size={12} /> Unsuspend</button>
                    <button onClick={() => unsuspend(c.vpsId, true)} disabled={acting === c.vpsId} className="btn btn-sm" style={{ background: '#f59e0b', color: '#fff' }} title="Reset usedBytes ke 0 — buyer dapat full quota lagi">+ Reset</button>
                  </>
                ),
              },
            ]}
          />
        )}
      </div>

      {/* Top consumers */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          📈 Top 10 Bandwidth Consumer (Cycle Aktif)
        </h3>
        {topConsumers.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyTitle}>Belum ada data</div>
          </div>
        ) : (
          <ResponsiveTable
            data={topConsumers}
            rowKey={(c) => c.vpsId}
            columns={[
              { key: 'host', header: 'Hostname', primary: true, cellStyle: { fontFamily: 'var(--font-mono)' }, render: (c) => <span style={{ fontFamily: 'var(--font-mono)' }}>{c.hostname}</span> },
              { key: 'buyer', header: 'Buyer', render: (c) => c.buyerName || '-' },
              { key: 'node', header: 'Node', render: (c) => c.nodeName || '-' },
              { key: 'used', header: 'Used', render: (c) => fmtBytes(c.usedBytes) },
              { key: 'quota', header: 'Quota', render: (c) => fmtBytes(c.quotaBytes) },
              {
                key: 'progress', header: 'Progress', cellStyle: { minWidth: 160 },
                render: (c) => (
                  <div style={{ minWidth: 120 }}>
                    <div style={{ position: 'relative', height: 8, background: '#f1f5f9', borderRadius: 999 }}>
                      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.min(100, c.pct) + '%', background: c.pct >= 100 ? '#dc2626' : c.pct >= 80 ? '#d97706' : '#0d9488', borderRadius: 999 }} />
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{c.pct.toFixed(1)}%</div>
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>
    </>
  );
}
