'use client';
import { previewFetch } from '@/preview/api.mjs';


import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Loader2, CheckCircle2, AlertTriangle, Mail, Info } from 'lucide-react';
import styles from '../auth.module.css';
import BrandLogo from '../../components/BrandLogo';
import { inspectEmail, normalizeEmail } from '../emailHints';

/**
 * Forgot-password with live delivery status.
 *
 * THE LINE THIS PAGE MUST NOT CROSS
 *   It must never reveal whether an address has an account. Every status it shows is identical for a
 *   registered and an unregistered address — the backend drives both down the same lifecycle. That is
 *   why the success copy stays conditional ("if {email} is registered…") even though we are showing a
 *   confident green tick: the tick is about OUR sending, not about their account.
 *
 * What the status is actually for: previously the send was fire-and-forget with its error swallowed, so
 * a user whose mail never left the building was told "sent" and waited forever. Now an infrastructure
 * failure is visible and retryable. Address-specific failures stay hidden on purpose — surfacing those
 * would leak account existence (see services/passwordResetStatus.js).
 */

const API = '';
const POLL_MS = 1200;
const POLL_TIMEOUT_MS = 45_000;
const RESEND_COOLDOWN_S = 60;

export default function ForgotPasswordPage() {
  const t = useTranslations('auth');
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [devToken, setDevToken] = useState('');
  const [phase, setPhase] = useState('idle');        // idle | submitting | tracking | done | failed
  const [status, setStatus] = useState(null);        // { state, emailMasked, elapsedMs }
  const [cooldown, setCooldown] = useState(0);
  const pollRef = useRef(null);
  const startedRef = useRef(0);

  const hint = inspectEmail(email);
  const canSubmit = hint.state === 'ok' && phase !== 'submitting' && phase !== 'tracking';

  const stopPolling = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }, []);
  useEffect(() => stopPolling, [stopPolling]);

  // Resend cooldown — a second request would only produce a second identical mail.
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const track = useCallback((requestId) => {
    startedRef.current = Date.now();
    stopPolling();
    pollRef.current = setInterval(async () => {
      // Give up tracking rather than poll forever; the request itself already succeeded.
      if (Date.now() - startedRef.current > POLL_TIMEOUT_MS) {
        stopPolling(); setPhase('done'); setStatus(null);
        return;
      }
      try {
        const res = await previewFetch(`${API}/api/auth/forgot-password/status/${requestId}`);
        if (!res.ok) { stopPolling(); setPhase('done'); setStatus(null); return; }
        const s = await res.json();
        setStatus(s);
        if (s.state === 'SENT') { stopPolling(); setPhase('done'); setCooldown(RESEND_COOLDOWN_S); }
        if (s.state === 'FAILED') { stopPolling(); setPhase('failed'); setCooldown(15); }
      } catch {
        stopPolling(); setPhase('done'); setStatus(null);
      }
    }, POLL_MS);
  }, [stopPolling]);

  async function submit(e) {
    e?.preventDefault();
    setTouched(true);
    if (hint.state !== 'ok') return;
    setError(''); setDevToken(''); setStatus(null);
    setPhase('submitting');
    try {
      const res = await previewFetch(`${API}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizeEmail(email) }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        setError(t('fpRateLimited'));
        setPhase('idle');
        const retry = Number(res.headers.get('retry-after'));
        setCooldown(Number.isFinite(retry) && retry > 0 ? Math.min(retry, 300) : 60);
        return;
      }
      if (!res.ok) { setError(data.error || t('forgotFailed')); setPhase('idle'); return; }

      if (data.devToken) setDevToken(data.devToken);
      if (data.requestId) { setPhase('tracking'); setStatus({ state: 'QUEUED' }); track(data.requestId); }
      else { setPhase('done'); setCooldown(RESEND_COOLDOWN_S); }   // older backend: no live status
    } catch {
      setError(t('serverError'));
      setPhase('idle');
    }
  }

  const showHint = touched && hint.state !== 'ok' && hint.state !== 'empty';
  const hintText = hint.key ? t(hint.key, hint.vars || {}) : '';
  const busy = phase === 'submitting' || phase === 'tracking';
  const shownEmail = status?.emailMasked || normalizeEmail(email);

  const statusLabel = phase === 'failed' ? t('fpStatusFailed')
    : phase === 'done' ? t('fpStatusSent')
      : status?.state === 'SENDING' ? t('fpStatusSending')
        : t('fpStatusQueued');

  return (
    <div className={styles.authPage}>
      <div className={styles.authBg}>
        <div className={styles.authOrb1}></div>
        <div className={styles.authOrb2}></div>
      </div>
      <div className={styles.authContainer}>
        <Link href="/" className={styles.authLogo}>
          <BrandLogo size={56} />
        </Link>

        <div className={styles.authCard}>
          <div className={styles.authHeader}>
            <h1 className={styles.authTitle}>{t('forgotTitle')}</h1>
            <p className={styles.authSubtitle}>{t('forgotSubtitle')}</p>
          </div>

          {error && <div className={styles.authError}>{error}</div>}

          {/* --- Live delivery status ------------------------------------------------ */}
          {(busy || phase === 'done' || phase === 'failed') && (
            <div
              role="status"
              aria-live="polite"
              style={{
                display: 'flex', gap: 10, alignItems: 'flex-start', padding: 13, borderRadius: 10,
                marginBottom: 16, fontSize: 13.5, lineHeight: 1.55,
                background: phase === 'failed' ? 'rgba(239,68,68,.10)'
                  : phase === 'done' ? 'rgba(34,197,94,.10)' : 'rgba(148,163,184,.12)',
                border: `1px solid ${phase === 'failed' ? 'rgba(239,68,68,.32)'
                  : phase === 'done' ? 'rgba(34,197,94,.32)' : 'rgba(148,163,184,.30)'}`,
                color: phase === 'failed' ? '#fca5a5' : phase === 'done' ? '#4ade80' : 'var(--border-color-hover)',
              }}
            >
              <span style={{ flexShrink: 0, marginTop: 1 }}>
                {phase === 'failed' ? <AlertTriangle size={17} strokeWidth={2} />
                  : phase === 'done' ? <CheckCircle2 size={17} strokeWidth={2} />
                    : <Loader2 size={17} strokeWidth={2} style={{ animation: 'spin 1s linear infinite' }} />}
              </span>
              <span>
                <strong style={{ display: 'block', marginBottom: 3 }}>{statusLabel}</strong>
                {phase === 'done' && t('fpSentBody', { email: shownEmail })}
                {phase === 'failed' && t('fpFailedBody')}
                {busy && shownEmail}

                {phase === 'done' && (
                  <span style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginTop: 9, color: 'var(--text-tertiary)', fontSize: 12.5 }}>
                    <Info size={14} strokeWidth={1.9} style={{ flexShrink: 0, marginTop: 1 }} />
                    {t('fpCheckSpam')}
                  </span>
                )}
              </span>
            </div>
          )}

          {devToken && (
            <div className={styles.authError} style={{ background: 'rgba(250,204,21,.1)', color: '#facc15', borderColor: 'rgba(250,204,21,.3)' }}>
              <strong>{t('devModeToken')}</strong>
              <div style={{ wordBreak: 'break-all', marginTop: 4 }}>{devToken}</div>
              <Link href={`/auth/reset-password?token=${encodeURIComponent(devToken)}`} className={styles.authLink}>
                {t('continueReset')}
              </Link>
            </div>
          )}

          <form onSubmit={submit} className={styles.authForm}>
            <div className="form-group">
              <label className="form-label" htmlFor="fp-email">{t('email')}</label>
              <input
                id="fp-email"
                type="email"
                className="form-input"
                placeholder={t('emailPlaceholder')}
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (phase === 'done' || phase === 'failed') { setPhase('idle'); setStatus(null); } }}
                onBlur={() => setTouched(true)}
                disabled={busy}
                required
                autoComplete="email"
                aria-invalid={showHint && hint.state === 'invalid'}
                aria-describedby="fp-email-hint"
                style={showHint && hint.state === 'invalid' ? { borderColor: 'rgba(239,68,68,.55)' } : undefined}
              />

              {/* Guidance while typing is neutral; only a finished-but-wrong address is an error. */}
              <div id="fp-email-hint" aria-live="polite" style={{ minHeight: 18, marginTop: 6, fontSize: 12.5 }}>
                {showHint && (
                  <span style={{ color: hint.state === 'invalid' ? '#fca5a5' : 'var(--text-tertiary)' }}>{hintText}</span>
                )}
                {hint.state === 'ok' && hint.suggestion && (
                  <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', color: '#fbbf24', flexWrap: 'wrap' }}>
                    <Mail size={13} strokeWidth={1.9} />
                    {t('fpSuggestion', { email: hint.suggestion })}
                    <button
                      type="button"
                      onClick={() => setEmail(hint.suggestion)}
                      style={{ background: 'none', border: 'none', color: '#fbbf24', textDecoration: 'underline', cursor: 'pointer', padding: 0, font: 'inherit' }}
                    >
                      {t('fpUseSuggestion')}
                    </button>
                  </span>
                )}
              </div>
            </div>

            {phase === 'done' || phase === 'failed' ? (
              <>
                <button
                  type="submit"
                  className={`btn btn-primary ${styles.authSubmit}`}
                  disabled={cooldown > 0 || !canSubmit}
                >
                  {cooldown > 0
                    ? t('fpResendIn', { seconds: cooldown })
                    : (phase === 'failed' ? t('fpTryAgain') : t('fpResend'))}
                </button>
                <p style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 10 }}>
                  {t('fpWrongAddress')}
                </p>
              </>
            ) : (
              <button type="submit" className={`btn btn-primary ${styles.authSubmit}`} disabled={!canSubmit}>
                {busy ? t('forgotSubmitting') : t('forgotSubmit')}
              </button>
            )}
          </form>

          <div className={styles.authFooter}>
            <p><Link href="/auth/login" className={styles.authLink}>{t('backToLogin')}</Link></p>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
