'use client';

/**
 * Order-receipt invoice (INV-*) renderer. Rendered by BOTH the buyer invoice page
 * (/buyer/invoices/order/[orderNumber]) and the admin invoice page
 * (/admin/orders/invoice/[ref]) from the same `invoice-view` payload
 * (services/invoiceView.buildForOrder). It maps that payload onto the shared
 * <InvoiceDocument>, so an order receipt looks exactly like a manual/renewal
 * invoice (MINV-*) on every surface — including the payment method and the
 * payment/refund history.
 *
 * Props:
 *   data      — the invoice-view payload (assumed present; caller handles loading/404)
 *   backHref  — where the "back" link points when onBack is not given (e.g. buyer: /buyer/invoices)
 *   backLabel — link text (defaults to the i18n "all invoices")
 *   onBack    — optional click handler; when given the back control is a <button> that
 *               runs it (e.g. router.back() to return to the page the user came from)
 *               instead of navigating to a fixed backHref
 *   pdfHref   — the caller's PDF-stream endpoint, or null/'' to hide the download button
 *
 * i18n comes from the GLOBAL NextIntlClientProvider (root layout), so this renders
 * correctly on admin pages too even though admin copy is otherwise hardcoded.
 */
import { useTranslations } from 'next-intl';
import InvoiceDocument from './InvoiceDocument';
import { paymentMethodLabel } from '../lib/paymentMethod';

export default function InvoiceDocView({ data, backHref, backLabel, pdfHref, onBack }) {
  const t = useTranslations('invoiceDoc');
  const it = data.item || {};
  const cancelled = data.orderStatus === 'CANCELLED';
  const total = Number(data.total || 0);

  // The endpoint only serves PAID orders, so the receipt is settled in full (a mixed
  // wallet + gateway payment is still ONE payment row carrying the full amount).
  // A cancelled order keeps its paid history; the refund shows as money back.
  const transactions = (data.payments || []).map((p) => (p.type === 'REFUND'
    ? { date: p.date, gateway: `${t('txRefund')} · ${paymentMethodLabel({ gateway: p.gateway || 'wallet' }, t)}`, ref: p.ref, amount: -Math.abs(Number(p.amount || 0)) }
    : { date: p.date, gateway: paymentMethodLabel(p, t) || '—', ref: p.ref, amount: Number(p.amount || 0) }));

  const subLines = [
    [data.orderNumber, it.ip, it.ipv6, it.hostname].filter(Boolean).join(' · '),
    [it.specText, it.os, it.location].filter(Boolean).join(' · '),
    [it.category, data.seller ? t('soldBy', { store: data.seller }) : null].filter(Boolean).join(' · '),
    data.bonus ? t('bonusLine', { n: data.bonus.value, unit: data.bonus.unit === 'MONTH' ? t('unitMonth') : t('unitDay') }) : null,
  ];
  // Seller promotion / voucher (services/promotions/receipt.js — same lines as the PDF).
  const discounts = (data.discounts || []).map((d) => ({
    label: d.kind === 'VOUCHER' ? t('discountVoucher', { code: d.label }) : t('discountPromo', { name: d.label }),
    amount: Number(d.amount || 0),
  }));

  return (
    <InvoiceDocument
      back={onBack ? { onClick: onBack, label: backLabel } : backHref ? { href: backHref, label: backLabel } : null}
      pdfHref={pdfHref || null}
      number={data.invoiceNumber || data.orderNumber}
      status={cancelled ? 'CANCELLED' : 'PAID'}
      paidAt={data.paidAt}
      issueDate={data.issueDate}
      billedTo={data.billedTo}
      payTo={data.payTo}
      payToFallback={data.seller}
      period={it.billingMode === 'HOURLY'
        ? { text: t('billingHourly') }
        : (it.periodStart && it.periodEnd ? { start: it.periodStart, end: it.periodEnd } : null)}
      paymentMethod={data.paymentMethod ? paymentMethodLabel(data.paymentMethod, t) : null}
      items={[{ description: it.productName, qty: 1, amount: discounts.length && data.listPrice != null ? data.listPrice : data.subtotal, subLines }]}
      discounts={discounts}
      subtotal={data.subtotal}
      ppn={data.ppn}
      credit={total}
      total={total}
      transactions={transactions}
      balance={0}
    />
  );
}
