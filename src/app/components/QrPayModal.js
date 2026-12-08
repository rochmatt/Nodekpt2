'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { QrCode, X, Loader2, CheckCircle2, Copy, Check, Landmark, Wallet, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

// In-app payment modal shared by every iPaymu flow. Shows a QRIS code OR a VA
// transfer instruction, then polls until paid — no redirect to iPaymu's pages.
//   qr        : { amount, paymentUrl, image? (QRIS data-url), vaNumber?, vaBank? } | null
//   statusUrl : endpoint to poll for payment status
//   paidWhen  : (statusJson) => boolean  — true once the webhook has settled
//   onPaid    : () => void               — refresh the parent (balance / order)
//   onClose   : () => void               — also called by itself 2.6 s after a 'paid' outcome
//   paidText  : optional success line (default: a plain "Payment received" — callers say what
//               the payment did, e.g. the wallet's "balance added", which is false for an order)
//   vaHint    : optional line under the VA number (default: confirmed automatically, no claim
//               about where the money goes)
//   outcomeOf : optional (statusJson) => null
//               | { kind: 'credited', reason: 'ended' | 'cancelled' | 'cart', amount? } — the money
//                 landed on a bill that could not use it and was added to the buyer's wallet instead
//                 ('cart' = a cart whose orders had all closed; amount = what was credited, if it
//                 can differ from qr.amount)
//               | { kind: 'voided', refundable: boolean } — the bill was cancelled while this
//                 modal was open, so the QR/VA must not be paid; refundable = a late payment
//                 still goes to the wallet (polling continues so that shows up here)
export default function QrPayModal({ qr, statusUrl, paidWhen, onPaid, onClose, paidText, vaHint, outcomeOf }) {
  const t = useTranslations('wallet');
  // null while waiting | { kind: 'paid' } | an outcomeOf() result
  const [outcome, setOutcome] = useState(null);
  const [copied, setCopied] = useState(false);
  const cfg = useRef({});
  useEffect(() => { cfg.current = { statusUrl, paidWhen, onPaid, onClose, outcomeOf }; }, [statusUrl, paidWhen, onPaid, onClose, outcomeOf]);

  useEffect(() => { const timer = setTimeout(() => { setOutcome(null); setCopied(false); }, 0); return () => clearTimeout(timer); }, [qr]);

  const copyVa = () => {
    try {
      navigator.clipboard?.writeText(String(qr?.vaNumber || ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked — buyer can still read the number */ }
  };
  const isVa = !!(qr && qr.vaNumber && !qr.image);
  const paid = outcome?.kind === 'paid';
  // Paid and wallet-credited are final. A voided bill keeps polling only when a late
  // payment would still reach the wallet (it then turns into 'credited' here).
  const settled = paid || outcome?.kind === 'credited' || (outcome?.kind === 'voided' && !outcome.refundable);

  useEffect(() => {
    if (!qr || settled) return undefined;
    let stop = false;
    const iv = setInterval(async () => {
      try {
        const { statusUrl: url, paidWhen: isPaid, onPaid: paidCb, outcomeOf: outcomeFn } = cfg.current;
        const s = await api.get(url);
        if (stop) return;
        if (isPaid(s)) {
          setOutcome({ kind: 'paid' });
          paidCb?.();
          return;
        }
        const o = outcomeFn?.(s);
        // Stays open on purpose: the buyer has to read where the money went.
        if (o) setOutcome((prev) => (prev?.kind === o.kind && prev?.reason === o.reason && prev?.refundable === o.refundable ? prev : o));
      } catch { /* transient — keep polling */ }
    }, 4000);
    return () => { stop = true; clearInterval(iv); };
  }, [qr, settled]);

  // Only 'paid' closes itself, 2.6 s after the buyer has seen it ('credited'/'voided' stay open
  // to be read). Its own effect: a timer started inside the poll above never fired, because
  // turning 'paid' re-runs that effect and its cleanup stopped everything first.
  useEffect(() => {
    if (!paid) return undefined;
    const timer = setTimeout(() => cfg.current.onClose?.(), 2600);
    return () => clearTimeout(timer);
  }, [paid, qr]);

  if (!qr) return null;

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
    >
      <style>{'@keyframes nkspin{to{transform:rotate(360deg)}}'}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, maxWidth: 360, width: '100%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)', textAlign: 'center' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
            {isVa ? <Landmark size={18} color="#0d9488" /> : <QrCode size={18} color="#0d9488" />}{' '}
            {outcome?.kind === 'credited' || outcome?.kind === 'voided' ? t('qrStatusTitle') : isVa ? t('vaTitle') : t('qrTitle')}
          </h3>
          <button onClick={onClose} aria-label={t('qrClose')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 0, display: 'flex' }}>
            <X size={20} />
          </button>
        </div>

        {paid ? (
          <div style={{ padding: '32px 8px' }}>
            <CheckCircle2 size={56} color="#0d9488" style={{ marginBottom: 12 }} />
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{paidText || t('qrPaidGeneric')}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-primary)', marginTop: 6 }}>{rupiah(qr.creditedAmount ?? qr.amount)}</div>
          </div>
        ) : outcome?.kind === 'credited' ? (
          <div role="status" style={{ padding: '18px 4px 4px' }}>
            <span style={{ width: 56, height: 56, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', marginBottom: 12 }}>
              <Wallet size={28} />
            </span>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{t('qrCreditedTitle')}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-primary)', margin: '6px 0 10px', fontVariantNumeric: 'tabular-nums' }}>{rupiah(outcome.amount ?? qr.amount)}</div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55, margin: '0 0 8px' }}>
              {outcome.reason === 'ended' ? t('qrCreditedEnded') : outcome.reason === 'cart' ? t('qrCreditedCart') : outcome.reason === 'duplicate' ? t('qrCreditedDuplicate') : t('qrCreditedCancelled')}
            </p>
            <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', lineHeight: 1.5, margin: '0 0 16px' }}>
              {outcome.reason === 'cart' ? t('qrCreditedCartHint') : outcome.reason === 'duplicate' ? t('qrCreditedDuplicateHint') : t('qrCreditedHint')}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href="/buyer/wallet" className="btn btn-primary btn-sm" style={{ gap: 6 }}>
                <Wallet size={14} /> {t('qrOpenWallet')}
              </Link>
              {outcome.reason === 'cart'
                ? <Link href="/buyer/orders" className="btn btn-secondary btn-sm">{t('qrOpenOrders')}</Link>
                : <Link href="/buyer/subscriptions" className="btn btn-secondary btn-sm">{t('qrOpenSubscriptions')}</Link>}
            </div>
          </div>
        ) : outcome?.kind === 'voided' ? (
          <div role="status" style={{ padding: '18px 4px 4px' }}>
            <span style={{ width: 56, height: 56, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'var(--status-warn-bg)', color: 'var(--status-warn-fg)', marginBottom: 12 }}>
              <AlertTriangle size={26} />
            </span>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{t('qrVoidedTitle')}</div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55, margin: '8px 0' }}>{t('qrVoidedBody')}</p>
            <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', lineHeight: 1.5, margin: '0 0 14px' }}>
              {outcome.refundable ? t('qrVoidedRefundable') : t('qrVoidedSupport')}
            </p>
            {!outcome.refundable && (
              <Link href="/buyer/support" className="btn btn-secondary btn-sm">{t('qrContactSupport')}</Link>
            )}
          </div>
        ) : (
          <>
            {isVa ? (
              <>
                <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 4 }}>{t('qrTotal')}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12 }}>{rupiah(qr.amount)}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginBottom: 6, textAlign: 'left' }}>{t('vaNumberLabel', { bank: qr.vaBank || 'VA' })}</div>
                <button type="button" onClick={copyVa} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 14px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', borderRadius: 8, cursor: 'pointer', marginBottom: 12 }}>
                  <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{qr.vaNumber}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--accent-primary)', fontWeight: 600, flexShrink: 0 }}>
                    {copied ? <><Check size={14} /> {t('vaCopied')}</> : <><Copy size={14} /> {t('vaCopy')}</>}
                  </span>
                </button>
                <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', lineHeight: 1.5, margin: '0 0 12px', textAlign: 'left' }}>{vaHint || t('vaHintGeneric')}</p>
              </>
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr.image} alt="QRIS" width={236} height={236} style={{ display: 'block', margin: '6px auto 12px', borderRadius: 8 }} />
                <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>{t('qrTotal')}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 10 }}>{rupiah(qr.amount)}</div>
                <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', lineHeight: 1.5, margin: '0 0 12px' }}>{t('qrHint')}</p>
              </>
            )}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--accent-primary)', fontSize: 13, fontWeight: 600 }}>
              <Loader2 size={15} style={{ animation: 'nkspin 1s linear infinite' }} /> {t('qrWaiting')}
            </div>
            {qr.paymentUrl && !isVa && (
              <a href={qr.paymentUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 14, fontSize: 12.5, color: '#94a3b8', textDecoration: 'underline' }}>
                {t('qrFallback')}
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}
