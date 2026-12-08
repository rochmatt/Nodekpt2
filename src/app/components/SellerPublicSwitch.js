'use client';

// Seller view of a buyer's NAT → public IP switch: status, failure reason and "Try again".
import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useToast } from './Toast';

export default function SellerPublicSwitch({ vpsId }) {
  const t = useTranslations('sellerPublicSwitch');
  const { addToast } = useToast();
  const [row, setRow] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.get(`/api/seller/customer-vps/${vpsId}/public-ip`).then((r) => setRow(r.row)).catch(() => setRow(null)), [vpsId]);
  useEffect(() => { load(); }, [load]);
  if (!row) return null;

  async function retry() {
    setBusy(true);
    try { await api.post(`/api/seller/customer-vps/${vpsId}/public-ip/retry`, {}); addToast(t('retryStarted'), 'success'); await load(); }
    catch (e) { addToast(e.message || t('retryFailed'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <section aria-labelledby="seller-ipswitch-heading" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 16, marginTop: 16, minWidth: 0 }}>
      <h2 id="seller-ipswitch-heading" style={{ fontSize: 16, margin: '0 0 8px' }}>{t('title')}</h2>
      <p style={{ fontSize: 13, margin: 0, overflowWrap: 'anywhere' }}><code>{row.address}</code> · {t(row.status, { ip: row.address })}</p>
      {row.error && <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '6px 0 0', overflowWrap: 'anywhere' }}>{t('errorLabel')}: {row.error}</p>}
      {row.status === 'ERROR' && <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} disabled={busy} onClick={retry}>{t(busy ? 'retrying' : 'retry')}</button>}
    </section>
  );
}
