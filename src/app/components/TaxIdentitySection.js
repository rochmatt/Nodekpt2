'use client';

/**
 * NPWP + tax identity form. Reusable for buyer (own profile) and seller
 * (their store profile). Posts to different endpoints per `kind`:
 *   buyer  → PUT /api/auth/profile
 *   seller → PUT /api/seller/profile
 *
 * Behavior:
 *   - Server stores NPWP encrypted; UI only knows boolean hasNpwp from
 *     /me or /seller/profile response. Empty input + saved = leave alone;
 *     to clear, user types "0" then we send empty string.
 *   - Format hint: 15 or 16 digit angka (NIK-based NPWP post-2025 = 16).
 *   - Seller variant adds an "isPkp" checkbox (Pengusaha Kena Pajak).
 *     If PKP, system will eventually issue Faktur Pajak (future iteration).
 */

import { useEffect, useState } from 'react';
import { FileText, Save, Building2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import { useTranslations } from 'next-intl';

export default function TaxIdentitySection({ kind = 'buyer' }) {
  const t = useTranslations('taxIdentity');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    npwp: '', npwpName: '', taxAddress: '', isPkp: false, pkpNumber: '',
  });
  const [serverState, setServerState] = useState({ hasNpwp: false });
  const { addToast } = useToast();

  useEffect(() => {
    (async () => {
      try {
        if (kind === 'buyer') {
          const d = await api.get('/api/auth/me');
          setServerState({ hasNpwp: Boolean(d.user?.hasNpwp) });
          setForm({
            npwp: '',
            npwpName: d.user?.npwpName || '',
            taxAddress: d.user?.taxAddress || '',
            isPkp: false,
          });
        } else {
          const d = await api.get('/api/seller/profile');
          setServerState({ hasNpwp: Boolean(d.profile?.hasNpwp) });
          setForm({
            npwp: '',
            npwpName: d.profile?.npwpName || '',
            taxAddress: '',
            isPkp: Boolean(d.profile?.isPkp),
            pkpNumber: d.profile?.pkpNumber || '',
          });
        }
      } finally { setLoading(false); }
    })();
  }, [kind]);

  /** True only when the input has exactly 15 or 16 digits. */
  function isNpwpValid(raw) {
    const d = (raw || '').replace(/\D/g, '');
    return d.length === 15 || d.length === 16;
  }

  function fmtNpwp(raw) {
    // Strip non-digits then format as XX.XXX.XXX.X-XXX.XXX (legacy 15-digit)
    // or as 16 grouped 4-4-4-4 for new NIK-based NPWP.
    const d = raw.replace(/\D/g, '');
    if (d.length <= 15) {
      return d.replace(/(\d{2})(\d{0,3})(\d{0,3})(\d{0,1})(\d{0,3})(\d{0,3})/,
        (_, a, b, c, d_, e, f) => [a, b && '.' + b, c && '.' + c, d_ && '.' + d_, e && '-' + e, f && '.' + f].filter(Boolean).join(''));
    }
    return d.slice(0, 16).match(/.{1,4}/g)?.join(' ') || d;
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {};
      if (form.npwp !== '') payload.npwp = form.npwp.replace(/\D/g, '');
      if (form.npwpName !== undefined) payload.npwpName = form.npwpName || null;
      if (kind === 'buyer') {
        payload.taxAddress = form.taxAddress || null;
        await api.put('/api/auth/profile', payload);
      } else {
        payload.isPkp = form.isPkp;
        payload.pkpNumber = form.isPkp ? (form.pkpNumber || null) : null;
        // Seller PUT requires storeName + description due to existing
        // validation schema; pull current values and pass through.
        const cur = await api.get('/api/seller/profile');
        payload.storeName = cur.profile?.storeName || '';
        payload.description = cur.profile?.description || '';
        await api.put('/api/seller/profile', payload);
      }
      addToast(t('saved'), 'success');
      setForm((f) => ({ ...f, npwp: '' }));
      setServerState({ hasNpwp: true });
    } catch (e) {
      addToast(e.message || t('saveFailed'), 'error');
    } finally { setBusy(false); }
  }

  async function clearNpwp() {
    if (!confirm(t('clearConfirm'))) return;
    setBusy(true);
    try {
      const payload = { npwp: '' };
      if (kind === 'buyer') {
        await api.put('/api/auth/profile', payload);
      } else {
        const cur = await api.get('/api/seller/profile');
        await api.put('/api/seller/profile', {
          ...payload,
          storeName: cur.profile?.storeName || '',
          description: cur.profile?.description || '',
        });
      }
      addToast(t('cleared'), 'success');
      setServerState({ hasNpwp: false });
    } catch (e) {
      addToast(e.message || t('failed'), 'error');
    } finally { setBusy(false); }
  }

  if (loading) return null;

  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12,
      padding: 18, marginBottom: 16,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <FileText size={20} color="#3b82f6" />
        <div>
          <h3 style={{ margin: 0, fontSize: 15 }}>
            {kind === 'buyer' ? t('titleBuyer') : t('titleSeller')}
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
            {kind === 'buyer' ? t('descBuyer') : t('descSeller')}
          </p>
        </div>
      </div>

      <form onSubmit={save}>
        <div className="form-group" style={{ marginBottom: 10 }}>
          <label className="form-label">
            {t('npwpLabel')} {serverState.hasNpwp && <span style={{ marginLeft: 6, fontSize: 11, padding: '1px 6px', background: 'var(--tw-green-100)', color: 'var(--tw-green-800)', borderRadius: 4, whiteSpace: 'nowrap' }}>{t('savedBadge')}</span>}
          </label>
          <input
            className="form-input"
            type="text"
            value={form.npwp}
            onChange={(e) => setForm({ ...form, npwp: e.target.value })}
            placeholder={serverState.hasNpwp ? t('npwpKeep') : t('npwpPh')}
            style={{
              fontFamily: 'var(--font-mono)',
              borderColor: form.npwp && !isNpwpValid(form.npwp) ? 'var(--tw-red-300)'
                : form.npwp && isNpwpValid(form.npwp) ? 'var(--tw-green-300)' : undefined,
            }}
            maxLength={25}
          />
          {form.npwp && (
            <p style={{
              fontSize: 11, marginTop: 4,
              color: isNpwpValid(form.npwp) ? 'var(--tw-green-700)' : 'var(--tw-red-700)',
              fontWeight: 500,
            }}>
              {isNpwpValid(form.npwp)
                ? t('npwpValid', { formatted: fmtNpwp(form.npwp), n: form.npwp.replace(/\D/g, '').length })
                : t('npwpInvalid', { n: form.npwp.replace(/\D/g, '').length })}
            </p>
          )}
        </div>

        <div className="form-group" style={{ marginBottom: 10 }}>
          <label className="form-label">{t('nameLabel')}</label>
          <input
            className="form-input"
            value={form.npwpName}
            onChange={(e) => setForm({ ...form, npwpName: e.target.value })}
            placeholder={kind === 'buyer' ? t('namePhBuyer') : t('namePhSeller')}
            maxLength={200}
          />
        </div>

        {kind === 'buyer' && (
          <div className="form-group" style={{ marginBottom: 10 }}>
            <label className="form-label">{t('addressLabel')}</label>
            <textarea
              className="form-input"
              value={form.taxAddress}
              onChange={(e) => setForm({ ...form, taxAddress: e.target.value })}
              rows={2}
              maxLength={500}
              placeholder="Jl. Sudirman No. 1, Jakarta Pusat 10110"
            />
          </div>
        )}

        {kind === 'seller' && (
          <>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 13, flexWrap: 'wrap' }}>
              <input type="checkbox" checked={form.isPkp}
                onChange={(e) => setForm({ ...form, isPkp: e.target.checked })} />
              <Building2 size={14} style={{ flexShrink: 0 }} />
              <span style={{ minWidth: 0 }}>{t.rich('pkpCheck', { b: (c) => <strong>{c}</strong> })}</span>
              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
                {t('pkpHint')}
              </span>
            </label>

            {form.isPkp && (
              <div className="form-group" style={{ marginBottom: 10 }}>
                <label className="form-label">
                  {t('pkpNumberLabel')}
                  <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--text-muted)' }}>{t('optional')}</span>
                </label>
                <input
                  className="form-input"
                  type="text"
                  value={form.pkpNumber}
                  onChange={(e) => setForm({ ...form, pkpNumber: e.target.value })}
                  placeholder={t('pkpNumberPh')}
                  maxLength={50}
                  style={{ fontFamily: 'var(--font-mono)' }}
                />
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {t('pkpNumberNote')}
                </p>
              </div>
            )}

            <div style={{
              padding: '10px 12px',
              background: form.isPkp ? 'var(--tw-green-50)' : 'var(--tw-yellow-100)',
              border: `1px solid ${form.isPkp ? 'var(--tw-green-300)' : 'var(--tw-yellow-300)'}`,
              borderRadius: 8, fontSize: 12,
              color: form.isPkp ? 'var(--tw-green-800)' : 'var(--tw-yellow-800)',
              marginBottom: 12, lineHeight: 1.5,
            }}>
              {form.isPkp ? t('pkpOn') : t('pkpOff')}
            </div>
          </>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {serverState.hasNpwp && (
            <button type="button" className="btn btn-sm" style={{ color: 'var(--tw-red-700)' }} onClick={clearNpwp} disabled={busy}>
              {t('clearButton')}
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            <Save size={13} /> {busy ? t('saving') : t('save')}
          </button>
        </div>
      </form>
    </div>
  );
}
