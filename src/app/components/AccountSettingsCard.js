'use client';

/**
 * AccountSettingsCard — WHMCS-style 5x2 address form + a compact security
 * row underneath.
 *
 * Layout (all fields are equal-width columns):
 *
 *   ┌ Informasi Akun ─────────────────────────────────────┐
 *   │ First Name             | Address 1                  │
 *   │ Last Name              | Address 2                  │
 *   │ Email (read+Ubah)      | City                       │
 *   │ Country                | State / Region             │
 *   │ Phone Number           | Zip Code                   │
 *   │ [Save Changes]                                      │
 *   ├ Keamanan ───────────────────────────────────────────┤
 *   │ Password   ••••••••                       [Ubah]    │
 *   └─────────────────────────────────────────────────────┘
 *
 * Email is read-only inside the grid — changing it requires the current
 * password, so an inline Ubah button opens a small editor below the form.
 * Password change has its own row in the Keamanan section.
 */

import { useEffect, useState } from 'react';
import {
  User, Mail, KeyRound, Phone, Globe, Map, Building2, Hash, Home, Save, AlertCircle, ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from './AuthProvider';
import { useToast } from './Toast';
import { COUNTRIES, ID_PROVINCES } from '../lib/geo';
import Combobox from './Combobox';
import styles from './dashboard.module.css';
import { useTranslations } from 'next-intl';

// Pre-mapped option lists for the searchable comboboxes. Memoised at module
// scope so the React tree doesn't rebuild them on every render.
const COUNTRY_OPTIONS  = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));
const PROVINCE_OPTIONS = ID_PROVINCES.map((p) => ({ value: p, label: p }));

/**
 * Split a legacy `name` field into firstName + lastName by the first space.
 * Mononyms become firstName only. Used when /me returns the legacy combined
 * form (firstName === null) so the user doesn't see empty inputs.
 */
function splitName(name) {
  if (!name) return { firstName: '', lastName: '' };
  const trimmed = name.trim();
  const space = trimmed.indexOf(' ');
  if (space === -1) return { firstName: trimmed, lastName: '' };
  return { firstName: trimmed.slice(0, space), lastName: trimmed.slice(space + 1).trim() };
}

