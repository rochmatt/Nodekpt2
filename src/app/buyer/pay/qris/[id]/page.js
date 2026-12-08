'use client';

/**
 * QRIS ShopeePay pay page (fallback while iPaymu is down, 2026-11-20).
 * Every checkout (order, cart, wallet top-up, invoice) redirects here when the buyer picks
 * "QRIS ShopeePay". The QR already carries the exact total (bill + unique code). The page polls
 * the bill; it turns paid when the owner's phone forwards the ShopeePay notification or an admin
 * confirms it. "I have paid" only alerts the admins — it never marks anything paid.
 */
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { QrCode, CheckCircle2, Clock, AlertTriangle, Download, ArrowLeft } from 'lucide-react';
import { api } from '../../../../lib/api';

const POLL_MS = 5000;
const card = { background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 7, padding: 20 };
const note = { fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)', margin: '10px 0 0' };

export default function QrisPayPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('qrisPay');
  const locale = useLocale();
  const [bill, setBill] = useState(null);
  const [error, setError] = useState(null);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(() => api.get(`/api/buyer/qris-payments/${id}`), [id]);

  useEffect(() => {
    let alive = true;
    let timer;
    const tick = () => load()
      .then((b) => {
        if (!alive) return;
        setBill(b);
        setError(null);
        if (b.status === 'OPEN' || (b.status === 'PAID' && !b.settled)) timer = setTimeout(tick, POLL_MS);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e.status === 404 ? t('notFound') : t('loadError'));
        timer = setTimeout(tick, POLL_MS * 3);
      });
    tick();
    return () => { alive = false; clearTimeout(timer); };
  }, [load, t]);

  async function claim() {
    setClaiming(true);
    try { setBill(await api.post(`/api/buyer/qris-payments/${id}/claim`, {})); }
    catch (e) { setError(e.message || t('loadError')); }
    finally { setClaiming(false); }
  }

  const rp = (v) => `Rp ${Number(v).toLocaleString('id-ID')}`;
  const wib = (d) => `${new Date(d).toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })} WIB`;
  const b = (c) => <strong>{c}</strong>;

  if (!bill) {
    return (
      <div style={{ maxWidth: 520, margin: '24px auto', padding: '0 16px' }}>
        <div style={card}>{error ? <p style={{ margin: 0, color: 'var(--tw-red-600)' }}>{error}</p> : <p style={{ margin: 0 }}>…</p>}</div>
      </div>
    );
  }

  const expired = bill.status === 'OPEN' && new Date(bill.payBefore) < new Date();
  const goOn = bill.returnUrl ? (
    <a href={bill.returnUrl} className="btn btn-primary" style={{ marginTop: 14, display: 'inline-flex' }}>{t('continue')}</a>
  ) : null;

  return (
    <div style={{ maxWidth: 520, margin: '24px auto', padding: '0 16px' }}>
      <Link href="/buyer/orders" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
        <ArrowLeft size={14} /> {t('back')}
      </Link>
      <div style={card}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 20, margin: '0 0 4px' }}>
          <QrCode size={20} /> {t('title')}
        </h1>
        {bill.label && <p style={{ ...note, marginTop: 0 }}>{t('forLabel', { label: bill.label })}</p>}

        {bill.status === 'PAID' && (
          <div style={{ marginTop: 16 }}>
            <p style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, margin: 0, color: 'var(--tw-emerald-700)' }}>
              <CheckCircle2 size={18} /> {bill.settled ? t('paid') : t('processing')}
            </p>
            {bill.settled && goOn}
          </div>
        )}

        {bill.status === 'CANCELLED' && (
          <p style={{ ...note, display: 'flex', gap: 8 }}><AlertTriangle size={16} style={{ flexShrink: 0 }} /> {t('cancelled')}</p>
        )}

        {expired && (
          <p style={{ ...note, display: 'flex', gap: 8 }}><AlertTriangle size={16} style={{ flexShrink: 0 }} /> {t('expired')}</p>
        )}

        {bill.status === 'OPEN' && !expired && (
          <>
            <div style={{ marginTop: 16, fontSize: 13, color: 'var(--text-secondary)' }}>{t('amountLabel')}</div>
            <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: 0.3 }}>{rp(bill.amount)}</div>
            <p style={{ ...note, marginTop: 4 }}>{t('codeNote', { code: bill.uniqueCode })}</p>

            {bill.qrImage && (
              <div style={{ textAlign: 'center', margin: '18px 0 6px' }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- data: URL, nothing to optimize */}
                <img src={bill.qrImage} alt={t('title')} width={300} height={300}
                  style={{ width: '100%', maxWidth: 300, height: 'auto', borderRadius: 7, border: '1px solid var(--border-color)', background: '#fff' }} />
                <div>
                  <a href={bill.qrImage} download={`qris-${bill.amount}.png`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, marginTop: 8 }}>
                    <Download size={14} /> {t('download')}
                  </a>
                </div>
              </div>
            )}

            <p style={note}>{t('steps')}</p>
            {bill.merchantName && <p style={note}>{t.rich('payee', { name: bill.merchantName, b })}</p>}
            <p style={{ ...note, display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={14} /> {t('payBefore', { time: wib(bill.payBefore) })}</p>
            <p style={note}>{t('autoNote')}</p>

            {bill.claimedAt ? (
              <p style={{ ...note, fontWeight: 600, color: 'var(--text-primary)' }}>{t('claimed')}</p>
            ) : (
              <button type="button" className="btn btn-primary" onClick={claim} disabled={claiming} style={{ marginTop: 14, width: '100%' }}>
                {claiming ? t('claiming') : t('claim')}
              </button>
            )}
          </>
        )}
        {error && <p style={{ ...note, color: 'var(--tw-red-600)' }}>{error}</p>}
      </div>
    </div>
  );
}
