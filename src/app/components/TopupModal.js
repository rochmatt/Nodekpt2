'use client';

/**
 * Bandwidth top-up modal.
 *
 * Flow:
 *   1. GET /api/buyer/vps/:id/topup-packages → list
 *   2. GET /api/buyer/payment/gateways → which gateways are enabled
 *   3. User picks package + gateway → POST /api/buyer/vps/:id/topup
 *   4. Redirect window.location to paymentUrl
 *   5. After return, UsagePanel auto-reloads bandwidth summary
 */
import { useCallback, useEffect, useState } from 'react';
import { X, Loader2, Zap, CreditCard, ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useToast } from './Toast';
import QrPayModal from './QrPayModal';
import EscapeToClose from './EscapeToClose';

function fmt(n) { return Number(n || 0).toLocaleString('id-ID'); }

export default function TopupModal({ open, vpsId, onClose }) {
  const t = useTranslations('topupModal');
  const tc = useTranslations('common');
  const [packages, setPackages] = useState([]);
  const [gateways, setGateways] = useState([]);
  const [picked, setPicked] = useState(null);
  const [gateway, setGateway] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [qr, setQr] = useState(null); // in-app QRIS modal
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([
        api.get(`/api/buyer/vps/${vpsId}/topup-packages`),
        api.get(`/api/buyer/payment/gateways`),
      ]);
      setPackages(a.packages || []);
      const gws = b.gateways || [];
      setGateways(gws);
      if (gws.length === 1) setGateway(gws[0].id);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }, [vpsId, addToast, t]);

  useEffect(() => { if (open) load(); }, [open, load]);

  async function submit() {
    if (!picked || !gateway) return;
    setSubmitting(true);
    try {
      const r = await api.post(`/api/buyer/vps/${vpsId}/topup`, {
        packageId: picked.id,
        gateway,
      });
      if (r.qrImage) {
        setQr({ image: r.qrImage, amount: r.chargeAmount ?? r.amount, orderId: r.orderId, paymentUrl: r.paymentUrl });
        setSubmitting(false);
      } else if (r.paymentUrl) {
        window.location.href = r.paymentUrl; // gateway without in-app QR → redirect
      } else {
        addToast(t('noUrl'), 'error');
        setSubmitting(false);
      }
    } catch (e) {
      addToast(e.message || t('failed'), 'error');
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
      padding: 16,
    }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{
        background: 'var(--bg-card)', borderRadius: 12, padding: 24,
        maxWidth: 520, width: '100%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        maxHeight: '90vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={22} color="#0d9488" />
            <h3 style={{ margin: 0, fontSize: 18 }}>{t('title')}</h3>
          </div>
          <button onClick={onClose} aria-label={tc('close')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', marginTop: 0, marginBottom: 16 }}>
          {t('intro')}
        </p>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
            <Loader2 size={20} className="spin" /> {t('loading')}
          </div>
        ) : packages.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
            {t('empty')}
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {packages.map((p) => (
                <label key={p.id} style={{
                  display: 'flex', gap: 12, padding: 14,
                  border: `2px solid ${picked?.id === p.id ? '#0d9488' : 'var(--border-color)'}`,
                  borderRadius: 10, cursor: 'pointer',
                  background: picked?.id === p.id ? 'var(--tint-accent-bg)' : 'var(--bg-card)',
                  transition: 'all 0.15s',
                }}>
                  <input
                    type="radio"
                    name="pkg"
                    checked={picked?.id === p.id}
                    onChange={() => setPicked(p)}
                    style={{ marginTop: 4 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{p.label}</div>
                      <div style={{ fontWeight: 700, fontSize: 16, color: '#0d9488' }}>
                        Rp {fmt(p.price)}
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {t('extraQuota', { amount: p.bytesGb >= 1024 ? (p.bytesGb / 1024).toFixed(0) + ' TB' : p.bytesGb.toFixed(0) + ' GB' })}
                      {p.sellerOverride && (
                        <span style={{ marginLeft: 6, padding: '1px 6px', background: 'var(--tw-indigo-100)', color: 'var(--tw-indigo-800)', borderRadius: 999, fontSize: 10, fontWeight: 600 }}>
                          {t('seller')}
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              ))}
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                <CreditCard size={12} style={{ display: 'inline', marginRight: 4 }} />
                {t('method')}
              </label>
              {gateways.length === 0 ? (
                <div style={{ fontSize: 12, color: '#ef4444', padding: 8 }}>
                  {t('noGateway')}
                </div>
              ) : (
                <select value={gateway} onChange={(e) => setGateway(e.target.value)}
                  className="input" style={{ width: '100%' }}>
                  <option value="">{t('choose')}</option>
                  {gateways.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={onClose} className="btn btn-sm btn-secondary">
                {tc('cancel')}
              </button>
              <button onClick={submit}
                disabled={!picked || !gateway || submitting}
                className="btn btn-sm"
                style={{
                  background: '#0d9488', color: '#fff',
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  opacity: (!picked || !gateway || submitting) ? 0.6 : 1,
                }}>
                {submitting ? <Loader2 size={12} className="spin" /> : <ArrowRight size={12} />}
                {t('continue')}
              </button>
            </div>

            {picked && gateway && (
              <div style={{
                marginTop: 12, padding: 10, background: 'var(--bg-primary)', borderRadius: 8,
                fontSize: 12, color: 'var(--tw-slate-600)',
              }}>
                {t.rich('redirectNote', { gateway: gateways.find((g) => g.id === gateway)?.name || '', amount: `Rp ${fmt(picked.price)}`, b: (c) => <strong>{c}</strong> })}
              </div>
            )}
          </>
        )}

        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
          .spin { animation: spin 1s linear infinite; }
        `}</style>
      </div>
      <QrPayModal
        qr={qr}
        statusUrl={qr ? `/api/buyer/topup-orders/${qr.orderId}` : ''}
        paidWhen={(d) => d?.order?.status === 'APPLIED'}
        paidText={t('paid')}
        onPaid={() => addToast(t('paid'), 'success')}
        onClose={() => { setQr(null); onClose?.(); }}
      />
    </div>
  );
}
