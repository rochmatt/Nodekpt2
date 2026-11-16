'use client';
import { previewFetch } from '@/preview/api.mjs';


import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, Loader2, ArrowRight } from 'lucide-react';
import styles from '../auth.module.css';
import BrandLogo from '../../components/BrandLogo';

/**
 * Reset password.
 *
 * The old page put a dead link and a live one through the identical flow: it rendered the form
 * regardless, and only after the user had typed a new password TWICE and submitted did a red box appear
 * saying "invalid or expired" — with the form still there, inviting them to try again with the same
 * dead token. Nothing told them what to do next, and "forgot password" was not even linked.
 *
 * Now the token is checked on arrival, and a dead one REPLACES the form with the single step that
 * actually fixes it. The three causes need different endings, which is why the backend reports a code:
 *   TOKEN_USED    → the password is already changed; sending them back to "forgot password" would be
 *                   wrong advice. They go to login.
 *   TOKEN_EXPIRED → the 30-minute window closed. Request a fresh link.
 *   TOKEN_INVALID → not a link we issued, usually truncated by an email client. Request a fresh link.
 *
 * The redirect is automatic but announced with a visible countdown and a "go now" button, because a
 * page that silently jumps somewhere else reads as a bug rather than help.
 */

const API = '';
const REDIRECT_SECONDS = 6;

