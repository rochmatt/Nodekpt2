'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Scale } from 'lucide-react';
import { api } from '../../lib/api';
import { StatusBadge, ReasonChip } from '../../components/disputeUtil';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

export default function BuyerDisputesPage() {
  const t = useTranslations('buyerDisputes');
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/buyer/disputes')
      .then((d) => setDisputes(d.disputes || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>
          {t('subtitle')}
        </p>
      </div>

      {disputes.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Scale size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={styles.emptyDesc}>
              {t('emptyDesc')}
            </div>
          </div>
        </div>
      ) : (
        <ResponsiveTable
          data={disputes}
          rowKey={(d) => d.id}
          columns={[
            {
              key: 'no', header: t('colNumber'), primary: true,
              cellStyle: { fontWeight: 600, fontFamily: 'var(--font-mono)' },
              render: (d) => <span style={{ fontFamily: 'var(--font-mono)' }}>{d.disputeNumber || d.id.slice(0, 8)}</span>,
            },
            {
              key: 'status', header: 'Status', mobileHeader: true,
              render: (d) => <StatusBadge status={d.status} />,
            },
            {
              key: 'order', header: 'Order',
              render: (d) => (
                <>
                  <Link href={`/buyer/orders/${d.order?.orderNumber || d.order?.id}`} style={{ color: 'var(--primary, #6366f1)' }}>
                    {d.order?.orderNumber || d.order?.id?.slice(0, 8)}
                  </Link>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{d.order?.package?.name}</div>
                </>
              ),
            },
            { key: 'reason', header: t('colCategory'), render: (d) => <ReasonChip reason={d.reason} /> },
            { key: 'opened', header: t('colOpened'), cellStyle: { fontSize: 12 }, render: (d) => new Date(d.createdAt).toLocaleDateString('id-ID') },
            {
              key: 'lastActivity', header: t('colLastActivity'), cellStyle: { fontSize: 12, color: 'var(--text-tertiary)' },
              render: (d) => new Date(d.lastActivityAt).toLocaleString('id-ID'),
            },
            {
              key: 'action', header: '', mobileFullWidth: true,
              render: (d) => <Link href={`/buyer/disputes/${d.disputeNumber || d.id}`} className="btn btn-secondary btn-sm">{t('open')}</Link>,
            },
          ]}
        />
      )}
    </>
  );
}
