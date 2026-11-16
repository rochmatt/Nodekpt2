'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MailCheck, LogOut, Loader2, RefreshCw, ShieldCheck, Send } from 'lucide-react';
import { useAuth } from '../../components/AuthProvider';
import { api } from '../../lib/api';
import { clearPerUserClientState } from '../../lib/rememberedEmail';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg-secondary)' }}><Loader2 size={28} className="spin" color="#0d9488" /><style>{`@keyframes spin{to{transform:rotate(360deg)}}.spin{animation:spin 1s linear infinite}`}</style></div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}

function VerifyEmailInner() {
  const t = useTranslations('onboarding');
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get('next') || '/buyer';

  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [msg, setMsg] = useState('');
  const [checking, setChecking] = useState(false);
  const [code, setCode] = useState('');
  const [otpErr, setOtpErr] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const pollRef = useRef(null);

  // Redirect guards.
  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace('/auth/login'); return; }
    if (user.isVerified) { router.replace(`/onboarding/complete-profile?next=${encodeURIComponent(next)}`); return; }
  }, [user, loading, router, next]);

  // Auto-advance: poll /me so clicking the email link in another tab flips us
  // through without a manual refresh.
  useEffect(() => {
    if (!user || user.isVerified) return;
    pollRef.current = setInterval(() => { refreshUser().catch(() => {}); }, 8000);
    return () => clearInterval(pollRef.current);
  }, [user, refreshUser]);

  // Cooldown tick.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function resend() {
    if (resending || cooldown > 0) return;
    setResending(true); setMsg('');
    try {
      await api.post('/api/auth/resend-verification', {});
      setMsg(t('veSentMsg'));
      setCooldown(60);
    } catch (err) {
      setMsg(err?.message || 'Could not resend right now. Try again shortly.');
    } finally { setResending(false); }
  }

  async function checkNow() {
    setChecking(true);
    try {
      await refreshUser();
    } finally { setChecking(false); }
  }

  async function verifyCode(e) {
    e?.preventDefault?.();
    const c = code.replace(/\D/g, '');
    if (c.length !== 6 || otpBusy) return;
    setOtpBusy(true); setOtpErr('');
    try {
      await api.post('/api/auth/verify-otp', { code: c });
      await refreshUser().catch(() => {});
      window.location.href = `/onboarding/complete-profile?next=${encodeURIComponent(next)}`;
    } catch (err) {
      setOtpErr(err?.message || t('veCodeErr'));
      setOtpBusy(false);
    }
  }

  // Routed through the shared helper: these pages used to clear nothing client-side, so a user who
  // bailed out of onboarding left their CSRF token and dismissal flags behind for the next person.
  async function logout() {
    try { await api.post('/api/auth/logout', {}); } catch { /* ignore */ }
    clearPerUserClientState();
    window.location.href = '/auth/login';
  }

  if (loading || !user || user.isVerified) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg-secondary)' }}>
        <Loader2 size={28} className="spin" color="#0d9488" />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}.spin{animation:spin 1s linear infinite}`}</style>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-secondary)', padding: '32px 16px', display: 'grid', placeItems: 'center' }}>
      <div style={{ width: '100%', maxWidth: 460, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 26, textAlign: 'center' }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: '#0d948815', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
          <MailCheck size={26} color="#0d9488" />
        </div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>{t('veTitle')}</h1>
        <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--tw-slate-600)', lineHeight: 1.5 }}>
          {t('veSentTo')}<br /><strong style={{ color: 'var(--text-primary)' }}>{user.email}</strong>.<br />
          {t('veClickUnlock')}
        </p>

        {msg && <div style={{ marginTop: 14, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', padding: '9px 12px', borderRadius: 7, fontSize: 12.5 }}>{msg}</div>}

        {/* OTP: enter the 6-digit code from the email (primary in-page action). */}
        <form onSubmit={verifyCode} style={{ marginTop: 18, textAlign: 'left' }}>
          <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>{t('veOtpLabel')}</label>
          <input
            className="ob-otp"
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setOtpErr(''); }}
            inputMode="numeric" maxLength={6} autoComplete="one-time-code" autoFocus
            style={{ width: '100%', padding: '13px 14px', borderRadius: 10, border: `1.5px solid ${otpErr ? 'var(--tw-red-300)' : 'var(--border-color)'}`, fontSize: 24, letterSpacing: 10, textAlign: 'center', fontWeight: 700, color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box', fontVariantNumeric: 'tabular-nums' }}
          />
          {otpErr && <span style={{ display: 'block', fontSize: 12, color: 'var(--tw-red-600)', marginTop: 6 }}>{otpErr}</span>}
          <button type="submit" className="ob-btn ob-btn-primary" style={{ marginTop: 12 }}
            disabled={code.replace(/\D/g, '').length !== 6 || otpBusy}>
            {otpBusy ? <Loader2 size={16} className="spin" /> : <ShieldCheck size={16} strokeWidth={2.2} />} {t('veVerify')}
          </button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 12px', color: '#94a3b8' }}>
          <div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} /><span style={{ fontSize: 11 }}>{t('veOr')}</span><div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <button type="button" className="ob-btn ob-btn-secondary" onClick={checkNow} disabled={checking}>
            {checking ? <Loader2 size={16} className="spin" /> : <RefreshCw size={15} strokeWidth={2.2} />} {t('veIVerified')}
          </button>
          <button type="button" className="ob-btn ob-btn-secondary" onClick={resend} disabled={resending || cooldown > 0}>
            {cooldown > 0 ? <>{t('veResendIn', { s: cooldown })}</> : <><Send size={14} strokeWidth={2.2} /> {resending ? t('veSending') : t('veResend')}</>}
          </button>
        </div>

        <button type="button" className="ob-btn-ghost" onClick={logout} style={{ marginTop: 16 }}>
          <LogOut size={13} /> {t('logout')}
        </button>
      </div>
      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        .spin{animation:spin 1s linear infinite}
        .ob-otp:focus{ border-color:var(--accent-primary) !important; box-shadow:0 0 0 4px rgba(13,148,136,.14) }
        .ob-btn{
          width:100%; padding:12px 16px; border-radius:10px;
          font-size:14px; font-weight:600; cursor:pointer;
          display:inline-flex; align-items:center; justify-content:center; gap:8px;
          transition:transform .16s ease, box-shadow .16s ease, background .16s ease, border-color .16s ease, color .16s ease, filter .16s ease;
          -webkit-tap-highlight-color:transparent;
        }
        .ob-btn:active:not(:disabled){ transform:translateY(1px) }
        .ob-btn-primary{
          color:var(--text-inverse); border:none; font-weight:700;
          background:linear-gradient(180deg,#14b8a6 0%,#0d9488 100%);
          box-shadow:0 1px 2px rgba(13,148,136,.28), 0 6px 16px rgba(13,148,136,.22);
        }
        .ob-btn-primary:hover:not(:disabled){
          transform:translateY(-1px);
          box-shadow:0 2px 4px rgba(13,148,136,.32), 0 10px 24px rgba(13,148,136,.30);
          filter:brightness(1.04);
        }
        .ob-btn-primary:disabled{ background:var(--bg-tertiary); color:#9aa7b8; box-shadow:none; cursor:not-allowed }
        .ob-btn-secondary{
          color:var(--text-secondary); background:var(--bg-card); border:1px solid var(--border-color);
          box-shadow:0 1px 2px rgba(15,23,42,.04);
        }
        .ob-btn-secondary:hover:not(:disabled){
          border-color:var(--accent-primary); color:var(--tint-accent-fg-soft); background:var(--tint-accent-bg);
          box-shadow:0 2px 8px rgba(13,148,136,.12);
        }
        .ob-btn-secondary:disabled{ color:#94a3b8; cursor:not-allowed }
        .ob-btn-ghost{
          background:none; border:none; color:var(--text-tertiary); font-size:12.5px; font-weight:600;
          cursor:pointer; display:inline-flex; align-items:center; gap:6px;
          padding:7px 12px; border-radius:8px; transition:color .15s, background .15s;
        }
        .ob-btn-ghost:hover{ color:var(--text-secondary); background:var(--bg-secondary) }
      `}</style>
    </div>
  );
}
