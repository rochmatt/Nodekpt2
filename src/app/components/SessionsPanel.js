'use client';

/**
 * Active login sessions for the current user — the profile "Devices & Sessions"
 * tab. Lists each session (parsed device + IP + login date), flags the current
 * one, and lets the user revoke any other device or all of them at once.
 */
import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Monitor, Smartphone, LogOut, ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import styles from './dashboard.module.css';

const fmtDate = (d) => (d ? new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

// Coarse device label from the UA string — enough for "do I recognise this?".
function parseUA(ua) {
  if (!ua) return { label: null, mobile: false };
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  let os = /Windows/i.test(ua) ? 'Windows' : /Mac OS X|Macintosh/i.test(ua) ? 'macOS' : /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iOS/i.test(ua) ? 'iOS' : /Linux/i.test(ua) ? 'Linux' : '';
  let br = /Edg\//i.test(ua) ? 'Edge' : /OPR\/|Opera/i.test(ua) ? 'Opera' : /Chrome\//i.test(ua) ? 'Chrome' : /Firefox\//i.test(ua) ? 'Firefox' : /Safari\//i.test(ua) ? 'Safari' : '';
  const label = [br, os].filter(Boolean).join(' · ') || ua.slice(0, 40);
  return { label, mobile };
}

export default function SessionsPanel() {
  const t = useTranslations('profileHero');
  const { addToast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const d = await api.get('/api/auth/sessions'); setRows(d.sessions || []); }
    catch (e) { addToast(e.message || 'Failed to load sessions', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function revoke(id) {
    setBusy(id);
    try { await api.delete(`/api/auth/sessions/${id}`); addToast(t('revoked'), 'success'); await load(); }
    catch (e) { addToast(e.message || 'Failed', 'error'); }
    finally { setBusy(null); }
  }
  async function revokeOthers() {
    setBusy('all');
    try { const r = await api.post('/api/auth/sessions/revoke-others', {}); addToast(`${t('revoked')} (${r.revoked})`, 'success'); await load(); }
    catch (e) { addToast(e.message || 'Failed', 'error'); }
    finally { setBusy(null); }
  }

  const others = rows.filter((s) => !s.current).length;

  return (
    <div className={styles.card}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <div>
          <h3 className={styles.cardTitle} style={{ marginBottom: 2 }}>{t('sessionsTitle')}</h3>
          <p style={{ fontSize: 12.5, color: '#64748b', margin: 0 }}>{t('sessionsDesc')}</p>
        </div>
        {others > 0 && (
          <button type="button" onClick={revokeOthers} disabled={busy === 'all'} className="btn btn-secondary btn-sm" style={{ gap: 6, color: 'var(--tw-red-700)' }}>
            {busy === 'all' ? <Loader2 size={13} style={{ animation: 'spin 0.8s linear infinite' }} /> : <LogOut size={13} />} {t('revokeOthers')}
          </button>
        )}
      </div>

      {loading ? (
        <p style={{ color: '#94a3b8', margin: 0 }}><Loader2 size={14} style={{ animation: 'spin 0.8s linear infinite', verticalAlign: 'middle' }} /></p>
      ) : rows.length === 0 ? (
        <p style={{ color: '#94a3b8', margin: 0 }}>{t('noSessions')}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((s) => {
            const { label, mobile } = parseUA(s.userAgent);
            const Icon = mobile ? Smartphone : Monitor;
            return (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 10, border: `1px solid ${s.current ? 'var(--tint-accent-line)' : 'var(--border-color)'}`, background: s.current ? 'var(--tint-accent-bg)' : 'var(--bg-card)' }}>
                <span style={{ width: 40, height: 40, borderRadius: 10, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: s.current ? '#0d9488' : 'var(--tw-slate-100)', color: s.current ? '#fff' : '#64748b' }}>
                  <Icon size={19} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--tw-slate-900)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    {label || t('unknownDevice')}
                    {s.current && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'var(--tw-emerald-50)', color: '#059669' }}><ShieldCheck size={11} /> {t('thisDevice')}</span>}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
                    {t('signedInAt')} {fmtDate(s.createdAt)}{s.ipAddress ? ` · ${t('ipLabel')} ${s.ipAddress}` : ''}
                  </div>
                </div>
                {!s.current && (
                  <button type="button" onClick={() => revoke(s.id)} disabled={busy === s.id} className="btn btn-secondary btn-sm" style={{ gap: 5, color: 'var(--tw-red-700)', flexShrink: 0 }}>
                    {busy === s.id ? <Loader2 size={13} style={{ animation: 'spin 0.8s linear infinite' }} /> : <LogOut size={13} />} {t('revoke')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
