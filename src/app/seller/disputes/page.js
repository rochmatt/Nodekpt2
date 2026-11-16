'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { StatusBadge, ReasonChip } from '../../components/disputeUtil';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

export default function SellerDisputesPage() {
  const t = useTranslations('sellerDisputes');
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/seller/disputes')
      .then((d) => setDisputes(d.disputes || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;

  // Group: needs response first
  const needsResponse = disputes.filter((d) => d.status === 'AWAITING_SELLER' || d.status === 'OPEN');
  const others = disputes.filter((d) => !needsResponse.includes(d));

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
            <div className={styles.emptyIcon}>⚖️</div>
            <div className={styles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyDesc')}</div>
          </div>
        </div>
      ) : (
        <>
          {needsResponse.length > 0 && (
            <div className={styles.card} style={{ marginBottom: 16, borderLeft: '4px solid #f97316' }}>
              <h3 className={styles.cardTitle} style={{ marginBottom: 8 }}>
                ⚠️ {t('needsResponse', { count: needsResponse.length })}
              </h3>
              <DisputeTable disputes={needsResponse} />
            </div>
          )}
          {others.length > 0 && (
            <div className={styles.card}>
              <h3 className={styles.cardTitle} style={{ marginBottom: 8 }}>{t('otherTitle')}</h3>
              <DisputeTable disputes={others} />
            </div>
          )}
        </>
      )}
    </>
  );
}

function DisputeTable({ disputes }) {
  const t = useTranslations('sellerDisputes');
  return (
    <ResponsiveTable
      data={disputes}
      rowKey={(d) => d.id}
      columns={[
        {
          key: 'no', header: 'No.', primary: true,
          cellStyle: { fontWeight: 600, fontFamily: 'var(--font-mono)' },
          render: (d) => <span style={{ fontFamily: 'var(--font-mono)' }}>{d.disputeNumber || d.id.slice(0, 8)}</span>,
        },
        { key: 'status', header: 'Status', mobileHeader: true, render: (d) => <StatusBadge status={d.status} /> },
        { key: 'order', header: 'Order', render: (d) => d.order?.orderNumber },
        { key: 'buyer', header: 'Buyer', render: (d) => d.order?.buyer?.name },
        { key: 'reason', header: t('colCategory'), render: (d) => <ReasonChip reason={d.reason} /> },
        { key: 'activity', header: t('colActivity'), cellStyle: { fontSize: 11, color: '#64748b' }, render: (d) => new Date(d.lastActivityAt).toLocaleString('id-ID') },
        {
          key: 'action', header: '', mobileFullWidth: true,
          render: (d) => <Link href={`/seller/disputes/${d.disputeNumber || d.id}`} className="btn btn-primary btn-sm">{t('respond')}</Link>,
        },
      ]}
    />
  );
}
