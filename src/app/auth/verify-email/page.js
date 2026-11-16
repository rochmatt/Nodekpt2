'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * Landing page for the verification link in the email. Reads ?token=… from
 * the URL, fires the backend, and renders one of three states:
 *
 *   success         — token consumed, account now verified
 *   alreadyVerified — link re-clicked after a successful verify (idempotent)
 *   error           — bad/expired/used token (each with its own copy)
 *
 * On success (and on a re-clicked link, which is the same outcome) the page
 * AUTO-REDIRECTS to /auth/login?verified=1 after a short countdown, so the user
 * isn't stranded here after clicking the link from their inbox. The countdown is
 * deliberate rather than instant: an immediate jump would hide the confirmation
 * they just came here to see. The manual button stays for anyone who'd rather
 * not wait, and `replace` (not `push`) keeps the consumed-token URL out of the
 * back-stack.
 */

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, AlertCircle, MailCheck, Hourglass, RotateCw } from 'lucide-react';
import styles from '../auth.module.css';
import BrandLogo from '../../components/BrandLogo';

const API_BASE = '';
/** Long enough to read the confirmation, short enough not to feel stuck. */
const REDIRECT_SECS = 5;
/** ?verified=1 lets the login page confirm what just happened instead of appearing out of nowhere. */
const LOGIN_HREF = '/auth/login?verified=1';

function VerifyEmailInner() {
  const params = useSearchParams();
  const router = useRouter();
  const t = useTranslations('auth');
  const token = params.get('token') || '';

  const [state, setState] = useState({ kind: token ? 'loading' : 'missing' });
  // Seconds left before the auto-redirect. null = not counting (any non-verified state).
  const [secsLeft, setSecsLeft] = useState(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await previewFetch(`${API_BASE}/api/auth/verify-email?token=${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && data.ok) {
          setState({ kind: data.alreadyVerified ? 'already' : 'success' });
        } else {
          setState({ kind: 'error', reason: data.reason || 'invalid' });
        }
      } catch {
        if (active) setState({ kind: 'error', reason: 'network' });
      }
    })();
    return () => { active = false; };
  }, [token]);

  // Auto-redirect once the account is verified. 'already' counts too: a re-clicked link means the
  // account IS verified, and leaving that user parked here is the same dead end.
  const verified = state.kind === 'success' || state.kind === 'already';
  useEffect(() => {
    if (!verified) return undefined;
    setSecsLeft(REDIRECT_SECS);
    const tick = setInterval(() => setSecsLeft((s) => (s === null ? null : s - 1)), 1000);
    const jump = setTimeout(() => router.replace(LOGIN_HREF), REDIRECT_SECS * 1000);
    return () => { clearInterval(tick); clearTimeout(jump); };
  }, [verified, router]);

  const view = renderView(state, t);

  return (
    <div className={styles.authPage}>
      <div className={styles.authCard} style={{ maxWidth: 430, margin: '0 auto', textAlign: 'center', padding: '2.25rem 2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
          <BrandLogo />
        </div>
        <div style={{
          width: 68, height: 68, borderRadius: '50%',
          background: view.bg, color: view.fg,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          margin: '12px auto 18px',
        }}>
          <view.Icon size={34} strokeWidth={2} className={state.kind === 'loading' ? 'spin' : undefined} />
        </div>
        <h1 style={{ margin: '0 0 8px', fontSize: 21, fontWeight: 700, color: 'var(--text-primary)' }}>{view.title}</h1>
        <p style={{ color: 'var(--text-tertiary)', fontSize: 13.5, lineHeight: 1.55, margin: '0 auto 22px', maxWidth: 330 }}>
          {view.body}
        </p>
        {verified && secsLeft !== null && (
          <p style={{ color: 'var(--accent-primary)', fontSize: 12.5, fontWeight: 600, margin: '-10px auto 18px' }}>
            {t('verifyRedirecting', { secs: Math.max(0, secsLeft) })}
          </p>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {view.primaryCta && (
            <Link href={view.primaryCta.href} className="ve-btn ve-btn-primary">
              {view.primaryCta.label}
            </Link>
          )}
          {view.secondaryCta && (
            <Link href={view.secondaryCta.href} className="ve-btn-ghost">
              {view.secondaryCta.label}
            </Link>
          )}
        </div>
      </div>
      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        .spin{animation:spin 1.1s linear infinite}
        .ve-btn{ display:inline-flex; align-items:center; justify-content:center; width:100%; box-sizing:border-box; padding:12px 18px; border-radius:10px; font-size:14px; font-weight:700; text-decoration:none; transition:transform .16s ease, box-shadow .16s ease, filter .16s ease; }
        .ve-btn-primary{ color:#fff; background:linear-gradient(180deg,var(--accent-primary-light) 0%,var(--accent-primary) 100%); box-shadow:0 1px 2px rgba(13,148,136,.28), 0 6px 16px rgba(13,148,136,.22); }
        .ve-btn-primary:hover{ transform:translateY(-1px); box-shadow:0 2px 4px rgba(13,148,136,.32), 0 10px 24px rgba(13,148,136,.30); filter:brightness(1.04); }
        .ve-btn-primary:active{ transform:translateY(0); }
        .ve-btn-ghost{ display:inline-block; font-size:13px; font-weight:600; color:var(--text-tertiary); text-decoration:none; padding:8px 12px; border-radius:8px; transition:color .15s, background .15s; }
        .ve-btn-ghost:hover{ color:var(--text-secondary); background:var(--bg-secondary); }
      `}</style>
    </div>
  );
}

