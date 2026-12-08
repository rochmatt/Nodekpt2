'use client';

/**
 * "Sign in with Google" button (Google Identity Services / ID-token flow).
 *
 * Renders Google's official button; when the user picks an account, GIS hands us
 * a `credential` (ID token) which we POST to /api/auth/google. The backend
 * verifies it, finds-or-creates the user, and issues the SAME session cookie as
 * a password login — so the SameSite=Strict cookie works (a same-site XHR, no
 * cross-site OAuth redirect).
 *
 * The OAuth Client ID is fetched at RUNTIME from /api/public/auth-config (it is
 * public — the ID-token flow has no client secret), so the operator only sets
 * GOOGLE_CLIENT_ID in the backend .env and restarts the backend; no frontend
 * rebuild is needed. A build-time NEXT_PUBLIC_GOOGLE_CLIENT_ID still works as a
 * fallback. Until a Client ID is available, this renders nothing.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';

const BUILD_TIME_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const GIS_SRC = 'https://accounts.google.com/gsi/client';

export default function GoogleSignInButton({ onSuccess, onError, text = 'signin_with' }) {
  const t = useTranslations('auth');
  const factorId = useId();
  const divRef = useRef(null);
  const credentialRef = useRef(null);
  const activeRef = useRef(false);
  const attemptRef = useRef(0);
  const inFlightRef = useRef(false);
  const [challenge, setChallenge] = useState(false);
  const [factor, setFactor] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; credentialRef.current = null; attemptRef.current += 1; };
  }, []);

  const signIn = useCallback(async (credential, totp) => {
    if (!credential || inFlightRef.current) return;
    inFlightRef.current = true;
    const attempt = ++attemptRef.current;
    setBusy(true);
    setError('');
    try {
      // Login failures must stay here so a wrong factor can be retried. The
      // authenticated API client redirects every 401 as an expired session.
      const res = await fetch(`${API_BASE}/api/auth/google`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, ...(totp ? { totp } : {}) }),
      });
      const data = await res.json();
      if (!activeRef.current || attempt !== attemptRef.current) return;
      if (!res.ok) throw new Error(data.error || t('loginFailed'));
      if (data.requires2fa) {
        credentialRef.current = credential;
        setChallenge(true);
        return;
      }
      if (!data.user) throw new Error(t('loginFailed'));
      credentialRef.current = null;
      setChallenge(false);
      setFactor('');
      if (data.csrfToken) { try { sessionStorage.setItem('_csrf', data.csrfToken); } catch { /* ignore */ } }
      onSuccess?.(data.user);
    } catch (e) {
      if (!activeRef.current || attempt !== attemptRef.current) return;
      setError(e.message || t('loginFailed'));
      if (!credentialRef.current) onError?.(e);
    } finally {
      if (activeRef.current && attempt === attemptRef.current) {
        inFlightRef.current = false;
        setBusy(false);
      }
    }
  }, [onSuccess, onError, t]);

  function cancelChallenge() {
    attemptRef.current += 1;
    inFlightRef.current = false;
    credentialRef.current = null;
    setChallenge(false);
    setFactor('');
    setError('');
    setBusy(false);
  }

  function submitFactor() {
    if (factor.trim()) return signIn(credentialRef.current, factor.trim());
  }
  const [clientId, setClientId] = useState(BUILD_TIME_ID);
  const [failed, setFailed] = useState(false);

  // Resolve the Client ID at runtime (fallback: build-time env var).
  useEffect(() => {
    let cancelled = false;
    api.get('/api/public/auth-config')
      .then((cfg) => {
        const id = cfg?.google?.clientId || '';
        if (!cancelled && id) setClientId(id);
      })
      .catch(() => { /* keep whatever the build-time fallback gave us */ });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!clientId) return undefined;
    let cancelled = false;

    function handleCredential(response) {
      if (!cancelled) signIn(response.credential);
    }

    function init() {
      if (cancelled || !window.google?.accounts?.id || !divRef.current) return;
      try {
        window.google.accounts.id.initialize({ client_id: clientId, callback: handleCredential, ux_mode: 'popup' });
        window.google.accounts.id.renderButton(divRef.current, {
          theme: 'outline', size: 'large', width: 320, text, shape: 'rectangular', logo_alignment: 'center',
        });
      } catch { setFailed(true); }
    }

    if (window.google?.accounts?.id) { init(); return () => { cancelled = true; }; }

    let script = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = GIS_SRC; script.async = true; script.defer = true;
      document.head.appendChild(script);
    }
    const onLoad = () => init();
    script.addEventListener('load', onLoad);
    // Belt-and-suspenders in case the load event already fired.
    const poll = setInterval(() => { if (window.google?.accounts?.id) { clearInterval(poll); init(); } }, 200);
    const stop = setTimeout(() => clearInterval(poll), 8000);

    return () => {
      cancelled = true;
      script?.removeEventListener('load', onLoad);
      clearInterval(poll); clearTimeout(stop);
    };
  }, [clientId, signIn, text]);

  if (!clientId || failed) return null;
  return <div aria-busy={busy}>
    <div hidden={challenge}>
      <div ref={divRef} style={{ display: 'flex', justifyContent: 'center', minHeight: 40 }} />
    </div>
    {challenge && <fieldset data-google-factor-challenge disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'grid', gap: 10 }}>
      <legend style={{ fontWeight: 600, marginBottom: 8 }}>{t('twoFactorTitle')}</legend>
      <p id={`${factorId}-hint`} style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>{t('googleFactorHint')}</p>
      <label className="form-label" htmlFor={factorId}>{t('googleFactorLabel')}</label>
      <input id={factorId} type="text" value={factor} autoComplete="one-time-code"
        className="form-input" style={{ width: '100%', letterSpacing: 2 }}
        autoFocus maxLength={32} aria-describedby={`${factorId}-hint`}
        onChange={(e) => setFactor(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return; // IME still composing (keyCode 229 covers Safari)
          if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitFactor(); }
        }} />
      <button type="button" className="btn btn-primary" style={{ width: '100%' }} disabled={busy || !factor.trim()} onClick={submitFactor}>
        {busy ? t('loginProcessing') : t('verifyButton')}
      </button>
      <button type="button" className="btn btn-secondary" onClick={cancelChallenge}>{t('googleCancel')}</button>
    </fieldset>}
    {error && <p role="alert" style={{ color: 'var(--tw-red-700)', fontSize: 13, marginTop: 10 }}>{error}</p>}
  </div>;
}