export default function AccountSettingsCard() {
  const t = useTranslations('accountSettings');
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    firstName: '', lastName: '',
    phone: '', country: 'ID', province: '',
    city: '', zipCode: '', addressLine: '', addressLine2: '',
  });
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  // Seed from /me on mount + after each successful save (refreshUser()).
  useEffect(() => {
    if (!user) return;
    // Prefer split fields from the API; fall back to splitting legacy `name`.
    const fallback = splitName(user.name);
    setForm({
      firstName:    user.firstName    ?? fallback.firstName,
      lastName:     user.lastName     ?? fallback.lastName,
      phone:        user.phone        || '',
      country:      user.country      || 'ID',
      province:     user.province     || '',
      city:         user.city         || '',
      zipCode:      user.zipCode      || '',
      addressLine:  user.addressLine  || '',
      addressLine2: user.addressLine2 || '',
    });
    setTouched(false);
  }, [user]);

  const phoneMissing = !form.phone || form.phone.trim().length < 8;
  const firstNameMissing = !form.firstName || form.firstName.trim().length < 1;
  const isIndonesia = form.country === 'ID';

  function set(k, v) {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === 'country') next.province = '';
      return next;
    });
    setTouched(true);
  }

  async function submit(e) {
    e.preventDefault();
    if (firstNameMissing) return addToast(t('firstNameRequired'), 'error');
    if (phoneMissing) return addToast(t('phoneRequired'), 'error');
    setSaving(true);
    try {
      await api.put('/api/auth/profile', {
        firstName:    form.firstName.trim(),
        lastName:     form.lastName.trim() || null,
        phone:        form.phone.trim(),
        country:      form.country || null,
        province:     form.province.trim() || null,
        city:         form.city.trim() || null,
        zipCode:      form.zipCode.trim() || null,
        addressLine:  form.addressLine.trim() || null,
        addressLine2: form.addressLine2.trim() || null,
      });
      addToast(t('saved'), 'success');
      await refreshUser();
      setTouched(false);
    } catch (err) {
      addToast(err.message || t('saveFailed'), 'error');
    } finally { setSaving(false); }
  }

  return (
    <div className={styles.card} style={{ marginBottom: '1.5rem' }}>
      <h3 className={styles.cardTitle} style={{ marginBottom: '0.35rem' }}>{t('title')}</h3>
      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 18 }}>
        {t('intro')}
      </p>

      <style>{`
        .acGrid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          column-gap: 24px;
          row-gap: 14px;
        }
        @media (max-width: 700px) {
          .acGrid { grid-template-columns: minmax(0, 1fr); column-gap: 0; }
        }
        .acGrid .form-input { width: 100%; box-sizing: border-box; }
        .acEmailRow { display: flex; gap: 6px; align-items: stretch; }
        .acEmailRow .form-input { flex: 1; min-width: 0; background: var(--bg-primary); color: var(--text-secondary); }
      `}</style>

      <form onSubmit={submit}>
        <div className="acGrid">
          {/* ─ Row 1 ─ */}
          <Field icon={User} label={t('firstName')} required>
            <input className="form-input" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} maxLength={100} required />
          </Field>
          <Field icon={Home} label={t('address1')}>
            <input className="form-input" value={form.addressLine} onChange={(e) => set('addressLine', e.target.value)} maxLength={300} />
          </Field>

          {/* ─ Row 2 ─ */}
          <Field icon={User} label={t('lastName')}>
            <input className="form-input" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} maxLength={100} />
          </Field>
          <Field icon={Home} label={t('address2')}>
            <input className="form-input" value={form.addressLine2} onChange={(e) => set('addressLine2', e.target.value)} maxLength={300} />
          </Field>

          {/* ─ Row 3 ─ */}
          <Field icon={Mail} label={t('email')}>
            <div className="acEmailRow">
              <input className="form-input" value={user?.email || ''} disabled />
              <EmailEditTrigger />
            </div>
          </Field>
          <Field icon={Building2} label={t('city')}>
            <input className="form-input" value={form.city} onChange={(e) => set('city', e.target.value)} maxLength={100} />
          </Field>

          {/* ─ Row 4 ─ */}
          <Field icon={Globe} label={t('country')}>
            <Combobox
              value={form.country}
              onChange={(v) => set('country', v)}
              options={COUNTRY_OPTIONS}
              placeholder={t('pickCountry')}
              allowEmpty
              emptyLabel={t('otherCountry')}
              ariaLabel={t('country')}
            />
          </Field>
          <Field icon={Map} label={t('state')}>
            {isIndonesia ? (
              <Combobox
                value={form.province}
                onChange={(v) => set('province', v)}
                options={PROVINCE_OPTIONS}
                placeholder={t('pickProvince')}
                ariaLabel={t('state')}
              />
            ) : (
              <input className="form-input" value={form.province} onChange={(e) => set('province', e.target.value)} maxLength={100} />
            )}
          </Field>

          {/* ─ Row 5 ─ */}
          <Field icon={Phone} label={t('phone')} required>
            <input
              type="tel" className="form-input" value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder={t('phonePh')} maxLength={25} required
            />
            {phoneMissing && touched
              ? <Hint kind="warn">{t('phoneWarn')}</Hint>
              : <Hint>{t('phoneHint')}</Hint>}
          </Field>
          <Field icon={Hash} label={t('zip')}>
            <input className="form-input" value={form.zipCode} onChange={(e) => set('zipCode', e.target.value)} maxLength={20} />
          </Field>
        </div>

        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={saving || !touched}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 18 }}
        >
          <Save size={13} /> {saving ? t('saving') : t('saveChanges')}
        </button>
      </form>

      {/* Email change inline form — toggled by EmailEditTrigger via state. */}
      <EmailChangeSection user={user} onSaved={refreshUser} addToast={addToast} />

      {/* ── Security: password only (email handled in grid) ─────────────── */}
      <div style={{ borderTop: '1px solid var(--border-color, #e2e8f0)', marginTop: 20, paddingTop: 16 }}>
        <h4 style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 12px' }}>
          <ShieldCheck size={15} /> {t('security')}
        </h4>
        <PasswordRow addToast={addToast} />
      </div>
    </div>
  );
}

// ── Email change — module-level shared state via window event ──────────────
// Keeps the EmailEditTrigger button inside the grid simple while the editor
// panel lives outside the form (avoids nested forms / state lifting noise).

const EMAIL_EDIT_EVENT = 'nodekpt:emailEditToggle';

function EmailEditTrigger() {
  const t = useTranslations('accountSettings');
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={() => window.dispatchEvent(new Event(EMAIL_EDIT_EVENT))}
      style={{ whiteSpace: 'nowrap' }}
    >
      {t('change')}
    </button>
  );
}

