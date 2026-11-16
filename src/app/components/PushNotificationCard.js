'use client';

/**
 * PushNotificationCard — the UI users see to enable / disable browser push.
 *
 * Embedded in NotificationsPage's preferences panel. Shows:
 *   - Current state (supported / unsupported / blocked / enabled)
 *   - Big enable / disable button (must be a real user click — push
 *     permission can only be requested in response to a user gesture)
 *   - List of devices currently subscribed (so users can revoke specific
 *     ones, e.g. an old laptop they no longer use)
 *   - Test push button to verify the pipeline works end to end
 */

import { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff, Send, Trash2, AlertCircle, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import {
  isPushSupported, getSubscriptionStatus, subscribe, unsubscribe, sendTest,
} from '../lib/webpush';
import { useTranslations } from 'next-intl';

export default function PushNotificationCard() {
  const t = useTranslations('pushCard');
  const [status, setStatus] = useState({ supported: false, permission: 'default', subscribed: false });
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [devices, setDevices] = useState([]);

  const refresh = useCallback(async () => {
    const newStatus = await getSubscriptionStatus();
    setStatus(newStatus);
    try {
      const r = await api.get('/api/notifications/push/subscriptions');
      setDevices(r.subscriptions || []);
      // Self-heal: browser says we ARE subscribed (granted + non-null sub) but
      // the server has zero devices for us. Typical cause: an earlier subscribe
      // succeeded browser-side but the POST to /push/subscribe failed (e.g.
      // backend error before the fix). Re-run subscribe() — it'll POST the
      // existing browser sub object up to the server, no permission popup.
      if (newStatus.subscribed && (r.subscriptions || []).length === 0) {
        try {
          await subscribe();
          const r2 = await api.get('/api/notifications/push/subscriptions');
          setDevices(r2.subscriptions || []);
        } catch (e) { console.warn('[push] self-heal failed:', e.message); }
      }
    } catch { /* not fatal — page still works without device list */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function handleEnable() {
    setBusy('enable'); setError(''); setInfo('');
    try {
      await subscribe();
      setInfo(t('enabledInfo'));
      await refresh();
    } catch (e) {
      setError(e.message || t('enableFailed'));
    } finally { setBusy(null); }
  }

  async function handleDisable() {
    if (!confirm(t('disableConfirm'))) return;
    setBusy('disable'); setError(''); setInfo('');
    try {
      await unsubscribe();
      setInfo(t('disabledInfo'));
      await refresh();
    } catch (e) {
      setError(e.message || t('disableFailed'));
    } finally { setBusy(null); }
  }

  async function handleTest() {
    setBusy('test'); setError(''); setInfo('');
    try {
      const r = await sendTest();
      setInfo(r.sent > 0 ? t('testSent', { count: r.sent }) : t('testNone'));
    } catch (e) {
      setError(e.message || t('testFailed'));
    } finally { setBusy(null); }
  }

  async function revokeDevice(id) {
    if (!confirm(t('revokeConfirm'))) return;
    setBusy(id); setError('');
    try {
      await api.delete(`/api/notifications/push/subscriptions/${id}`);
      await refresh();
    } catch (e) {
      setError(e.message || t('revokeFailed'));
    } finally { setBusy(null); }
  }

  // ---------- Render branches ----------

  if (!isPushSupported()) {
    return (
      <Card>
        <Header subscribed={false} />
        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {t('unsupported')}
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <Header subscribed={status.subscribed} />

      {status.permission === 'denied' && (
        <div style={notice('warn')}>
          <AlertCircle size={14} />
          <div>
            {t('blocked')}
          </div>
        </div>
      )}

      {error && <div style={notice('error')}><AlertCircle size={14} /><div>{error}</div></div>}
      {info  && <div style={notice('info')}><Bell size={14} /><div>{info}</div></div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        {!status.subscribed ? (
          <button
            className="btn btn-primary btn-sm"
            onClick={handleEnable}
            disabled={busy === 'enable' || status.permission === 'denied'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Bell size={14} /> {busy === 'enable' ? t('processing') : t('enable')}
          </button>
        ) : (
          <>
            <button className="btn btn-sm" onClick={handleDisable} disabled={busy === 'disable'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <BellOff size={14} /> {busy === 'disable' ? t('processing') : t('disable')}
            </button>
            <button className="btn btn-sm" onClick={handleTest} disabled={busy === 'test'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Send size={14} /> {busy === 'test' ? t('sending') : t('sendTest')}
            </button>
          </>
        )}
      </div>

      {devices.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
            {t('activeDevices', { count: devices.length })}
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            {devices.map((d) => (
              <div key={d.id} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 10px', background: 'var(--bg-primary)', borderRadius: 8,
                border: '1px solid var(--border-color)',
              }}>
                <Smartphone size={14} color="#0d9488" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{d.provider}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {d.userAgent || t('unknownUa')}
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>
                    {t('registered', { date: new Date(d.createdAt).toLocaleDateString('id-ID') })}
                    {d.lastUsedAt && t('lastUsed', { date: new Date(d.lastUsedAt).toLocaleDateString('id-ID') })}
                  </div>
                </div>
                <button className="btn btn-sm" onClick={() => revokeDevice(d.id)} disabled={busy === d.id}
                  style={{ color: 'var(--tw-red-600)' }} title={t('revokeTitle')}>
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function Card({ children }) {
  return (
    <div style={{
      border: '1px solid var(--border-color)', borderRadius: 10, padding: 14, marginBottom: 14,
      background: 'var(--bg-card)',
    }}>
      {children}
    </div>
  );
}

function Header({ subscribed }) {
  const t = useTranslations('pushCard');
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <Bell size={18} color={subscribed ? '#0d9488' : '#64748b'} />
      <h3 style={{ margin: 0, fontSize: 15 }}>{t('title')}</h3>
      {subscribed && (
        <span style={{ background: 'var(--tw-green-100)', color: 'var(--tw-green-800)', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>
          {t('active')}
        </span>
      )}
    </div>
  );
}

function notice(kind) {
  const map = {
    warn:  { bg: 'var(--tw-amber-100)', fg: 'var(--tw-amber-800)', bd: 'var(--tw-amber-200)' },
    error: { bg: 'var(--tw-red-100)', fg: 'var(--tw-red-800)', bd: 'var(--tw-red-200)' },
    info:  { bg: 'var(--tw-green-100)', fg: 'var(--tw-green-800)', bd: 'var(--tw-green-200)' },
  }[kind];
  return {
    display: 'flex', alignItems: 'flex-start', gap: 8,
    padding: '8px 10px', marginTop: 8,
    background: map.bg, color: map.fg, border: `1px solid ${map.bd}`,
    borderRadius: 7, fontSize: 12,
  };
}
