'use client';
import { previewFetch } from '@/preview/api.mjs';


import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import AuthField from '../../components/AuthField';
import GoogleSignInButton from '../../components/GoogleSignInButton';

// Only honor relative same-origin paths to prevent open-redirect attacks via
// crafted ?next=https://evil.com URLs. Rejects empty strings, protocol-
// relative `//host`, and anything that isn't an in-app route.
function safeNext(raw) {
  if (!raw || typeof raw !== 'string') return null;
  if (!raw.startsWith('/')) return null;
  if (raw.startsWith('//')) return null;
  return raw;
}
import styles from '../auth.module.css';
import { getRememberedEmail, rememberEmail, forgetEmail } from '../../lib/rememberedEmail';
import { dashForRole } from '../../lib/portalPref';

/**
 * Ban + appeal panel. Shown when login returns code=ACCOUNT_BANNED. Reuses the
 * email + password the user already typed to submit an appeal (banned users
 * have no session, so the appeal endpoint re-verifies credentials).
 */
function BanAppealPanel({ api, email, password, ban, onBack, t }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [submitted, setSubmitted] = useState(ban.appeal?.status === 'PENDING');

  async function submit(e) {
    e.preventDefault();
    setErr(''); setMsg('');
    if (reason.trim().length < 10) { setErr(t('appealReasonMin')); return; }
    setBusy(true);
    try {
      const res = await previewFetch(`${api}/api/auth/appeal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, reason }),
      });
      const data = await res.json();
      if (!res.ok) { setErr(data.error || t('appealSendFailed')); return; }
      setSubmitted(true);
      setMsg(t('appealSent'));
    } catch { setErr(t('serverError')); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <div style={{ background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 10, padding: 14, marginBottom: 14 }}>
        <strong style={{ color: 'var(--tw-red-700)' }}>{t('accountDisabled')}</strong>
        {ban.reason && <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--tw-red-900)' }}>{t('banReasonLabel', { reason: ban.reason })}</p>}
        {ban.bannedAt && <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--tw-red-800)' }}>{t('bannedSince', { date: new Date(ban.bannedAt).toLocaleDateString('id-ID') })}</p>}
      </div>

      {ban.appeal?.status === 'PENDING' || submitted ? (
        <div style={{ background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 10, padding: 14, fontSize: 14, color: 'var(--tw-amber-800)' }}>
          {msg || t('appealPending')}
        </div>
      ) : ban.appeal?.status === 'REJECTED' ? (
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 14, fontSize: 14, color: 'var(--text-secondary)' }}>
          {t('appealRejected')}
        </div>
      ) : (
        <form onSubmit={submit}>
          <label style={{ fontSize: 13, fontWeight: 600 }}>{t('appealFormLabel')}</label>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '4px 0 8px' }}>{t('appealFormHint')}</p>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            maxLength={3000}
            placeholder={t('appealPlaceholder')}
            style={{ width: '100%', padding: 10, border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, resize: 'vertical' }}
          />
          {err && <div style={{ color: 'var(--tw-red-700)', fontSize: 13, marginTop: 6 }}>{err}</div>}
          <button type="submit" disabled={busy}
            style={{ width: '100%', marginTop: 10, background: busy ? 'var(--border-color-hover)' : '#6366f1', color: 'var(--text-inverse)', border: 'none', borderRadius: 8, padding: 11, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>
            {busy ? t('appealSending') : t('appealSubmit')}
          </button>
        </form>
      )}

      <button onClick={onBack} style={{ width: '100%', marginTop: 10, background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', fontSize: 13 }}>
        {t('backToLogin')}
      </button>
    </div>
  );
}

/**
 * Two-factor code input with toggle between TOTP (6-digit) and backup code
 * (10 hex chars). Same `totp` field on the wire — backend recognises by
 * length/format, so we just relax the input filter when mode='backup'.
 */
function TwoFactorInput({ value, onChange, t }) {
  const [mode, setMode] = useState('totp');
  const isTotp = mode === 'totp';
  return (
    <div className="form-group">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <label className="form-label" htmlFor="login-totp">
          {isTotp ? t('twoFaCodeLabel') : t('backupCodeLabel')}
        </label>
        <button type="button"
          onClick={() => { setMode(isTotp ? 'backup' : 'totp'); onChange(''); }}
          style={{
            background: 'none', border: 'none', color: '#3b82f6',
            fontSize: 11, textDecoration: 'underline', cursor: 'pointer', padding: 0,
          }}>
          <span>{isTotp ? t('useBackupCode') : t('useTotpCode')}</span>
        </button>
      </div>
      <input
        id="login-totp"
        type="text"
        inputMode={isTotp ? 'numeric' : 'text'}
        maxLength={isTotp ? 6 : 12}
        className="form-input"
        placeholder={isTotp ? '123456' : 'a1b2c3d4e5'}
        value={value}
        onChange={(e) => {
          // TOTP: digits only. Backup: hex only (strip dashes/spaces too).
          const v = isTotp
            ? e.target.value.replace(/\D/g, '').slice(0, 6)
            : e.target.value.replace(/[^a-f0-9]/gi, '').slice(0, 10);
          onChange(v);
        }}
        required
        autoFocus
        autoComplete="one-time-code"
        style={{ fontFamily: 'var(--font-mono)', fontSize: 16, letterSpacing: isTotp ? 4 : 2, textAlign: 'center' }}
      />
      {!isTotp && (
        <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          {t('backupCodeNote')}
        </p>
      )}
    </div>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations('auth');
  // Captured at first render so a re-render mid-submit can't drop the param.
  const nextUrl = safeNext(searchParams.get('next'));
  const API = '';
  const [form, setForm] = useState({ email: '', password: '', totp: '' });
  // "Ingat email" is a SEPARATE thing from "Ingat saya": it prefills a text field and stores nothing
  // else, while "Ingat saya" lengthens the session and is granted to BUYER accounts only. Conflating
  // them is how a checkbox ends up promising something it does not do.
  const [rememberEmailOn, setRememberEmailOn] = useState(false);
  // Two one-shot notices set elsewhere in the flow: a "remember me" that the server did not grant
  // (seller/admin), and a logout whose server-side session delete failed.
  const [notice, setNotice] = useState('');
  // The address this device had remembered when the page loaded. Kept so we can tell "the same person
  // came back" from "somebody else is now typing".
  const [prefilled, setPrefilled] = useState('');
  // Was a bare <input type="checkbox" /> — no state, never sent, and the backend
  // had no concept of it, so the label promised something that never happened.
  const [rememberMe, setRememberMe] = useState(false);

  // Prefill from this device's remembered address. Runs once, client-side only — reading localStorage
  // during render would break SSR hydration.
  useEffect(() => {
    if (searchParams.get('logout') === 'incomplete') setNotice(t('logoutIncomplete'));
    else if (searchParams.get('expired') === '1') setNotice(t('sessionExpiredNotice'));
    try {
      if (sessionStorage.getItem('_rememberNotice')) {
        setNotice((n) => n || t('rememberNotHonored'));
        sessionStorage.removeItem('_rememberNotice');
      }
    } catch { /* private mode */ }

    const saved = getRememberedEmail();
    if (saved) {
      setForm((f) => (f.email ? f : { ...f, email: saved }));
      setRememberEmailOn(true);
      setPrefilled(saved);
    }
  }, []);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // ADAPTIVE CAPTCHA. Unlike register (widget always shown), login only renders Turnstile AFTER the
  // server answers CAPTCHA_REQUIRED — i.e. once its fraud scorer rates the attempt suspicious. A
  // normal sign-in never sees it, so there is no friction for real users; a brute force has to solve
  // one on every guess. See backend routes/auth.js login handler.
  const [captchaNeeded, setCaptchaNeeded] = useState(false);
  const [captcha, setCaptcha] = useState({ enabled: false, siteKey: '' });
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaElRef = useRef(null);
  const captchaWidgetRef = useRef(null);

  // Config is fetched only once the challenge fires — no needless request on a clean login.
  useEffect(() => {
    if (!captchaNeeded || captcha.siteKey) return;
    previewFetch(`${API}/api/public/captcha`)
      .then((r) => (r.ok ? r.json() : { turnstile: {} }))
      .then((d) => setCaptcha(d.turnstile || { enabled: false, siteKey: '' }))
      .catch(() => {});
  }, [captchaNeeded, captcha.siteKey, API]);

  // Same explicit-render flow the register page uses.
  useEffect(() => {
    if (!captchaNeeded || !captcha.enabled || !captcha.siteKey) return undefined;
    const render = () => {
      if (!window.turnstile || !captchaElRef.current || captchaWidgetRef.current !== null) return;
      captchaWidgetRef.current = window.turnstile.render(captchaElRef.current, {
        sitekey: captcha.siteKey,
        callback: (token) => setCaptchaToken(token),
        'error-callback': () => setCaptchaToken(''),
        'expired-callback': () => setCaptchaToken(''),
        theme: 'auto',
      });
    };
    if (window.turnstile) { render(); return undefined; }
    const SID = 'cf-turnstile-script';
    let script = document.getElementById(SID);
    if (!script) {
      script = document.createElement('script');
      script.id = SID;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true; script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    return () => script.removeEventListener('load', render);
  }, [captchaNeeded, captcha.enabled, captcha.siteKey]);

  // A Turnstile token is single-use: after ANY failed submit it must be re-solved, or the retry
  // sends a spent token and fails verification for a reason the user cannot see.
  const resetCaptcha = () => {
    setCaptchaToken('');
    if (window.turnstile && captchaWidgetRef.current !== null) {
      try { window.turnstile.reset(captchaWidgetRef.current); } catch { /* noop */ }
    }
  };
  const [needs2fa, setNeeds2fa] = useState(false);
  const [showPass, setShowPass] = useState(false);
  // Ban / appeal state. `banned` holds { reason, bannedAt, appeal }.
  const [banned, setBanned] = useState(null);
  // While true, we're verifying whether an existing session is already active
  // so we can skip the form and bounce straight to the dashboard. Avoids
  // flashing the login form to an already-logged-in user (e.g. a second tab).
  const [checkingSession, setCheckingSession] = useState(true);

  // Shared redirect: honor ?next= first, else land on the role dashboard.
  // Uses replace() so the login page doesn't linger in history.
  function redirectByRole(user) {
    // A backend page (e.g. the MCP OAuth consent page at /api/mcp/oauth/authorize) is not a Next
    // route — it needs a full navigation, not a client-side one.
    if (nextUrl && nextUrl.startsWith('/api/')) { window.location.assign(nextUrl); return; }
    if (nextUrl) { router.replace(nextUrl); return; }
    // Land on the role dashboard, honoring the last-used context: a seller who
    // last worked in the Seller Centre lands there again, otherwise the Client
    // Area (Shopee-style default). Admin → console.
    router.replace(dashForRole(user?.role));
  }

  // On mount: if the session cookie is still valid, /api/auth/me returns the
  // user — redirect immediately instead of showing the login form. Plain
  // fetch (not the api client) so a 401 here just reveals the form rather than
  // triggering the client's global login-redirect.
  useEffect(() => {
    let active = true;
    previewFetch(`${API}/api/auth/me`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          if (data.csrfToken) { try { sessionStorage.setItem('_csrf', data.csrfToken); } catch { /* ignore */ } }
          redirectByRole(data.user);
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => { if (active) setCheckingSession(false); });
    return () => { active = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // rememberMe rides along on BOTH paths — the 2FA step is what actually
      // issues the session for a 2FA account, so omitting it there would silently
      // drop the choice for exactly the users most likely to tick it.
      const body = needs2fa
        ? { ...form, rememberMe, ...(captchaToken ? { captchaToken } : {}) }
        : { email: form.email, password: form.password, rememberMe, ...(captchaToken ? { captchaToken } : {}) };
      const res = await previewFetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (res.ok && data.requires2fa) {
        setNeeds2fa(true);
        setError('');
        return;
      }

      // Banned account → show the appeal panel instead of a plain error.
      if (res.status === 403 && data.code === 'ACCOUNT_BANNED') {
        setBanned(data.ban || { reason: null, bannedAt: null, appeal: null });
        return;
      }

      // Server rated this attempt suspicious → surface the CAPTCHA and let them retry.
      if (!res.ok && data.code === 'CAPTCHA_REQUIRED') {
        setCaptchaNeeded(true);
        resetCaptcha();
        setError(data.error || t('captchaRequired'));
        return;
      }

      if (!res.ok) {
        // Any other failure while challenged still burns the token — force a fresh one.
        if (captchaNeeded) resetCaptcha();
        setError(data.error || t('loginFailed'));
        return;
      }

      // Store CSRF token in memory (not localStorage for security)
      if (data.csrfToken) {
        sessionStorage.setItem('_csrf', data.csrfToken);
      }

      // Persist (or drop) the address only AFTER the credentials were accepted — remembering an email
      // that failed to log in would just prefill a typo forever.
      if (rememberEmailOn) rememberEmail(form.email); else forgetEmail();

      // The server reports what it actually granted. A SELLER/ADMIN who ticked "Ingat saya" gets the
      // normal session length by design; say so rather than let the box imply otherwise.
      if (data.session?.rememberRequested && data.session.rememberHonored === false) {
        try { sessionStorage.setItem('_rememberNotice', '1'); } catch { /* ignore */ }
      }

      // If the user was sent here from a page that needed login (e.g. clicking
      // "Login untuk Pesan" on a product), `?next=` carries that return URL.
      // Land them back there instead of the role dashboard so they can finish
      // what they came for. Falls back to the role landing page when absent.
      redirectByRole(data.user);
    } catch {
      setError(t('serverError'));
    } finally {
      setLoading(false);
    }
  }

  // Verifying an existing session — show a quiet loader instead of the form so
  // an already-logged-in visitor doesn't see the form flash before redirect.
  if (checkingSession) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-secondary)' }}>
        <div className="spinner" />
      </div>
    );
  }

  const registerHref = nextUrl ? `/auth/register?next=${encodeURIComponent(nextUrl)}` : '/auth/register';

  return (
    <AuthShell title={t('loginTitle')} subtitle={t('loginSubtitle')}>
      {/* Post-VERIFICATION cue. The verify-email page auto-redirects here with ?verified=1 once the
          token is consumed, so the login form doesn't just appear out of nowhere — this confirms the
          click worked and says what to do next. Distinct from ?verify=1 below (that one is the
          post-REGISTER "go check your inbox" cue). */}
      {searchParams.get('verified') === '1' && (
        <div style={{
          background: 'var(--tw-green-50)', border: '1px solid var(--tw-green-200)',
          borderRadius: 10, padding: '12px 14px',
          marginBottom: 16, color: 'var(--tw-green-800)', fontSize: 13, lineHeight: 1.5,
        }}>
          <strong>{t('emailVerifiedTitle')}</strong><span>{` — ${t('emailVerifiedBody')}`}</span>
        </div>
      )}

      {/* Post-register cue. Surfaces once when the register page sets
          ?verify=1, telling the new user to check their inbox first. */}
      {searchParams.get('verify') === '1' && (
        <div style={{
          background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)',
          borderRadius: 10, padding: '12px 14px',
          marginBottom: 16, color: 'var(--tint-accent-fg-strong)', fontSize: 13, lineHeight: 1.5,
        }}>
          <strong>{t('checkInbox')}</strong><span>{` — ${t('checkInboxBody')}`}</span>
        </div>
      )}

      {banned ? (
        <BanAppealPanel
          api={API}
          email={form.email}
          password={form.password}
          ban={banned}
          onBack={() => { setBanned(null); setError(''); }}
          t={t}
        />
      ) : (
        <form onSubmit={handleSubmit} className="notranslate" translate="no">
          {error && <div className={styles.authAlert} role="alert">{error}</div>}
          {notice && !error && (
            <div className={styles.authAlert} role="status"
              style={{ background: 'rgba(250,204,21,.10)', color: 'var(--tw-yellow-700)', borderColor: 'rgba(250,204,21,.35)' }}>
              {notice}
            </div>
          )}

          <AuthField
            id="login-email"
            label={t('email')}
            icon={<Mail size={16} />}
            type="email"
            placeholder={t('emailPlaceholder')}
            value={form.email}
            onChange={(e) => {
              const v = e.target.value;
              setForm({ ...form, email: v });
              // Untick when the address diverges from the one this device remembered: the checkbox
              // arriving pre-ticked from the PREVIOUS person would otherwise store the new person's
              // email without them ever opting in.
              if (prefilled && v.trim().toLowerCase() !== prefilled) setRememberEmailOn(false);
            }}
            required
            autoComplete="email"
          />

          <AuthField
            id="login-password"
            label={t('password')}
            icon={<Lock size={16} />}
            type={showPass ? 'text' : 'password'}
            placeholder="••••••••"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
            autoComplete="current-password"
            rightSlot={(
              <button type="button" className={styles.eyeBtn}
                aria-label={showPass ? t('hidePassword') : t('showPassword')}
                onClick={() => setShowPass((v) => !v)}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            )}
          />

          {needs2fa && (
            <TwoFactorInput
              value={form.totp}
              onChange={(v) => setForm({ ...form, totp: v })}
              t={t}
            />
          )}

          <div className={styles.authRow}>
            <label className={styles.authRemember}>
              <input type="checkbox" checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)} /><span>{t('rememberMe')}</span>
            </label>
            <Link href="/auth/forgot-password" className={styles.authForgot}>{t('forgotPassword')}</Link>
          </div>

          {/* Separate row, separate meaning. Defaults to OFF — never opt-out for something that leaves a
              trace of who used this browser. */}
          <label className={styles.authRemember} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: -4, marginBottom: 4, fontSize: 12 }}>
            <input type="checkbox" checked={rememberEmailOn}
              onChange={(e) => { setRememberEmailOn(e.target.checked); if (!e.target.checked) forgetEmail(); }} />
            <span>
              {t('rememberEmail')}
              <span style={{ display: 'block', fontSize: 11.5, opacity: 0.75, lineHeight: 1.4 }}>
                {t('rememberEmailHint')}
              </span>
            </span>
          </label>

          {/* Only rendered once the server has challenged this attempt. */}
          {captchaNeeded && captcha.enabled && captcha.siteKey && (
            <div style={{ margin: '4px 0 12px' }}>
              <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', margin: '0 0 8px', lineHeight: 1.45 }}>{t('captchaHint')}</p>
              <div ref={captchaElRef} />
            </div>
          )}

          <button type="submit" className={styles.authSubmit2}
            disabled={loading || (captchaNeeded && captcha.enabled && captcha.siteKey && !captchaToken)}>
            <span>{loading ? t('loginProcessing') : needs2fa ? t('verifyButton') : t('loginButton')}</span>
            {!loading && !needs2fa && <ArrowRight size={16} />}
          </button>

          {!needs2fa && (
            <div className={styles.oauthBlock}>
              <div className={styles.oauthDivider}><span>{t('orDivider')}</span></div>
              <GoogleSignInButton
                onSuccess={redirectByRole}
                onError={(e) => setError(e?.message || t('loginFailed'))}
              />
            </div>
          )}

          <p className={styles.authAlt}>
            <span>{t('noAccount')}{' '}</span>
            <Link href={registerHref}>{t('registerNow')}</Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

// Wrap in <Suspense> because LoginForm uses useSearchParams(), which Next.js
// requires to be inside a Suspense boundary during static prerendering.
export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'var(--bg-primary)' }}><div className="spinner" /></div>}>
      <LoginForm />
    </Suspense>
  );
}
