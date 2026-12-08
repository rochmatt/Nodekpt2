'use client';

/**
 * Soft nudge banner shown at the top of dashboards when the user could enable
 * browser push notifications but hasn't yet.
 *
 * Hidden when:
 *   - user is logged out
 *   - browser doesn't support push (Safari < 16, in-app webviews, etc.)
 *   - already subscribed on this device
 *   - permission previously denied (re-asking won't pop the dialog anyway)
 *   - closed on this device in the last 30 days (localStorage timestamp, owner 2026-12-03)
 *
 * Clicking Enable runs the regular subscribe flow from lib/webpush. The Web
 * Push spec requires the permission prompt be in response to a real user
 * gesture, which a button click satisfies.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAuth } from './AuthProvider';
import { useBannerTurn } from './BannerQueue';
import { isSnoozed } from '../lib/bannerQueue.mjs';
import { isPushSupported, getSubscriptionStatus, subscribe } from '../lib/webpush';

const DISMISS_KEY = 'nodekpt:pushPromptDismissedAt';

export default function PushNotificationBanner() {
  const { user } = useAuth();
  const t = useTranslations('shellBanners');
  const tc = useTranslations('common');
  const [status, setStatus] = useState(null); // { supported, permission, subscribed } | null
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try { setDismissed(isSnoozed(localStorage.getItem(DISMISS_KEY))); } catch { /* storage disabled */ }
  }, []);

  // Resolve push state once we have a user. matchMedia / navigator APIs are
  // browser-only, so guard against SSR by deferring to useEffect.
  useEffect(() => {
    if (!user) return;
    if (!isPushSupported()) { setStatus({ supported: false }); return; }
    getSubscriptionStatus().then(setStatus).catch(() => setStatus(null));
  }, [user]);

  // 'denied' = user blocked previously; the prompt is permanently silenced for
  // this origin, so showing a banner that does nothing on click is just noise.
  const myTurn = useBannerTurn('push', !!user && !dismissed && !!status && !!status.supported && status.permission !== 'denied' && !status.subscribed);
  if (!myTurn) return null;

  function close() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* storage disabled */ }
    setDismissed(true);
  }

  async function enable() {
    setBusy(true); setError('');
    try {
      await subscribe();
      // Subscribe flips status.subscribed; refresh so the banner self-removes.
      setStatus(await getSubscriptionStatus());
    } catch (e) {
      setError(e?.message || t('pushFailed'));
    } finally { setBusy(false); }
  }

  const notifPath = user.role === 'ADMIN' ? '/admin/notifications'
    : user.role === 'SELLER' ? '/seller/notifications'
    : '/buyer/notifications';

  return (
    <div data-shell-banner="push" style={{
      background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)', borderRadius: 9,
      padding: '12px 16px', margin: '0 0 16px',
      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
    }}>
      <Bell size={18} color="#0d9488" style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--tint-accent-fg)' }}>
        <strong>{t('pushTitle')}</strong>{' '}
        {t('pushBody')}
        {error && <div style={{ color: 'var(--tw-red-700)', marginTop: 4, fontSize: 12 }}>{error}</div>}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
        <button
          type="button"
          onClick={enable}
          disabled={busy}
          style={{
            background: '#0d9488', color: '#fff', border: 'none', borderRadius: 7,
            padding: '6px 14px', fontSize: 13, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer',
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy ? t('pushBusy') : t('pushEnable')}
        </button>
        <Link
          href={notifPath}
          style={{
            color: 'var(--tint-accent-fg)', textDecoration: 'none', fontSize: 12, fontWeight: 600,
            padding: '6px 10px',
          }}
        >
          {t('pushSettings')}
        </Link>
        <button
          type="button"
          onClick={close}
          data-banner-close
          aria-label={tc('close')}
          style={{ border: 'none', background: 'transparent', color: 'var(--tint-accent-fg)', cursor: 'pointer', display: 'inline-flex', padding: 4 }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
