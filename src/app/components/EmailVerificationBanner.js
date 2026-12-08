'use client';

/**
 * Soft email-verification reminder. Appears on every dashboard view for users
 * whose isVerified flag is false. "Soft" means we don't block navigation —
 * we just nudge with a banner + resend button. Hard gates (checkout, jadi
 * seller upgrade, top-up) are enforced server-side and surface as 403s.
 *
 * The banner can be dismissed for the current tab session (sessionStorage) so
 * a buyer who just glanced isn't bombarded; it'll come back next session.
 */

import { useEffect, useRef, useState } from 'react';
import { Mail, RotateCw, Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAuth } from './AuthProvider';
import { useToast } from './Toast';
import { api } from '../lib/api';
import { useBannerTurn } from './BannerQueue';

export default function EmailVerificationBanner() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const t = useTranslations('shellBanners');
  const [dismissed, setDismissed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const bannerRef = useRef(null);

  // Per-session dismissal — keeps the banner from being naggy after the
  // buyer has already clicked Resend or simply doesn't have email access
  // right now. Re-appears on the next browser session.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (sessionStorage.getItem('_verifyBannerDismissed') === '1') setDismissed(true);
  }, []);

  // When the server returns a soft-gate 403 anywhere (api.js dispatches the
  // event), un-dismiss + scroll into view + flash a toast. This makes the
  // banner the obvious next-action even if the user dismissed it earlier.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    function onGate() {
      setDismissed(false);
      try { sessionStorage.removeItem('_verifyBannerDismissed'); } catch { /* ignore */ }
      addToast(t('verifyFirstToast'), 'error');
      // Defer scroll until after the banner has re-rendered.
      requestAnimationFrame(() => {
        bannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    window.addEventListener('nodekpt:email-verify-required', onGate);
    return () => window.removeEventListener('nodekpt:email-verify-required', onGate);
  }, [addToast, t]);

  function dismiss() {
    setDismissed(true);
    try { sessionStorage.setItem('_verifyBannerDismissed', '1'); } catch { /* ignore */ }
  }

  async function resend() {
    if (sending || sent) return;
    setSending(true);
    try {
      await api.post('/api/auth/resend-verification', {});
      setSent(true);
      addToast(t('verifyResentToast'), 'success');
      setTimeout(() => setSent(false), 60_000); // re-enable after 1 minute
    } catch (e) {
      addToast(e.message || t('verifyResendFailed'), 'error');
    } finally {
      setSending(false);
    }
  }

  // Render gates — hide when nothing to show, already verified, or dismissed; then wait for the shared slot.
  const myTurn = useBannerTurn('verify', !!user && !user.isVerified && !dismissed);
  if (!myTurn) return null;

  return (
    <div ref={bannerRef} data-shell-banner="verify" style={{
      background: 'linear-gradient(135deg, var(--tw-amber-100) 0%, var(--tw-yellow-100) 100%)',
      borderBottom: '1px solid var(--tw-amber-200)',
      padding: '10px 18px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      flexWrap: 'wrap',
    }}>
      <div style={{
        width: 36, height: 36, borderRadius: 8,
        background: 'var(--bg-card)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
        boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
      }}>
        <Mail size={18} color="#b45309" />
      </div>
      <div style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--tw-yellow-900)', lineHeight: 1.4 }}>
        <strong>{t('verifyTitle')}</strong>
        {' — '}
        {t.rich('verifyBody', { email: user.email, b: (c) => <strong>{c}</strong> })}
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          onClick={resend}
          disabled={sending || sent}
          style={{
            background: sent ? '#16a34a' : '#0d9488',
            color: '#fff',
            border: 'none',
            borderRadius: 7,
            padding: '7px 12px',
            fontSize: 12,
            fontWeight: 600,
            cursor: sending || sent ? 'default' : 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: 5,
          }}
        >
          {sent
            ? (<><Check size={13} /> {t('verifySent')}</>)
            : sending
              ? (<><RotateCw size={13} className="spin" /> {t('verifySending')}</>)
              : (<><Mail size={13} /> {t('verifyResend')}</>)}
        </button>
        <button
          onClick={dismiss}
          data-banner-close
          aria-label={t('verifyCloseAria')}
          title={t('verifyCloseTitle')}
          style={{
            background: 'transparent',
            color: 'var(--tw-yellow-900)',
            border: '1px solid var(--tw-amber-300)',
            borderRadius: 7,
            padding: '6px 8px',
            cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center',
          }}
        >
          <X size={13} />
        </button>
      </div>
      <style jsx>{`
        :global(.spin) {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
