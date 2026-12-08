'use client';

import { useCallback, useEffect, useState } from 'react';
import { HardDriveDownload, Camera, AlertTriangle, RefreshCw, Database, Activity, XCircle } from 'lucide-react';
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

function StatusBadge({ status }) {
  const cfg = {
    CREATING:  { bg: '#fef3c7', fg: '#92400e' },
    READY:     { bg: '#d1fae5', fg: '#065f46' },
    DELETING:  { bg: '#e0e7ff', fg: '#3730a3' },
    FAILED:    { bg: '#fee2e2', fg: '#991b1b' },
    QUEUED:    { bg: '#e2e8f0', fg: '#475569' },
    RUNNING:   { bg: '#dbeafe', fg: '#1d4ed8' },
    EXPIRED:   { bg: '#f3f4f6', fg: '#6b7280' },
  }[status] || { bg: '#e2e8f0', fg: '#475569' };
  return (
    <span style={{
      padding: '2px 8px', fontSize: 10, fontWeight: 600,
      borderRadius: 999, background: cfg.bg, color: cfg.fg,
    }}>{status}</span>
  );
}

export default function AdminBackupsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('backups');
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/backups/overview');
      setData(r);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  // Auto-refresh tiap 15s saat ada running
  useEffect(() => {
    if (!data?.recentBackups?.some((b) => ['QUEUED', 'RUNNING'].includes(b.status))) return;
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [data, load]);

  async function forceFail(id) {
    if (!confirm('Force-fail backup ini? Hanya pakai kalau task stuck >> 4 jam.')) return;
    try {
      await api.post(`/api/admin/backups/${id}/force-fail`, { reason: 'admin force-fail' });
      addToast('Backup di-force-fail', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    }
  }

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Memuat…</div>;
  }
  if (!data) {
    return <div style={{ padding: 40, color: '#ef4444' }}>Gagal memuat data.</div>;
  }

  const { summary, recentBackups, recentSnapshots } = data;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Backups & Snapshots</h1>
          <p className={styles.pageSubtitle}>Monitor backup & snapshot di seluruh marketplace</p>
        </div>
        <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><HardDriveDownload size={18} /></div>
          <div className={styles.statValue}>{summary.totalBackups}</div>
          <div className={styles.statLabel}>Total Backups</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>{summary.readyBackups} ready</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#047857' }}><Camera size={18} /></div>
          <div className={styles.statValue}>{summary.totalSnapshots}</div>
          <div className={styles.statLabel}>Active Snapshots</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#92400e' }}><Activity size={18} /></div>
          <div className={styles.statValue}>{summary.runningBackups}</div>
          <div className={styles.statLabel}>Running</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fee2e2', color: '#b91c1c' }}><AlertTriangle size={18} /></div>
          <div className={styles.statValue}>{summary.failedBackups}</div>
          <div className={styles.statLabel}>Failed</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#f3e8ff', color: '#7c3aed' }}><Database size={18} /></div>
          <div className={styles.statValue}>{fmtBytes(summary.totalSizeBytes)}</div>
          <div className={styles.statLabel}>Total Size</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4, marginBottom: 12, background: '#f1f5f9', padding: 3, borderRadius: 8, width: 'fit-content' }}>
        {[
          { key: 'backups',   label: 'Backups',   count: recentBackups.length },
          { key: 'snapshots', label: 'Snapshots', count: recentSnapshots.length },
        ].map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{
              padding: '6px 14px', borderRadius: 6, border: 'none',
              background: tab === t.key ? '#fff' : 'transparent',
              color: tab === t.key ? '#0f172a' : '#64748b',
              fontWeight: tab === t.key ? 600 : 500, fontSize: 13, cursor: 'pointer',
            }}>
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          {tab === 'backups' ? '💾 Recent Backups' : '📸 Recent Snapshots'}
        </h3>
        {tab === 'backups' ? (
          recentBackups.length === 0 ? (
            <div className={styles.emptyState}><div className={styles.emptyTitle}>Belum ada backup</div></div>
          ) : (
            <ResponsiveTable
              data={recentBackups}
              rowKey={(b) => b.id}
              columns={[
                { key: 'name', header: 'Nama', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (b) => <span style={{ fontFamily: 'var(--font-mono)' }}>{b.name}</span> },
                { key: 'status', header: 'Status', mobileHeader: true, render: (b) => <StatusBadge status={b.status} /> },
                { key: 'vps', header: 'VPS', cellStyle: { fontFamily: 'var(--font-mono)' }, render: (b) => b.hostname },
                { key: 'buyer', header: 'Buyer', render: (b) => b.buyerName || '-' },
                { key: 'node', header: 'Node', render: (b) => b.nodeName || '-' },
                { key: 'trigger', header: 'Trigger', cellStyle: { fontSize: 11, color: '#64748b' }, render: (b) => b.trigger },
                { key: 'size', header: 'Size', render: (b) => b.sizeBytes ? fmtBytes(b.sizeBytes) : '-' },
                { key: 'date', header: 'Dibuat', cellStyle: { fontSize: 11, color: '#64748b' }, render: (b) => new Date(b.createdAt).toLocaleString('id-ID') },
                {
                  key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                  render: (b) => (
                    <>
                      {['QUEUED', 'RUNNING'].includes(b.status) && (
                        <button onClick={() => forceFail(b.id)} className="btn btn-sm" style={{ background: '#ef4444', color: '#fff', fontSize: 11 }}><XCircle size={11} /> Force-fail</button>
                      )}
                      {b.status === 'FAILED' && b.errorMsg && (
                        <span title={b.errorMsg} style={{ fontSize: 11, color: '#dc2626' }}>⚠ {b.errorMsg.slice(0, 30)}…</span>
                      )}
                    </>
                  ),
                },
              ]}
            />
          )
        ) : (
          recentSnapshots.length === 0 ? (
            <div className={styles.emptyState}><div className={styles.emptyTitle}>Belum ada snapshot</div></div>
          ) : (
            <ResponsiveTable
              data={recentSnapshots}
              rowKey={(s) => s.id}
              columns={[
                { key: 'name', header: 'Nama', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (s) => <span style={{ fontFamily: 'var(--font-mono)' }}>{s.name}</span> },
                { key: 'status', header: 'Status', mobileHeader: true, render: (s) => <StatusBadge status={s.status} /> },
                { key: 'vps', header: 'VPS', cellStyle: { fontFamily: 'var(--font-mono)' }, render: (s) => s.hostname },
                { key: 'buyer', header: 'Buyer', render: (s) => s.buyerName || '-' },
                { key: 'node', header: 'Node', render: (s) => s.nodeName || '-' },
                { key: 'date', header: 'Dibuat', cellStyle: { fontSize: 11, color: '#64748b' }, render: (s) => new Date(s.createdAt).toLocaleString('id-ID') },
                { key: 'ready', header: 'Ready', cellStyle: { fontSize: 11, color: '#64748b' }, render: (s) => s.readyAt ? new Date(s.readyAt).toLocaleString('id-ID') : '-' },
              ]}
            />
          )
        )}
      </div>
    </>
  );
}
