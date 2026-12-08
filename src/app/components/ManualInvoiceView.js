'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FileText, Wallet, ServerOff, RefreshCcw } from 'lucide-react';
import { api } from '../lib/api';
import { PageSkeleton } from './Skeleton';
import InvoicePaymentDialog from './InvoicePaymentDialog';
import { payable, serviceEnded, serviceText, renewalHref, renewalLinkOnly, paidToWallet } from '../lib/invoiceBuyer';
import InvoiceDocument from './InvoiceDocument';
import { useBreadcrumbTitle } from './Breadcrumbs';
import { paymentMethodLabel } from '../lib/paymentMethod';

/**
 * MANUAL/RENEWAL invoice page (MINV-*), shared by the buyer and seller surfaces.
 * Loads the invoice + "Pay to" block and opens the shared payment dialog; the
 * document itself is the shared <InvoiceDocument> (same layout as the order
 * receipts, INV-*). `role` picks the scoped API + back link; the buyer never sees
 * the seller's platform-fee split. Renewal bills the buyer can't pay here (service
 * ended, reseller line, payment sent to the wallet) say why in the status box.
 */
export default function ManualInvoiceView({ role }) {
  const t = useTranslations('invoiceDoc');
  const { id } = useParams();
  const base = role === 'seller' ? '/seller' : '/buyer';
  const isBuyer = role === 'buyer';

  const [inv, setInv] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [payTo, setPayTo] = useState(null);
  const [showPayment, setShowPayment] = useState(false);
  const requestSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      const d = await api.get(`/api${base}/invoices/${id}`);
      if (seq !== requestSeq.current) return;
      setInv(d.invoice || d);
      setPayTo(d.payTo || null);
      setErr(null);
    } catch (e) { if (seq === requestSeq.current) setErr(e.message || t('loadError')); }
    finally { if (seq === requestSeq.current) setLoading(false); }
  }, [id, base, t]);

  const invalidate = useCallback(() => { requestSeq.current++; }, []);
  useEffect(() => { const timer = setTimeout(load, 0); return () => { clearTimeout(timer); invalidate(); }; }, [load, invalidate]);
  useBreadcrumbTitle(inv?.invoiceNumber);
  if (loading) return <PageSkeleton />;

  if (err || !inv) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 16px', textAlign: 'center' }}>
        <FileText size={40} style={{ color: 'var(--text-tertiary)', marginBottom: 12 }} />
        <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>{err || t('notFound')}</p>
        <Link href={`${base}/invoices`} className="btn btn-secondary btn-sm">{t('allInvoices')}</Link>
      </div>
    );
  }

  const items = inv.items || [];
  const svcText = serviceText(inv);
  const showPay = isBuyer && payable(inv);
  const ended = isBuyer && serviceEnded(inv);
  const toWallet = paidToWallet(inv);
  const methodLabel = paymentMethodLabel({ gateway: inv.paymentMethod }, t);
  // Invoice settlement and wallet allocations are separate ledger events.
  const paid = inv.status === 'PAID';
  const credit = paid ? Number(inv.totalAmount || 0) : 0;
  // A cancelled invoice is void: nothing is owed on it.
  const balance = inv.status === 'CANCELLED' ? 0 : Number(inv.totalAmount || 0) - credit;
  const txns = (inv.transactions || []).map(x => ({ ...x,
    gateway: paymentMethodLabel({ gateway: x.gateway }, t) || '—',
    amount: x.kind === 'refund' ? -Math.abs(Number(x.amount)) : Number(x.amount),
  }));
  const serviceLine = svcText ? t('serviceOf', { service: svcText }) : null;

  return (
    <InvoiceDocument
      pdfHref={`/api${base}/invoices/${id}/pdf`}
      number={inv.invoiceNumber}
      status={inv.status === 'UNPAID' && inv.dueAt && new Date(inv.dueAt) < new Date() ? 'OVERDUE' : inv.status}
      dueAt={inv.dueAt}
      paidAt={inv.paidAt}
      issueDate={inv.createdAt}
      statusExtra={showPay ? (
        renewalLinkOnly(inv) ? (
          <div className="no-print" style={{ marginTop: 14, display: 'grid' }}>
            <Link href={renewalHref(inv)} className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
              <RefreshCcw size={15} /> {t('renewOnServicePage')}
            </Link>
          </div>
        ) : (
          <div className="no-print" style={{ marginTop: 14, display: 'grid', gap: 8, textAlign: 'left' }}>
            <button type="button" className="btn btn-primary" onClick={() => setShowPayment(true)}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
              <Wallet size={15} /> {t('payNow')}
            </button>
          </div>
        )
      ) : toWallet ? (
        <StatusNote Icon={Wallet} title={t('paidToWalletTitle')} body={t(inv.status === 'PAID' ? 'duplicateToWalletBody' : isBuyer ? 'paidToWalletBody' : 'paidToWalletSellerBody')} service={serviceLine}
          links={isBuyer ? [{ href: '/buyer/wallet', label: t('openWallet') }, { href: renewalHref(inv), label: t('viewServices') }] : []} />
      ) : ended && inv.status !== 'PAID' ? (
        <StatusNote Icon={ServerOff} danger service={serviceLine}
          title={inv.status === 'CANCELLED' ? t('serviceEnded') : t('serviceEndedTitle')}
          body={inv.status === 'CANCELLED' ? t('serviceEndedHint') : t('serviceEndedBody')}
          links={[{ href: renewalHref(inv), label: t('viewServices') }]} />
      ) : isBuyer && inv.paymentBlocked && inv.status === 'UNPAID' ? (
        <StatusNote Icon={ServerOff} title={t('paymentUnavailable')} body={t('serviceUnavailable')} links={[{ href: renewalHref(inv), label: t('viewServices') }]} />
      ) : null}
      billedTo={inv.buyer}
      payTo={payTo}
      payToFallback={inv.seller?.storeName}
      period={inv.periodStart || inv.periodEnd ? { start: inv.periodStart, end: inv.periodEnd } : null}
      paymentMethod={methodLabel}
      items={items.map((it, i) => ({
        description: it.description,
        qty: it.qty,
        amount: Number(it.qty) * Number(it.unitPrice),
        subLines: i === 0 && svcText ? [svcText] : [],
      }))}
      subtotal={inv.subtotal}
      credit={credit}
      total={inv.totalAmount}
      youReceive={null}
      settlement={role === 'seller' ? inv.settlement : null}
      ledgerMissing={paid && !inv.ledgerAvailable}
      transactions={txns}
      balance={balance}
      notice={inv.notes?.includes('Biaya IPv4 tambahan untuk periode ini dibebaskan.') ? t('waiverNote') : null}
      notes={inv.notes}
    >
      {isBuyer && showPayment && <InvoicePaymentDialog key={inv.id} invoice={inv} onClose={() => setShowPayment(false)} onChanged={load} />}
    </InvoiceDocument>
  );
}

// Why a bill has no pay button, inside the status box. The links never print.
function StatusNote({ Icon, danger = false, title, body, service, links = [] }) {
  return (
    <div role="note" style={{ marginTop: 14, textAlign: 'left', padding: '12px 14px', borderRadius: 7, background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 13.5, fontWeight: 700, lineHeight: 1.4, color: danger ? 'var(--status-unpaid-fg)' : 'var(--tint-accent-fg)' }}>
        <Icon size={15} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{title}</span>
      </div>
      <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55, margin: '6px 0 0' }}>{body}</p>
      {service && <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginTop: 6, overflowWrap: 'anywhere' }}>{service}</div>}
      {links.length > 0 && (
        <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          {links.map((l) => <Link key={l.href} href={l.href} className="btn btn-secondary btn-sm">{l.label}</Link>)}
        </div>
      )}
    </div>
  );
}
