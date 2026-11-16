'use client';

/**
 * ActivityPanel — the account's recent activity history.
 *
 * Complements SessionsPanel: that lists the currently ACTIVE devices, this shows
 * the historical LOG — sign-ins (including FAILED attempts), sign-outs, and
 * password / 2FA / security events — with the device and IP of each. Read-only.
 * Data from GET /api/auth/activity (own-user scoped, last 50).
 */
import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import {
  LogIn, LogOut, ShieldAlert, UserPlus, Store, KeyRound, Lock, Unlock, UserCog,
  Monitor, Smartphone, Loader2, ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import styles from './dashboard.module.css';

const fmtDate = (d) => (d ? new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

/** Friendly "Chrome · Windows" from a User-Agent (mirrors SessionsPanel). */
function parseUA(ua) {
  if (!ua) return { label: '', mobile: false };
  const br = /Edg/i.test(ua) ? 'Edge' : /OPR|Opera/i.test(ua) ? 'Opera' : /Chrome/i.test(ua) ? 'Chrome' : /Firefox/i.test(ua) ? 'Firefox' : /Safari/i.test(ua) ? 'Safari' : '';
  const os = /Windows/i.test(ua) ? 'Windows' : /Mac OS X|Macintosh/i.test(ua) ? 'macOS' : /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iOS/i.test(ua) ? 'iOS' : /Linux/i.test(ua) ? 'Linux' : '';
  const mobile = /Android|iPhone|iPad|Mobile/i.test(ua);
  const label = [br, os].filter(Boolean).join(' · ') || ua.slice(0, 40);
  return { label, mobile };
}

const TONES = {
  ok: { bg: 'var(--tw-emerald-50)', fg: '#059669' },
  danger: { bg: 'var(--tw-red-50)', fg: 'var(--tw-red-600)' },
  warn: { bg: 'var(--tw-amber-50)', fg: 'var(--tw-amber-700)' },
  muted: { bg: 'var(--tw-slate-100)', fg: '#64748b' },
};

// action -> { Icon, tone }. Also the set of "known" actions we have i18n labels
// for; anything else falls back to a generic label (never a hardcoded string).
const META = {
  'auth.login': { Icon: LogIn, tone: 'ok' },
  'auth.login_failed': { Icon: ShieldAlert, tone: 'danger' },
  'auth.logout': { Icon: LogOut, tone: 'muted' },
  'auth.logout_all': { Icon: LogOut, tone: 'muted' },
  'auth.register': { Icon: UserPlus, tone: 'ok' },
  'auth.became_seller': { Icon: Store, tone: 'ok' },
  'auth.password_reset_requested': { Icon: KeyRound, tone: 'warn' },
  'auth.password_reset_completed': { Icon: KeyRound, tone: 'ok' },
  'security.password_changed': { Icon: KeyRound, tone: 'ok' },
  'security.2fa_enabled': { Icon: Lock, tone: 'ok' },
  'security.2fa_disabled': { Icon: Unlock, tone: 'warn' },
  'security.profile_updated': { Icon: UserCog, tone: 'muted' },
  'security.vps_password_reset': { Icon: KeyRound, tone: 'ok' },
  'security.vps_account_unlock': { Icon: Unlock, tone: 'ok' },
};

export default function ActivityPanel() {
  const t = useTranslations('activityLog');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api.get('/api/auth/activity')
      .then((d) => { if (alive) setRows(Array.isArray(d.activity) ? d.activity : []); })
      .catch(() => { if (alive) setError(t('loadError')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [t]);

  return (
    <div className={styles.card}>
      <div style={{ marginBottom: 14 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 2 }}>{t('title')}</h3>
        <p style={{ fontSize: 12.5, color: '#64748b', margin: 0 }}>{t('subtitle')}</p>
      </div>

      {loading ? (
        <p style={{ color: '#94a3b8', margin: 0 }}><Loader2 size={14} style={{ animation: 'spin 0.8s linear infinite', verticalAlign: 'middle' }} /></p>
      ) : error ? (
        <p style={{ color: 'var(--tw-red-600)', margin: 0, fontSize: 13 }}>{error}</p>
      ) : rows.length === 0 ? (
        <p style={{ color: '#94a3b8', margin: 0 }}>{t('empty')}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map((a) => {
            const meta = META[a.action] || { Icon: ShieldCheck, tone: 'muted' };
            const tone = TONES[meta.tone] || TONES.muted;
            const { label: device, mobile } = parseUA(a.userAgent);
            const DeviceIcon = mobile ? Smartphone : Monitor;
            const actionLabel = META[a.action] ? t(`actions.${a.action.replace(/\./g, '_')}`) : t('actionGeneric');
            return (
              <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '11px 13px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}>
                <span style={{ width: 36, height: 36, borderRadius: 9, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: tone.bg, color: tone.fg }}>
                  <meta.Icon size={17} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--tw-slate-900)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {actionLabel}
                    {a.byStaff && (
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: 'var(--tw-indigo-50)', color: 'var(--tw-indigo-700)' }}>{t('byStaff')}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2, display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <DeviceIcon size={12} /> {device || t('unknownDevice')}
                    {a.ipAddress ? ` · ${t('ipLabel')} ${a.ipAddress}` : ''}
                  </div>
                </div>
                <div style={{ fontSize: 11.5, color: '#94a3b8', flexShrink: 0, textAlign: 'right' }}>{fmtDate(a.createdAt)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
