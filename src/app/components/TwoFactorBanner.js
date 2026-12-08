'use client';

/**
 * Persistent banner urging admin/seller to enable 2FA. Mounted at the top of
 * every dashboard page via DashboardLayout.
 *
 * Behavior:
 *   - Hidden for buyers (lower-risk role; banner spam annoys them).
 *   - Hidden if user already has 2FA enabled (status from /api/auth/me).
 *   - Admin: RED tone, non-dismissable — admin keys to everything, can't
 *     hand-wave this away.
 *   - Seller: AMBER tone, dismissable for the session (localStorage).
 *     Re-shows next login or after midnight to prevent forever-dismissal.
 *
 * The hard-enforcement (toggle in admin settings) is independent — when ON,
 * the backend middleware returns 403 with code 2FA_REQUIRED and the api
 * wrapper redirects regardless. This banner is the SOFT enforcement layer
 * before that's switched on.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAuth } from './AuthProvider';
import { useBannerTurn } from './BannerQueue';

const DISMISS_KEY_PREFIX = 'nodekpt:2fa_banner_dismissed:';

function dismissKey(userId) {
  // Day-bucketed key — re-shows the next day even if dismissed.
  const day = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  return `${DISMISS_KEY_PREFIX}${userId}:${day}`;
}

export default function TwoFactorBanner() {
  const { user } = useAuth();
  const t = useTranslations('shellBanners');
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!user) return;
    try {
      setDismissed(localStorage.getItem(dismissKey(user.id)) === '1');
    } catch { /* SSR or storage disabled */ }
  }, [user]);

  const isAdmin = user?.role === 'ADMIN';
  // Hidden for buyers and when 2FA is on. Admins can't dismiss; sellers can, per-day.
  const myTurn = useBannerTurn('twofa', !!user && user.role !== 'BUYER' && !user.is2faEnabled && !(dismissed && !isAdmin));
  if (!myTurn) return null;

  const styles = isAdmin ? {
    bg: 'var(--tw-red-50)', border: 'var(--tw-red-200)', fg: 'var(--tw-red-800)', accent: 'var(--tw-red-600)',
  } : {
    bg: 'var(--tw-amber-100)', border: 'var(--tw-amber-200)', fg: 'var(--tw-amber-900)', accent: '#d97706',
  };

  const profileHref = `${isAdmin ? '/admin/profile' : '/seller/profile'}?tab=security#profile-settings`;

  function dismiss() {
    try { localStorage.setItem(dismissKey(user.id), '1'); } catch {}
    setDismissed(true);
  }

  return (
    // Wraps on phones: icon + text keep a readable width, the actions drop to
    // their own row instead of squeezing the text into a narrow column.
    <div data-shell-banner="twofa" style={{
      background: styles.bg, border: `1px solid ${styles.border}`,
      borderRadius: 10, padding: '12px 16px', marginBottom: 16,
      display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px 12px',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: '1 1 240px', minWidth: 0 }}>
        <ShieldAlert size={20} color={styles.accent} style={{ flexShrink: 0, marginTop: 1 }} />
        <div style={{ fontSize: 13, color: styles.fg, lineHeight: 1.5 }}>
          <strong>{t(isAdmin ? 'twoFaAdminTitle' : 'twoFaSellerTitle')}</strong>{' '}
          {t(isAdmin ? 'twoFaAdminBody' : 'twoFaSellerBody')}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
        <Link href={profileHref} style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          fontSize: 12, padding: '5px 12px', whiteSpace: 'nowrap',
          background: 'transparent', border: `1px solid ${styles.fg}`,
          borderRadius: 7, color: styles.fg, textDecoration: 'none',
          fontWeight: 600, fontFamily: 'var(--font-primary)',
        }}>
          {t('twoFaCta')}
        </Link>
        {!isAdmin && (
          <button onClick={dismiss} data-banner-close title={t('twoFaDismiss')} aria-label={t('twoFaDismiss')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: styles.fg, padding: 4, display: 'inline-flex' }}>
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