function EmailChangeSection({ user, onSaved, addToast }) {
  const t = useTranslations('accountSettings');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = () => setOpen((v) => !v);
    window.addEventListener(EMAIL_EDIT_EVENT, handler);
    return () => window.removeEventListener(EMAIL_EDIT_EVENT, handler);
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (!newEmail.trim() || !currentPassword) return addToast(t('emailFillBoth'), 'error');
    setSaving(true);
    try {
      const r = await api.put('/api/auth/email', { newEmail: newEmail.trim(), currentPassword });
      addToast(r.message || t('emailChanged'), 'success');
      setNewEmail(''); setCurrentPassword(''); setOpen(false);
      onSaved?.();
    } catch (err) {
      addToast(err.message || t('emailChangeFailed'), 'error');
    } finally { setSaving(false); }
  }

  if (!open) return null;

  return (
    <form onSubmit={submit} style={warnPanel}>
      <WarnNote>
        {t('emailWarn')}
      </WarnNote>
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <input type="email" className="form-input" placeholder={t('newEmailPh')} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required maxLength={255} />
        <input type="password" className="form-input" placeholder={t('currentPwPh')} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
          <Save size={12} /> {saving ? t('processing') : t('saveNewEmail')}
        </button>
        <button type="button" className="btn btn-sm" onClick={() => setOpen(false)} disabled={saving}>{tc('cancel')}</button>
      </div>
    </form>
  );
}

// ── Password row + expandable form ─────────────────────────────────────────

function PasswordRow({ addToast }) {
  const t = useTranslations('accountSettings');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!current || !next) return addToast(t('pwFillAll'), 'error');
    if (next.length < 8) return addToast(t('pwMin'), 'error');
    if (next !== confirm) return addToast(t('pwMismatch'), 'error');
    if (next === current) return addToast(t('pwSame'), 'error');
    setSaving(true);
    try {
      const r = await api.put('/api/auth/password', { currentPassword: current, newPassword: next });
      addToast(r.message || t('pwChanged'), 'success');
      setCurrent(''); setNext(''); setConfirm(''); setOpen(false);
    } catch (err) {
      addToast(err.message || t('pwFailed'), 'error');
    } finally { setSaving(false); }
  }

  return (
    <div>
      <Label icon={KeyRound}>{t('password')}</Label>
      <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
        <div style={readonlyBox}>••••••••</div>
        <button type="button" className="btn btn-sm" onClick={() => setOpen(!open)}>
          {open ? tc('cancel') : t('change')}
        </button>
      </div>

      {open && (
        <form onSubmit={submit} style={warnPanel}>
          <WarnNote>{t('pwWarn')}</WarnNote>
          <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            <input type="password" className="form-input" placeholder={t('currentPwPh')} value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
            <input type="password" className="form-input" placeholder={t('newPwPh')} value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" />
            <input type="password" className="form-input" placeholder={t('confirmPwPh')} value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving} style={{ marginTop: 10 }}>
            <Save size={12} /> {saving ? t('processing') : t('saveNewPw')}
          </button>
        </form>
      )}
    </div>
  );
}

// ── Shared bits ─────────────────────────────────────────────────────────────

function Field({ icon: Icon, label, required, children }) {
  return (
    <div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
        {Icon ? <Icon size={13} /> : null}
        {label}
        {required ? <span style={{ color: 'var(--tw-red-600)', fontWeight: 700 }}>*</span> : null}
      </label>
      {children}
    </div>
  );
}

function Label({ icon: Icon, children }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
      <Icon size={13} /> {children}
    </label>
  );
}

function Hint({ kind, children }) {
  const c = kind === 'warn' ? 'var(--tw-red-700)' : 'var(--text-muted)';
  return <div style={{ fontSize: 11, color: c, marginTop: 4 }}>{children}</div>;
}

function WarnNote({ children }) {
  return (
    <div style={{ display: 'flex', gap: 6, fontSize: 11, color: 'var(--tw-amber-800)', marginBottom: 10 }}>
      <AlertCircle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{children}</span>
    </div>
  );
}

const readonlyBox = {
  flex: 1, padding: '8px 12px', background: 'var(--bg-primary)', borderRadius: 7,
  border: '1px solid var(--border-color)', fontSize: 13, color: 'var(--text-muted)',
};

const warnPanel = {
  marginTop: 14, padding: 12, background: 'var(--tw-amber-50)',
  border: '1px solid var(--tw-amber-200)', borderRadius: 7,
};
