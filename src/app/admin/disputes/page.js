'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import { StatusBadge, ReasonChip, STATUS_BADGE } from '../../components/disputeUtil';
import { providerTag } from '../../lib/providerLabel';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const STATUS_FILTERS = [
  { key: '', label: 'Semua' },
  { key: 'OPEN', label: 'Baru' },
  { key: 'AWAITING_BUYER', label: 'Tunggu Buyer' },
  { key: 'AWAITING_SELLER', label: 'Tunggu Seller' },
  { key: 'AWAITING_ADMIN', label: 'Tunggu Admin', urgent: true },
  { key: 'RESOLVED_BUYER', label: 'Buyer Menang' },
  { key: 'RESOLVED_SELLER', label: 'Seller Menang' },
  { key: 'RESOLVED_PARTIAL', label: 'Partial' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function AdminDisputesPage() {
  const [disputes, setDisputes] = useState(() => previewData('/api/admin/disputes', { role: 'ADMIN' })?.disputes || []);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('');

  async function load(status = '') {
    setLoading(true);
    try {
      const url = status ? `/api/admin/disputes?status=${status}` : '/api/admin/disputes';
      const d = await api.get(url);
      setDisputes(d.disputes || []);
    } finally { setLoading(false); }
  }

  useEffect(() => { load(filter); }, [filter]);

  const counts = STATUS_FILTERS.reduce((acc, s) => {
    acc[s.key] = disputes.filter((d) => !s.key || d.status === s.key).length;
    return acc;
  }, {});

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Mediasi Sengketa</h1>
        <p className={styles.pageSubtitle}>
          Investigasi & resolusi komplain buyer terhadap seller
        </p>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {STATUS_FILTERS.map((s) => (
          <button key={s.key || 'all'}
            onClick={() => setFilter(s.key)}
            style={{
              padding: '6px 14px', borderRadius: 6, border: 'none',
              cursor: 'pointer', fontSize: 13, fontWeight: 600,
              background: filter === s.key ? '#0d9488' : (s.urgent ? '#fee2e2' : '#f1f5f9'),
              color: filter === s.key ? '#fff' : (s.urgent ? '#991b1b' : '#475569'),
            }}>
            {s.urgent && '🚨 '}{s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <PageSkeleton />
      ) : disputes.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>⚖️</div>
            <div className={styles.emptyTitle}>Tidak ada sengketa</div>
          </div>
        </div>
      ) : (
        <ResponsiveTable
          data={disputes}
          rowKey={(d) => d.id}
          columns={[
            {
              key: 'no', header: 'No.', primary: true, cellStyle: { fontWeight: 600, fontFamily: 'var(--font-mono)' },
              render: (d) => <span style={{ fontFamily: 'var(--font-mono)' }}>{d.disputeNumber || d.id.slice(0, 8)}</span>,
            },
            { key: 'status', header: 'Status', mobileHeader: true, render: (d) => <StatusBadge status={d.status} /> },
            {
              key: 'order', header: 'Order',
              render: (d) => {
                const tag = providerTag(d.order?.package?.bareMetalServerId ? 'BAREMETAL' : d.order?.package?.fulfillmentType);
                return (
                  <>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{d.order?.orderNumber || '-'}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {d.order?.package?.name}
                      {d.order?.package && <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 5, background: tag.bg, color: tag.fg }}>{tag.label}</span>}
                    </div>
                  </>
                );
              },
            },
            {
              key: 'parties', header: 'Buyer / Seller', cellStyle: { fontSize: 12 },
              render: (d) => (
                <>
                  <div>🛒 {d.order?.buyer?.name || d.order?.buyer?.email}</div>
                  <div style={{ color: '#94a3b8' }}>🏪 {d.order?.seller?.storeName}</div>
                </>
              ),
            },
            { key: 'reason', header: 'Kategori', render: (d) => <ReasonChip reason={d.reason} /> },
            { key: 'amount', header: 'Nilai', render: (d) => `Rp ${Number(d.order?.amount || 0).toLocaleString('id-ID')}` },
            { key: 'mediator', header: 'Mediator', cellStyle: { fontSize: 12 }, render: (d) => d.assignedAdmin?.name || <span style={{ color: '#94a3b8' }}>—</span> },
            { key: 'activity', header: 'Aktivitas', cellStyle: { fontSize: 11, color: '#64748b' }, render: (d) => new Date(d.lastActivityAt).toLocaleString('id-ID') },
            {
              key: 'action', header: '', mobileFullWidth: true,
              render: (d) => <Link href={`/admin/disputes/${d.disputeNumber || d.id}`} className="btn btn-primary btn-sm">Mediasi →</Link>,
            },
          ]}
        />
      )}
    </>
  );
}