function ResetPasswordInner() {
  const params = useSearchParams();
  const router = useRouter();
  const t = useTranslations('auth');
  const urlToken = params.get('token') || '';

  const [checking, setChecking] = useState(!!urlToken);
  const [dead, setDead] = useState(null);          // { code, error } once the token is known bad
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(REDIRECT_SECONDS);

  // Where a dead token should send the user. "Already used" is the one case where forgot-password is
  // the wrong answer — their password is fine, they just need to sign in.
  const target = dead?.code === 'TOKEN_USED' ? '/auth/login' : '/auth/forgot-password';

  const checkToken = useCallback(async (tok) => {
    try {
      const res = await previewFetch(`${API}/api/auth/reset-password/check?token=${encodeURIComponent(tok)}`);
      const data = await res.json();
      if (!data.valid) setDead({ code: data.code, error: data.error });
    } catch {
      // A failed pre-check must not block a valid link — the submit below is still authoritative.
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => { if (urlToken) checkToken(urlToken); }, [urlToken, checkToken]);

  // Countdown only runs once we actually have somewhere to send them.
  useEffect(() => {
    if (!dead) return undefined;
    if (countdown <= 0) { router.push(target); return undefined; }
    const id = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [dead, countdown, router, target]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(''); setMsg('');
    if (newPassword !== confirm) { setError(t('resetMismatch')); return; }
    if (newPassword.length < 8) { setError(t('resetTooShort')); return; }
    setLoading(true);
    try {
      const res = await previewFetch(`${API}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: urlToken, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        // A token can die between arriving and submitting. Same treatment as on arrival — swap the form
        // out rather than leave it there for another doomed attempt.
        if (data.code) { setDead({ code: data.code, error: data.error }); setCountdown(REDIRECT_SECONDS); }
        else setError(data.error || t('resetFailed'));
        return;
      }
      setMsg(data.message || t('resetSuccess'));
      setTimeout(() => router.push('/auth/login'), 2000);
    } catch {
      setError(t('serverError'));
    } finally {
      setLoading(false);
    }
  }

  const shell = (children) => (
    <div className={styles.authPage}>
      <div className={styles.authBg}><div className={styles.authOrb1} /><div className={styles.authOrb2} /></div>
      <div className={styles.authContainer}>
        <Link href="/" className={styles.authLogo}><BrandLogo size={56} /></Link>
        <div className={styles.authCard}>{children}</div>
      </div>
    </div>
  );

  if (checking) {
    return shell(
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '28px 0', color: 'var(--text-tertiary)' }}>
        <Loader2 size={18} strokeWidth={2} style={{ animation: 'spin 1s linear infinite' }} /> {t('resetChecking')}
      </div>
    );
  }

  // --- Dead link: one screen, one instruction, no form to fail at again -----------------------------
  if (dead) {
    const key = { TOKEN_USED: 'resetUsed', TOKEN_EXPIRED: 'resetExpired' }[dead.code] || 'resetInvalid';
    return shell(
      <>
        <div className={styles.authHeader}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            {dead.code === 'TOKEN_USED'
              ? <CheckCircle2 size={34} strokeWidth={1.7} color="#10b981" />
              : <AlertTriangle size={34} strokeWidth={1.7} color="#f59e0b" />}
          </div>
          <h1 className={styles.authTitle} style={{ fontSize: 20 }}>{t(`${key}Title`)}</h1>
          <p className={styles.authSubtitle}>{t(`${key}Body`)}</p>
        </div>

        <Link href={target} className={`btn btn-primary ${styles.authSubmit}`} style={{ gap: 7, textDecoration: 'none' }}>
          {t(dead.code === 'TOKEN_USED' ? 'resetGoLogin' : 'resetGetNewLink')} <ArrowRight size={16} strokeWidth={2} />
        </Link>

        <p style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 12 }} aria-live="polite">
          {t('resetRedirecting', { seconds: countdown })}
        </p>

        <div className={styles.authFooter}>
          <p><Link href="/auth/login" className={styles.authLink}>{t('backToLogin')}</Link></p>
        </div>
      </>
    );
  }

  // --- No token in the URL at all -------------------------------------------------------------------
  // The old page showed a text box and asked the user to paste a token by hand. Nobody has a reset token
  // lying around outside the emailed link, so that field could only ever produce a failure.
  if (!urlToken) {
    return shell(
      <>
        <div className={styles.authHeader}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <AlertTriangle size={34} strokeWidth={1.7} color="#f59e0b" />
          </div>
          <h1 className={styles.authTitle} style={{ fontSize: 20 }}>{t('resetNoTokenTitle')}</h1>
          <p className={styles.authSubtitle}>{t('resetNoTokenBody')}</p>
        </div>
        <Link href="/auth/forgot-password" className={`btn btn-primary ${styles.authSubmit}`} style={{ gap: 7, textDecoration: 'none' }}>
          {t('resetGetNewLink')} <ArrowRight size={16} strokeWidth={2} />
        </Link>
        <div className={styles.authFooter}>
          <p><Link href="/auth/login" className={styles.authLink}>{t('backToLogin')}</Link></p>
        </div>
      </>
    );
  }

  return shell(
    <>
      <div className={styles.authHeader}>
        <h1 className={styles.authTitle}>{t('resetTitle')}</h1>
        <p className={styles.authSubtitle}>{t('resetSubtitle')}</p>
      </div>

      {error && <div className={styles.authError}>{error}</div>}
      {msg && (
        <div className={styles.authError} style={{ background: 'rgba(34,197,94,.1)', color: '#22c55e', borderColor: 'rgba(34,197,94,.3)' }}>
          {msg}
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.authForm}>
        <div className="form-group">
          <label className="form-label" htmlFor="rp-pw">{t('resetNewLabel')}</label>
          <input id="rp-pw" type="password" className="form-input" placeholder={t('resetNewPlaceholder')}
            value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
            required minLength={8} autoComplete="new-password" />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="rp-confirm">{t('resetConfirmLabel')}</label>
          <input id="rp-confirm" type="password" className="form-input" placeholder={t('resetConfirmPlaceholder')}
            value={confirm} onChange={(e) => setConfirm(e.target.value)}
            required minLength={8} autoComplete="new-password" />
        </div>
        <button type="submit" className={`btn btn-primary ${styles.authSubmit}`} disabled={loading}>
          {loading ? t('resetSubmitting') : t('resetSubmit')}
        </button>
      </form>

      <div className={styles.authFooter}>
        <p><Link href="/auth/login" className={styles.authLink}>{t('backToLogin')}</Link></p>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className={styles.authPage} />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