function renderView(state, t) {
  switch (state.kind) {
    case 'loading':
      return {
        Icon: Hourglass, bg: 'var(--tint-accent-bg)', fg: 'var(--tint-accent-fg-soft)',
        title: t('verifyChecking'),
        body: t('verifyCheckingBody'),
      };
    case 'success':
      return {
        Icon: CheckCircle2, bg: 'var(--tw-green-100)', fg: '#16a34a',
        title: t('verifySuccessTitle'),
        body: t('verifySuccessBody'),
        primaryCta: { href: LOGIN_HREF, label: t('verifyContinueLogin') },
        secondaryCta: { href: '/', label: t('verifyBackHome') },
      };
    case 'already':
      return {
        Icon: MailCheck, bg: 'var(--tw-indigo-100)', fg: '#4f46e5',
        title: t('verifyAlreadyTitle'),
        body: t('verifyAlreadyBody'),
        primaryCta: { href: LOGIN_HREF, label: t('verifyJustLogin') },
        secondaryCta: { href: '/', label: t('verifyBackHome') },
      };
    case 'missing':
      return {
        Icon: AlertCircle, bg: 'var(--tw-amber-100)', fg: 'var(--tw-amber-700)',
        title: t('verifyMissingTitle'),
        body: t('verifyMissingBody'),
        primaryCta: { href: '/auth/login', label: t('verifyJustLogin') },
      };
    case 'error': {
      const reasonKey = {
        expired: 'verifyErrExpired',
        used:    'verifyErrUsed',
        unknown: 'verifyErrUnknown',
        invalid: 'verifyErrInvalid',
        network: 'verifyErrNetwork',
      }[state.reason] || 'verifyErrInvalid';
      return {
        Icon: AlertCircle, bg: 'var(--tw-red-100)', fg: 'var(--tw-red-600)',
        title: t('verifyFailedTitle'),
        body: t(reasonKey),
        primaryCta: { href: '/auth/login', label: t('verifyGoLogin') },
        secondaryCta: { href: '/contact', label: t('verifyContactSupport') },
      };
    }
    default:
      return { Icon: AlertCircle, bg: 'var(--bg-secondary)', fg: 'var(--text-secondary)', title: '', body: '' };
  }
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className={styles.authPage}><div className={styles.authCard}><div className="spinner" /></div></div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
