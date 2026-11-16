'use client';

import { useCallback, useEffect, useState } from 'react';
import { Network, RefreshCw, Activity, AlertTriangle, MoveRight } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';

export default function AdminClustersPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/clusters');
      setData(r);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Memuat…</div>;
  if (!data) return <div style={{ padding: 40, color: '#ef4444' }}>Gagal memuat data.</div>;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>HA Clusters</h1>
          <p className={styles.pageSubtitle}>Cluster Proxmox/VMware milik seller dengan auto-migrate fitur</p>
        </div>
        <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Clusters grid */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          🌐 Cluster Aktif ({data.clusters.length})
        </h3>
        {data.clusters.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🌐</div>
            <div className={styles.emptyTitle}>Belum ada cluster</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Seller belum mengaktifkan Cluster Mode pada Node-nya.
            </div>
          </div>
        ) : (
          <ResponsiveTable
            data={data.clusters}
            rowKey={(c) => c.nodeId}
            columns={[
              {
                key: 'cluster', header: 'Cluster', primary: true, cellStyle: { fontWeight: 600 },
                render: (c) => <><Network size={12} style={{ display: 'inline', marginRight: 4, color: '#0d9488' }} />{c.name}</>,
              },
              {
                key: 'health', header: 'Health', mobileHeader: true,
                render: (c) => c.healthOk ? <span style={{ color: '#065f46' }}>🟢 OK</span> : <span style={{ color: '#dc2626' }}>🔴 Down</span>,
              },
              { key: 'seller', header: 'Seller', cellStyle: { fontSize: 12 }, render: (c) => c.sellerName || '-' },
              {
                key: 'members', header: 'Members',
                render: (c) => <span style={{ color: c.onlineMembers === c.memberCount ? '#065f46' : '#92400e', fontWeight: 600 }}>{c.onlineMembers}/{c.memberCount} online</span>,
              },
              { key: 'vps', header: 'VPS', render: (c) => <strong>{c.vpsCount}</strong> },
              {
                key: 'ha', header: 'HA',
                render: (c) => c.haEnabled
                  ? <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999, background: '#d1fae5', color: '#065f46' }}>HA Default</span>
                  : <span style={{ fontSize: 11, color: '#94a3b8' }}>—</span>,
              },
              { key: 'sync', header: 'Last Sync', cellStyle: { fontSize: 11, color: '#64748b' }, render: (c) => c.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString('id-ID') : 'never' },
            ]}
          />
        )}
      </div>

      {/* Recent migrations */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          🚀 Recent VM Migrations ({data.recentMigrations.length})
        </h3>
        {data.recentMigrations.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📜</div>
            <div className={styles.emptyTitle}>Belum ada migrasi</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Worker cluster-sync akan log saat ada VM yang berpindah node fisik.
            </div>
          </div>
        ) : (
          <ResponsiveTable
            data={data.recentMigrations}
            rowKey={(m) => `${m.hostname}-${m.at}`}
            columns={[
              { key: 'vps', header: 'VPS', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (m) => <span style={{ fontFamily: 'var(--font-mono)' }}>{m.hostname}</span> },
              { key: 'buyer', header: 'Buyer', render: (m) => m.buyerName || '-' },
              {
                key: 'route', header: 'From → To',
                render: (m) => (
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                    <span style={{ color: '#94a3b8' }}>{m.from || '?'}</span>
                    <MoveRight size={11} style={{ display: 'inline', margin: '0 4px' }} />
                    <strong style={{ color: '#0d9488' }}>{m.to}</strong>
                  </span>
                ),
              },
              { key: 'trigger', header: 'Trigger', render: (m) => <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999, background: '#e0e7ff', color: '#3730a3' }}>{m.trigger}</span> },
              { key: 'time', header: 'Waktu', cellStyle: { fontSize: 11, color: '#64748b' }, render: (m) => new Date(m.at).toLocaleString('id-ID') },
            ]}
          />
        )}
      </div>
    </>
  );
}
