'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../../lib/api';
import ResponsiveTable from '../../../components/ResponsiveTable';
import styles from '../../../components/dashboard.module.css';

export default function SettingsAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  async function load() {
    setLoading(true);
    try {
      const q = filter ? `?key=${encodeURIComponent(filter)}` : '';
      const data = await api.get(`/api/admin/settings/audit-log${q}`);
      setLogs(data.logs || []);
    } catch { /* empty */ } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Riwayat Perubahan Setting</h1>
          <p className={styles.pageSubtitle}>
            <Link href="/admin/settings" style={{ color: 'var(--text-muted)' }}>← Kembali ke Settings</Link>
          </p>
        </div>
      </div>

      <div className={styles.toolbar}>
        <input
          className={styles.searchInput}
          placeholder="🔍 Filter berdasarkan key (cth: payment.midtrans.serverKey)"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load()}
          style={{ maxWidth: 500 }}
        />
        <button className="btn btn-secondary btn-sm" onClick={load}>Cari</button>
      </div>

      <div className={styles.card}>
        {loading ? <div className="spinner" /> : logs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>Tidak ada riwayat.</p>
        ) : (
          <ResponsiveTable
            data={logs}
            rowKey={(l) => l.id}
            columns={[
              { key: 'key', header: 'Key', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (l) => <span style={{ fontFamily: 'var(--font-mono)' }}>{l.key}</span> },
              { key: 'date', header: 'Tanggal', render: (l) => new Date(l.changedAt).toLocaleString('id-ID') },
              {
                key: 'by', header: 'Diubah oleh',
                render: (l) => (
                  <>
                    <div style={{ fontWeight: 600 }}>{l.changedBy?.name || l.changedById}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{l.changedBy?.email || ''}</div>
                  </>
                ),
              },
              { key: 'old', header: 'Old hash', cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 11 }, render: (l) => l.oldValueHash?.slice(0, 12) || '—' },
              { key: 'new', header: 'New hash', cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 11 }, render: (l) => l.newValueHash?.slice(0, 12) || '—' },
              { key: 'ip', header: 'IP', cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (l) => l.ipAddress || '—' },
            ]}
          />
        )}
      </div>
    </>
  );
}
