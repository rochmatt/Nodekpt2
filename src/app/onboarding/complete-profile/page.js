'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ShieldCheck, LogOut, Loader2 } from 'lucide-react';
import { useAuth } from '../../components/AuthProvider';
import { api } from '../../lib/api';
import { clearPerUserClientState } from '../../lib/rememberedEmail';
import Combobox from '../../components/Combobox';
import { COUNTRIES, ID_PROVINCES } from '../../lib/geo';
import { citiesForProvince } from '../../lib/idRegions';

const REQUIRED = ['firstName', 'phone', 'country', 'province', 'city', 'zipCode', 'addressLine'];
const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));
const PROVINCE_OPTIONS = ID_PROVINCES.map((p) => ({ value: p, label: p }));

function Field({ label, required, children, hint }) {
  return (
    <label style={{ display: 'block' }}>
      <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
        {label} {required && <span style={{ color: 'var(--tw-red-600)' }}>*</span>}
      </span>
      {children}
      {hint && <span style={{ display: 'block', fontSize: 11.5, color: '#94a3b8', marginTop: 3 }}>{hint}</span>}
    </label>
  );
}

const inputStyle = {
  width: '100%', padding: '10px 12px', borderRadius: 7, border: '1px solid var(--border-color)',
  fontSize: 14, color: 'var(--text-primary)', background: 'var(--bg-card)', outline: 'none', boxSizing: 'border-box',
};

export default function CompleteProfilePage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg-secondary)' }}><Loader2 size={28} className="spin" color="#0d9488" /><style>{`@keyframes spin{to{transform:rotate(360deg)}}.spin{animation:spin 1s linear infinite}`}</style></div>}>
      <CompleteProfileInner />
    </Suspense>
  );
}

