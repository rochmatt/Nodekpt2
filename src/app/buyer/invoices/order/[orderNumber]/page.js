'use client';

/**
 * Buyer per-service invoice page. Fetches the invoice-view payload and renders the
 * shared <InvoiceDocView> (also used by the admin invoice page) so both stay identical.
 */
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FileText } from 'lucide-react';
import { api } from '../../../../lib/api';
import { useToast } from '../../../../components/Toast';
import { PageSkeleton } from '../../../../components/Skeleton';
import InvoiceDocView from '../../../../components/InvoiceDocView';
import { useBreadcrumbTitle } from '../../../../components/Breadcrumbs';

export default function InvoiceViewPage() {
  const t = useTranslations('invoiceDoc');
  const { addToast } = useToast();
  const { orderNumber } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let stop = false;
    (async () => {
      try {
        const d = await api.get(`/api/buyer/orders/${orderNumber}/invoice-view`);
        if (!stop) setData(d);
      } catch (e) {
        if (!stop) { setErr(e.message || t('loadError')); addToast(e.message || t('loadError'), 'error'); }
      } finally { if (!stop) setLoading(false); }
    })();
    return () => { stop = true; };
  }, [orderNumber, addToast, t]);

  useBreadcrumbTitle(data?.invoiceNumber);

  if (loading) return <PageSkeleton />;

  if (err || !data) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 16px', textAlign: 'center' }}>
        <FileText size={40} style={{ color: 'var(--text-tertiary)', marginBottom: 12 }} />
        <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>{err || t('notFound')}</p>
        <Link href="/buyer/invoices" className="btn btn-secondary btn-sm">{t('allInvoices')}</Link>
      </div>
    );
  }

  return (
    <InvoiceDocView
      data={data}
      pdfHref={data.hasPdf ? `/api/buyer/orders/${data.orderId}/invoice` : null}
    />
  );
}
