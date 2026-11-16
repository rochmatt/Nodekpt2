'use client';

import { useState, useRef } from 'react';
import { LogOut, Monitor, Mail, AlertTriangle } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { getRememberedEmail } from '../lib/rememberedEmail';
import { useMobileLayer } from '../lib/mobileLayers';
import { useTranslations } from 'next-intl';

/**
 * Logout confirmation with the two choices that actually matter on a shared computer.
 *
 * A bare logout button ends THIS browser's session and nothing else. That is the right default, but it
 * leaves two things a user on someone else's machine almost certainly wants and would otherwise have to
 * hunt for in Profile → Sessions:
 *   - end sessions on every other device
 *   - stop this browser remembering their email address
 *
 * The remembered-email row only appears when there IS one, so the dialog stays a single button for
 * everyone else. No backdrop dismissal — this is a form-like modal (project convention).
 */
export default function LogoutDialog({ open, onClose }) {
  const t = useTranslations('logoutDialog');
  const tc = useTranslations('common');
  const { logout } = useAuth();
  const [allDevices, setAllDevices] = useState(false);
  const [alsoForgetEmail, setAlsoForgetEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const remembered = open ? getRememberedEmail() : '';

  const panelRef = useRef(null);
  useMobileLayer({open, panelRef, onClose: () => !busy && onClose?.()});
  if (!open) return null;

  return (
    <div data-shell-overlay style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={t('title')} tabIndex={-1} style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 20, width: '100%', maxWidth: 400, boxShadow: '0 20px 50px rgba(15,23,42,.28)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
          <LogOut size={18} strokeWidth={1.9} color="#0f172a" />
          <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: 'var(--tw-slate-900)' }}>{t('title')}</h3>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: '#64748b', lineHeight: 1.55 }}>
          {t('desc')}
        </p>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, padding: '9px 0', fontSize: 13, color: 'var(--tw-slate-700)', cursor: 'pointer' }}>
          <input type="checkbox" checked={allDevices} onChange={(e) => setAllDevices(e.target.checked)} style={{ marginTop: 2 }} />
          <span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <Monitor size={14} strokeWidth={1.9} /> {t('allDevices')}
            </span>
            <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2, lineHeight: 1.45 }}>
              {t('allDevicesDesc')}
            </span>
          </span>
        </label>

        {remembered && (
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, padding: '9px 0', fontSize: 13, color: 'var(--tw-slate-700)', cursor: 'pointer', borderTop: '1px solid var(--tw-slate-100)' }}>
            <input type="checkbox" checked={alsoForgetEmail} onChange={(e) => setAlsoForgetEmail(e.target.checked)} style={{ marginTop: 2 }} />
            <span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <Mail size={14} strokeWidth={1.9} /> {t('forgetEmail')}
              </span>
              <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2, lineHeight: 1.45, wordBreak: 'break-all' }}>
                {t('remembered', { email: remembered })}
              </span>
            </span>
          </label>
        )}

        {allDevices && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8, padding: 10, fontSize: 12.5, color: 'var(--tw-amber-800)', marginTop: 6 }}>
            <AlertTriangle size={14} strokeWidth={1.9} style={{ flexShrink: 0, marginTop: 1 }} />
            {t('warnAll')}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onClose?.()}>
            {tc('cancel')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy}
            onClick={() => { setBusy(true); logout({ allDevices, alsoForgetEmail }); }}>
            {busy ? t('signingOut') : t('signOut')}
          </button>
        </div>
      </div>
    </div>
  );
}