function CompleteProfileInner() {
  const t = useTranslations('onboarding');
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get('next') || '/buyer';

  const [form, setForm] = useState({
    firstName: '', lastName: '', phone: '',
    country: 'ID', province: '', city: '', zipCode: '', addressLine: '', addressLine2: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Redirect guards: not logged in → login; not verified → verify wall; already
  // complete → wherever they were headed.
  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace('/auth/login'); return; }
    if (!user.isVerified) { router.replace(`/onboarding/verify-email?next=${encodeURIComponent(next)}`); return; }
    if (user.profileCompletedAt) { router.replace(next); return; }
    // Prefill from whatever the account already has.
    setForm((f) => ({
      ...f,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || '',
      country: user.country || 'ID',
      province: user.province || '',
      city: user.city || '',
      zipCode: user.zipCode || '',
      addressLine: user.addressLine || '',
      addressLine2: user.addressLine2 || '',
    }));
  }, [user, loading, router, next]);

  const isIndonesia = form.country === 'ID';
  const cityOptions = useMemo(() => (isIndonesia ? citiesForProvince(form.province) : []), [isIndonesia, form.province]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const missing = REQUIRED.filter((k) => !String(form[k] || '').trim());
  const canSave = missing.length === 0 && !saving;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true); setError('');
    try {
      await api.put('/api/auth/profile', {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim() || null,
        phone: form.phone.trim(),
        country: form.country,
        province: form.province.trim(),
        city: form.city.trim(),
        zipCode: form.zipCode.trim(),
        addressLine: form.addressLine.trim(),
        addressLine2: form.addressLine2.trim() || null,
      });
      // Full navigation so AuthProvider refetches /me (now profileCompletedAt-stamped)
      // and the AuthGuard lets them through.
      await refreshUser().catch(() => {});
      window.location.href = next;
    } catch (err) {
      setError(err?.message || t('saveError'));
      setSaving(false);
    }
  }

  // Routed through the shared helper: these pages used to clear nothing client-side, so a user who
  // bailed out of onboarding left their CSRF token and dismissal flags behind for the next person.
  async function logout() {
    try { await api.post('/api/auth/logout', {}); } catch { /* ignore */ }
    clearPerUserClientState();
    window.location.href = '/auth/login';
  }

  if (loading || !user || !user.isVerified || user.profileCompletedAt) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg-secondary)' }}>
        <Loader2 size={28} className="spin" color="#0d9488" />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}.spin{animation:spin 1s linear infinite}`}</style>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-secondary)', padding: '32px 16px', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
      <div style={{ width: '100%', maxWidth: 620 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: '#0d948815', display: 'grid', placeItems: 'center' }}>
            <ShieldCheck size={22} color="#0d9488" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>{t('cpTitle')}</h1>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-tertiary)' }}>{t('cpSubtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="ob-form" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 22, marginTop: 16, display: 'grid', gap: 14 }}>
          <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Field label={t('firstName')} required>
              <input style={inputStyle} value={form.firstName} onChange={(e) => set('firstName', e.target.value)} placeholder="Budi" autoFocus />
            </Field>
            <Field label={t('lastName')}>
              <input style={inputStyle} value={form.lastName} onChange={(e) => set('lastName', e.target.value)} placeholder="Santoso" />
            </Field>
          </div>

          <Field label={t('phone')} required hint={t('phoneHint')}>
            <input style={inputStyle} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0812xxxxxxxx" inputMode="tel" />
          </Field>

          <Field label={t('addr1')} required>
            <input style={inputStyle} value={form.addressLine} onChange={(e) => set('addressLine', e.target.value)} placeholder={t('addr1Ph')} />
          </Field>
          <Field label={t('addr2')}>
            <input style={inputStyle} value={form.addressLine2} onChange={(e) => set('addressLine2', e.target.value)} placeholder={t('addr2Ph')} />
          </Field>

          <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Field label={t('country')} required>
              <Combobox value={form.country} onChange={(v) => { set('country', v); set('province', ''); set('city', ''); }} options={COUNTRY_OPTIONS} placeholder={t('countryPh')} />
            </Field>
            <Field label={t('province')} required>
              {isIndonesia ? (
                <Combobox value={form.province} onChange={(v) => { set('province', v); set('city', ''); }} options={PROVINCE_OPTIONS} placeholder={t('provincePh')} />
              ) : (
                <input style={inputStyle} value={form.province} onChange={(e) => set('province', e.target.value)} placeholder={t('provinceInputPh')} />
              )}
            </Field>
          </div>

          <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Field label={t('city')} required hint={isIndonesia && cityOptions.length ? t('cityHint') : undefined}>
              <input style={inputStyle} value={form.city} onChange={(e) => set('city', e.target.value)} placeholder={t('cityPh')} list="onboarding-city-list" />
              <datalist id="onboarding-city-list">
                {cityOptions.map((c) => <option key={c} value={c} />)}
              </datalist>
            </Field>
            <Field label={t('postal')} required>
              <input style={inputStyle} value={form.zipCode} onChange={(e) => set('zipCode', e.target.value)} placeholder={t('postalPh')} inputMode="numeric" />
            </Field>
          </div>

          {error && <div style={{ background: 'var(--tw-red-50)', color: 'var(--tw-red-800)', padding: '9px 12px', borderRadius: 7, fontSize: 13 }}>{error}</div>}

          <button type="submit" className="ob-btn ob-btn-primary" style={{ marginTop: 4 }} disabled={!canSave}>
            {saving ? <Loader2 size={16} className="spin" /> : <ShieldCheck size={16} strokeWidth={2.2} />} {saving ? t('saving') : t('save')}
          </button>
        </form>

        <button type="button" className="ob-btn-ghost" onClick={logout} style={{ marginTop: 14 }}>
          <LogOut size={13} /> {t('logout')}
        </button>
        <style>{`
          @keyframes spin{to{transform:rotate(360deg)}}
          .spin{animation:spin 1s linear infinite}
          .ob-form input:focus{ border-color:var(--accent-primary) !important; box-shadow:0 0 0 4px rgba(13,148,136,.12) }
          .ob-btn{
            width:100%; padding:12px 16px; border-radius:10px;
            font-size:14px; font-weight:600; cursor:pointer;
            display:inline-flex; align-items:center; justify-content:center; gap:8px;
            transition:transform .16s ease, box-shadow .16s ease, background .16s ease, filter .16s ease;
            -webkit-tap-highlight-color:transparent;
          }
          .ob-btn:active:not(:disabled){ transform:translateY(1px) }
          .ob-btn-primary{
            color:var(--text-inverse); border:none; font-weight:700;
            background:linear-gradient(180deg,#14b8a6 0%,#0d9488 100%);
            box-shadow:0 1px 2px rgba(13,148,136,.28), 0 6px 16px rgba(13,148,136,.22);
          }
          .ob-btn-primary:hover:not(:disabled){
            transform:translateY(-1px);
            box-shadow:0 2px 4px rgba(13,148,136,.32), 0 10px 24px rgba(13,148,136,.30);
            filter:brightness(1.04);
          }
          .ob-btn-primary:disabled{ background:#e5eaf0; color:#9aa7b8; box-shadow:none; cursor:not-allowed }
          .ob-btn-ghost{
            background:none; border:none; color:var(--text-tertiary); font-size:12.5px; font-weight:600;
            cursor:pointer; display:inline-flex; align-items:center; gap:6px;
            padding:7px 12px; border-radius:8px; transition:color .15s, background .15s;
          }
          .ob-btn-ghost:hover{ color:var(--text-secondary); background:var(--bg-secondary) }
        `}</style>
      </div>
    </div>
  );
}
