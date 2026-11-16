'use client';

/**
 * Admin invoice page — the SAME per-service invoice (INV-*) the buyer sees, for ANY
 * order, reachable from admin surfaces (e.g. the reseller "Active customer VPS"
 * panel's per-row Invoice button). Backed by GET /api/admin/orders/:ref/invoice-view
 * (orders.read; accepts a UUID or an orderNumber). Lives under /admin/orders/* so it
 * inherits the orders.read route guard — no menu entry (link-only detail page).
 * Renders the shared <InvoiceDocView>; the back-link returns to the order detail.
 */
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FileText } from 'lucide-react';
import { api } from '../../../../lib/api';
import { PageSkeleton } from '../../../../components/Skeleton';
import InvoiceDocView from '../../../../components/InvoiceDocView';

export default function AdminInvoicePage() {
  const { ref } = useParams();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get(`/api/admin/orders/${ref}/invoice-view`)
      .then((d) => { if (alive) { setData(d); setLoading(false); } })
      .catch((e) => { if (alive) { setErr(e.message || 'Gagal memuat invoice'); setLoading(false); } });
    return () => { alive = false; };
  }, [ref]);

  if (loading) return <PageSkeleton />;

  if (err || !data) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 16px', textAlign: 'center' }}>
        <FileText size={40} style={{ color: 'var(--text-tertiary)', marginBottom: 12 }} />
        <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>{err || 'Invoice tidak ditemukan'}</p>
        <Link href="/admin/orders" className="btn btn-secondary btn-sm">Kembali</Link>
      </div>
    );
  }

  return (
    <InvoiceDocView
      data={data}
      backLabel="Kembali"
      onBack={() => {
        // Return to wherever the operator came from (e.g. the reseller panel);
        // fall back to the order detail when opened directly with no history.
        if (typeof window !== 'undefined' && window.history.length > 1) router.back();
        else router.push(`/admin/orders/${data.orderId}`);
      }}
      pdfHref={data.hasPdf ? `/api/admin/orders/${data.orderId}/invoice` : null}
    />
  );
}
