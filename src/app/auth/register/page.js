'use client';
import { previewFetch } from '@/preview/api.mjs';


import { useEffect, useState, Suspense, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Eye, EyeOff, ShieldCheck, User, Mail, Phone, KeyRound, ArrowRight } from 'lucide-react';
import styles from '../auth.module.css';
import AuthShell from '../../components/AuthShell';
import GoogleSignInButton from '../../components/GoogleSignInButton';

const API_BASE = '';
const PASSWORD_MIN = 8;

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations('auth');
  const refFromUrl = searchParams.get('ref') || '';
  const nextRaw = searchParams.get('next');
  const nextUrl = nextRaw && nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : null;

  // All signups default to BUYER role. Sellers upgrade their account from
  // the dashboard after email verification — keeps the signup form short and
  // avoids confusing first-time visitors who don't know the difference yet.
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    referralCode: refFromUrl,
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const formRef = useRef(null);
  const errorRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [legal, setLegal] = useState({ documents: [], enforcedKinds: [], mode: 'soft' });
  const [accepted, setAccepted] = useState({});

  // Cloudflare Turnstile (CAPTCHA) — config comes from the public endpoint so
  // admin can toggle it without a redeploy. Token is solved client-side.
  const [captcha, setCaptcha] = useState({ enabled: false, siteKey: '' });
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaElRef = useRef(null);
  const captchaWidgetRef = useRef(null);

  useEffect(() => {
    previewFetch(`${API_BASE}/api/legal/current`)
      .then((r) => r.ok ? r.json() : { documents: [], enforcedKinds: [] })
      .then((d) => setLegal(d))
      .catch(() => {});
    previewFetch(`${API_BASE}/api/public/captcha`)
      .then((r) => r.ok ? r.json() : { turnstile: {} })
      .then((d) => setCaptcha(d.turnstile || { enabled: false, siteKey: '' }))
      .catch(() => {});
  }, []);

  // Load the Turnstile script + render the widget when enabled.
  useEffect(() => {
    if (!captcha.enabled || !captcha.siteKey) return undefined;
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
  }, [captcha.enabled, captcha.siteKey]);

  const resetCaptcha = () => {
    setCaptchaToken('');
    if (window.turnstile && captchaWidgetRef.current !== null) {
      try { window.turnstile.reset(captchaWidgetRef.current); } catch { /* noop */ }
    }
  };

  const missingRequired = legal.documents
    .filter((d) => legal.enforcedKinds.includes(d.kind))
    .filter((d) => !accepted[d.id]);

  // Lightweight password strength meter — character classes only, no zxcvbn
  // bundle. The score drives the meter bar + label; the actual policy
  // (min 8 chars) is enforced separately at submit.
  const pwdScore = useMemo(() => scorePassword(form.password), [form.password]);
  const pwdLongEnough = form.password.length >= PASSWORD_MIN;
  const pwdMatch = form.confirmPassword.length > 0 && form.password === form.confirmPassword;
  const pwdMismatch = form.confirmPassword.length > 0 && form.password !== form.confirmPassword;

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const fieldLabels = { firstName: t('firstName'), lastName: t('lastName'), email: t('email'), phone: t('phoneLabel'), password: t('password'), confirmPassword: t('confirmLabel') };
  function fieldProps(name) {
    return {
      id: `register-${name}`, name,
      'aria-invalid': !!fieldErrors[name],
      'aria-describedby': fieldErrors[name] ? `register-${name}-error` : undefined,
    };
  }
  function handleInvalid(event) {
    // Keep native constraints, but show their errors beside the field in the site's language.
    event.preventDefault();
    const input = event.target;
    if (!fieldLabels[input.name]) return;
    const message = input.validity.valueMissing ? t('registerFieldRequired', { field: fieldLabels[input.name] })
      : input.name === 'email' && input.validity.typeMismatch ? t('registerEmailInvalid')
      : input.validity.tooShort ? t('registerFieldTooShort', { field: fieldLabels[input.name], min: input.minLength })
      : t('registerFieldInvalid', { field: fieldLabels[input.name] });
    setFieldErrors(previous => ({ ...previous, [input.name]: message }));
    formRef.current?.querySelector(':invalid')?.focus();
  }
  function clearFieldError(event) {
    const name = event.target.name;
    if (fieldErrors[name]) setFieldErrors(previous => ({ ...previous, [name]: '' }));
    if (error) setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setFieldErrors(previous => ({ ...previous, confirmPassword: t('passwordMismatch') }));
      formRef.current?.elements.namedItem('confirmPassword')?.focus();
      return;
    }

    if (!pwdLongEnough) {
      setFieldErrors(previous => ({ ...previous, password: t('registerFieldTooShort', { field: t('password'), min: PASSWORD_MIN }) }));
      formRef.current?.elements.namedItem('password')?.focus();
      return;
    }

    if (missingRequired.length > 0) {
      setError(t('pleaseAccept', { docs: missingRequired.map((d) => d.title).join(', ') }));
      return;
    }

    if (captcha.enabled && !captchaToken) {
      setError(t('captchaFirst'));
      return;
    }

    setLoading(true);

    try {
      const acceptDocIds = legal.documents.filter((d) => accepted[d.id]).map((d) => d.id);
      const res = await previewFetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName:  form.lastName || undefined,
          email: form.email,
          phone: form.phone,
          password: form.password,
          role: 'BUYER',
          referralCode: form.referralCode || undefined,
          acceptDocIds,
          captchaToken: captchaToken || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        let message = data.error || t('registerFailed');
        if (res.status === 409 && /email/i.test(data.error || '')) {
          message = t('registerEmailInUse');
          setFieldErrors(previous => ({ ...previous, email: message }));
        } else if (res.status === 409 && /nomor hp/i.test(data.error || '')) {
          message = t('registerPhoneInUse');
          setFieldErrors(previous => ({ ...previous, phone: message }));
        } else if (Array.isArray(data.details)) {
          message = t('registerCheckFields');
          const errors = {};
          for (const detail of data.details) {
            if (fieldLabels[detail.field]) errors[detail.field] = t('registerFieldInvalid', { field: fieldLabels[detail.field] });
          }
          setFieldErrors(previous => ({ ...previous, ...errors }));
        }
        setError(message);
        resetCaptcha(); // Turnstile tokens are single-use — get a fresh one for retry
        return;
      }

      const params = new URLSearchParams({ registered: 'true' });
      if (data?.verificationRequired) params.set('verify', '1');
      if (nextUrl) params.set('next', nextUrl);
      router.push(`/auth/login?${params.toString()}`);
    } catch {
      setError(t('serverError'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
    <AuthShell title={t('registerTitle')} subtitle={t('registerSubtitle')} wide>
      <div ref={errorRef} className={styles.authAlert} role="alert" tabIndex={-1} hidden={!error} style={!error ? { display: 'none' } : undefined}><span>{error}</span></div>

      <form ref={formRef} onSubmit={handleSubmit} onInvalid={handleInvalid} onChangeCapture={clearFieldError} className="reg-form notranslate" translate="no">
            {/* Identity */}
            <div className="reg-grid-2">
              <Field id="register-firstName" label={t('firstName')} error={fieldErrors.firstName} required Icon={User}>
                <input
                  {...fieldProps('firstName')}
                  type="text" className="form-input"
                  placeholder={t('firstNamePlaceholder')}
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  required minLength={1} maxLength={100}
                  autoComplete="given-name"
                />
              </Field>
              <Field id="register-lastName" label={t('lastName')} error={fieldErrors.lastName}>
                <input
                  {...fieldProps('lastName')}
                  type="text" className="form-input"
                  placeholder={t('lastNamePlaceholder')}
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  maxLength={100}
                  autoComplete="family-name"
                />
              </Field>
            </div>

            {/* Contact — side-by-side mirroring the Identity row */}
            <div className="reg-grid-2">
              <Field id="register-email" label={t('email')} error={fieldErrors.email} required Icon={Mail}>
                <input
                  {...fieldProps('email')}
                  type="email" className="form-input"
                  placeholder={t('emailPlaceholder')}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required autoComplete="email"
                />
                <Hint>{t('emailHint')}</Hint>
              </Field>
              <Field id="register-phone" label={t('phoneLabel')} error={fieldErrors.phone} required Icon={Phone}>
                <input
                  {...fieldProps('phone')}
                  type="tel" className="form-input"
                  placeholder="08123456789"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required autoComplete="tel"
                  minLength={8} maxLength={25}
                />
                <Hint>{t('phoneHint')}</Hint>
              </Field>
            </div>

            {/* Security */}
            <div className="reg-grid-2">
                <Field id="register-password" label={t('password')} error={fieldErrors.password} required Icon={KeyRound}>
                  <div className="reg-pwd-wrap">
                    <input
                      {...fieldProps('password')}
                      aria-invalid={!!fieldErrors.password || (form.password.length > 0 && !pwdLongEnough)}
                      aria-describedby="register-password-hint register-password-error"
                      type={showPwd ? 'text' : 'password'}
                      className="form-input"
                      placeholder={t('passwordPlaceholder')}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      required minLength={PASSWORD_MIN} maxLength={128}
                      autoComplete="new-password"
                      style={{ paddingRight: 36 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      className="reg-pwd-toggle"
                      aria-label={showPwd ? t('hidePassword') : t('showPassword')}
                    >
                      {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <PasswordMeter score={pwdScore} length={form.password.length} />
                </Field>
                <Field id="register-confirmPassword" label={t('confirmLabel')} error={fieldErrors.confirmPassword} required>
                  <div className="reg-pwd-wrap">
                    <input
                      {...fieldProps('confirmPassword')}
                      aria-invalid={!!fieldErrors.confirmPassword || pwdMismatch}
                      aria-describedby="register-confirm-hint register-confirmPassword-error"
                      type={showConfirm ? 'text' : 'password'}
                      className="form-input"
                      placeholder={t('confirmPlaceholder')}
                      value={form.confirmPassword}
                      onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                      required autoComplete="new-password"
                      style={{
                        paddingRight: 36,
                        borderColor: pwdMismatch ? 'var(--tw-red-300)' : pwdMatch && pwdLongEnough ? 'var(--tw-green-300)' : undefined,
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="reg-pwd-toggle"
                      aria-label={showConfirm ? t('hidePassword') : t('showPassword')}
                    >
                      {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <div id="register-confirm-hint" role="status" aria-live="polite" hidden={!form.confirmPassword.length} style={{ fontSize: 11, marginTop: 4, lineHeight: 1.4, color: pwdMismatch ? '#dc2626' : pwdLongEnough ? '#16a34a' : '#b45309' }}>
                    <span>{pwdMismatch ? t('passwordMismatch') : pwdMatch ? t(pwdLongEnough ? 'passwordMatch' : 'registerPasswordMatchShort') : ''}</span>
                  </div>
                </Field>
            </div>

            {/* ===== Legal agreements =====
                Two consolidated checkbox rows instead of one row per doc:
                  1. REQUIRED — bundles ToS + Privacy (or whatever kinds the
                     server lists in enforcedKinds). Submit disables when this
                     is unticked.
                  2. OPTIONAL — bundles the rest (Refund, FAQ). Acknowledging
                     creates audit rows but doesn't gate submit.
                Ticking either checkbox marks ALL the docs in that group as
                accepted; backend accepts an array of doc IDs either way. */}
            {legal.documents.length > 0 && (
              <LegalCheckboxes
                docs={legal.documents}
                enforcedKinds={legal.enforcedKinds}
                accepted={accepted}
                setAccepted={setAccepted}
              />
            )}

            {/* Cloudflare Turnstile CAPTCHA — only rendered when admin enabled it. */}
            {captcha.enabled && captcha.siteKey && (
              <div ref={captchaElRef} style={{ minHeight: 65 }} />
            )}

            <button
              type="submit"
              className={styles.authSubmit2}
              disabled={loading || !pwdLongEnough || !pwdMatch || missingRequired.length > 0 || (captcha.enabled && !captchaToken)}
              style={{ marginTop: 4 }}
            >
              <span>{loading ? t('loginProcessing') : t('registerCta')}</span>
              {!loading && <ArrowRight size={16} />}
            </button>

            {/* Reassurance row below the CTA — verifikasi flow + privacy hint */}
            <div className="reg-reassure">
              <ShieldCheck size={13} />
              <span>{t('reassurance')}</span>
            </div>

            <div className={styles.oauthBlock}>
              <div className={styles.oauthDivider}><span>{t('orDivider')}</span></div>
              <GoogleSignInButton
                text="signup_with"
                onSuccess={(user) => {
                  if (nextUrl) { router.push(nextUrl); return; }
                  router.push(user?.role === 'ADMIN' ? '/admin' : '/buyer');
                }}
                onError={(e) => setError(e?.message || t('googleRegisterFailed'))}
              />
            </div>

            <p className={styles.authAlt}>
              <span>{t('haveAccount')}{' '}</span>
              <Link href={nextUrl ? `/auth/login?next=${encodeURIComponent(nextUrl)}` : '/auth/login'}>{t('loginHere')}</Link>
            </p>
          </form>
    </AuthShell>

      <style jsx>{`
        .reg-form {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        /* Inputs fill their column: a bare .form-input kept its ~20-char width, so on a phone
           the fields stopped short and the password eye sat outside the box. */
        .reg-form :global(.form-input) { width: 100%; }
        .reg-grid-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }
        @media (max-width: 520px) {
          .reg-grid-2 { grid-template-columns: 1fr; }
        }
        .reg-pwd-wrap {
          position: relative;
        }
        .reg-pwd-toggle {
          position: absolute;
          right: 10px; top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: var(--text-tertiary);
          cursor: pointer;
          padding: 4px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .reg-pwd-toggle:hover {
          color: var(--accent-primary);
        }
        /* Legal block selectors use :global(...) because LegalCheckboxes is a
           separate child component — styled-jsx wouldn't otherwise scope
           classNames there. Without :global the rules below match nothing
           and the native <input type="checkbox"> stays unhidden. */
        :global(.reg-legal) {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 14px;
          background: var(--bg-primary);
          border: 1px solid var(--border-color);
          border-radius: 12px;
        }
        :global(.reg-legal-row) {
          display: flex;
          align-items: flex-start;
          /* Comfortable space between the checkbox glyph and its label
             text — easier to read at a glance and gives the box room to
             breathe at the tick animation. */
          gap: 14px;
          font-size: 13px;
          color: var(--text-secondary);
          cursor: pointer;
          line-height: 1.55;
          user-select: none;
          position: relative;
        }
        /* Custom checkbox: hide the native control, render our own square
           that fills with teal + a check glyph on tick. Smoother than the
           OS default and matches the rest of the brand colors. */
        :global(.reg-legal-row input) {
          position: absolute;
          opacity: 0;
          pointer-events: none;
          width: 0;
          height: 0;
        }
        :global(.reg-legal-box) {
          flex-shrink: 0;
          width: 20px;
          height: 20px;
          border: 1.5px solid var(--border-color-hover);
          border-radius: 6px;
          background: var(--bg-card);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-top: 1px;
          transition: background 150ms ease, border-color 150ms ease, transform 120ms ease;
        }
        :global(.reg-legal-row:hover .reg-legal-box) {
          border-color: var(--accent-primary);
        }
        :global(.reg-legal-row input:checked + .reg-legal-box) {
          background: var(--accent-primary);
          border-color: var(--accent-primary);
        }
        :global(.reg-legal-row input:focus-visible + .reg-legal-box) {
          box-shadow: 0 0 0 3px rgba(13,148,136,0.18);
        }
        :global(.reg-legal-check) {
          opacity: 0;
          transform: scale(0.5);
          color: var(--text-inverse);
          transition: opacity 120ms ease, transform 150ms ease;
        }
        :global(.reg-legal-row input:checked + .reg-legal-box .reg-legal-check) {
          opacity: 1;
          transform: scale(1);
        }
        :global(.reg-legal-link) {
          color: var(--accent-primary);
          font-weight: 600;
          text-decoration: none;
        }
        :global(.reg-legal-link:hover) { text-decoration: underline; }
        :global(.reg-legal-req) {
          color: var(--tw-red-600);
          margin-left: 2px;
          font-weight: 700;
        }
        .reg-reassure {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          justify-content: center;
          font-size: 11px;
          color: var(--text-tertiary);
          margin-top: 8px;
        }
      `}</style>
    </>
  );
}

/* ---------- Composable bits ---------- */

function Field({ id, label, error, required, Icon, children }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} style={{
          display: 'flex', alignItems: 'center', gap: 5,
          fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)',
          marginBottom: 5,
        }}>
          {Icon && <Icon size={13} color="#0d9488" strokeWidth={2.2} />}
          <span>{label}</span>
          {required && <span style={{ color: 'var(--tw-red-600)' }}>*</span>}
        </label>
      )}
      {children}
      <div id={`${id}-error`} role="alert" hidden={!error} style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}><span>{error || ''}</span></div>
    </div>
  );
}

function Hint({ children, color }) {
  return (
    <div style={{
      fontSize: 11,
      color: color || 'var(--text-tertiary)',
      marginTop: 4,
      lineHeight: 1.4,
    }}>{children}</div>
  );
}

/**
 * Two consolidated checkbox rows. Required docs (kinds listed in
 * `enforcedKinds`) go in row 1 — ticking marks ALL required docs accepted.
 * Optional docs go in row 2 — ticking marks them all. Each row renders the
 * doc titles as comma-separated links pointing to /legal/[slug] for inline
 * reading without leaving the form.
 */
function LegalCheckboxes({ docs, enforcedKinds, accepted, setAccepted }) {
  const t = useTranslations('auth');
  const required = docs.filter((d) => enforcedKinds.includes(d.kind));
  const optional = docs.filter((d) => !enforcedKinds.includes(d.kind));

  // A group is "checked" when every doc in it has been ticked. Clicking the
  // master checkbox flips every doc id in the group at once.
  const requiredAllChecked = required.length > 0 && required.every((d) => accepted[d.id]);
  const optionalAllChecked = optional.length > 0 && optional.every((d) => accepted[d.id]);

  function toggleGroup(group, nowOn) {
    setAccepted((prev) => {
      const next = { ...prev };
      group.forEach((d) => { next[d.id] = nowOn; });
      return next;
    });
  }

  return (
    <div className="reg-legal">
      {required.length > 0 && (
        <label className="reg-legal-row">
          <input
            type="checkbox"
            checked={requiredAllChecked}
            onChange={(e) => toggleGroup(required, e.target.checked)}
          />
          <span className="reg-legal-box" aria-hidden="true">
            <svg className="reg-legal-check" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <span>
            <span>{t('legalAgree')}{' '}</span>
            <DocLinks docs={required} />
            <span className="reg-legal-req">*</span>
          </span>
        </label>
      )}
      {optional.length > 0 && (
        <label className="reg-legal-row">
          <input
            type="checkbox"
            checked={optionalAllChecked}
            onChange={(e) => toggleGroup(optional, e.target.checked)}
          />
          <span className="reg-legal-box" aria-hidden="true">
            <svg className="reg-legal-check" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <span>
            <span>{t('legalAlsoRead')}{' '}</span>
            <DocLinks docs={optional} />
          </span>
        </label>
      )}
    </div>
  );
}

function DocLinks({ docs }) {
  const t = useTranslations('auth');
  return docs.map((d, i) => (
    <span key={d.id}>
      <Link href={`/legal/${d.slug}`} target="_blank" className="reg-legal-link">
        {d.title}
      </Link>
      <span>{i < docs.length - 2 ? ', ' : i === docs.length - 2 ? ` ${t('legalAnd')} ` : ''}</span>
    </span>
  ));
}

function PasswordMeter({ score, length }) {
  const t = useTranslations('auth');
  const colors = ['#dc2626', '#f59e0b', '#facc15', '#84cc16', '#16a34a'];
  const labels = [t('pwdVeryWeak'), t('pwdWeak'), t('pwdFair'), t('pwdGood'), t('pwdStrong')];
  const short = length < PASSWORD_MIN;
  const i = short ? 0 : Math.max(0, Math.min(score, 4));
  const lengthHint = !length ? t('registerPasswordMin', { min: PASSWORD_MIN })
    : short ? t('registerPasswordShort', { length, min: PASSWORD_MIN, remaining: PASSWORD_MIN - length })
    : t('registerPasswordReady', { length });
  return (
    <div data-password-meter style={{ marginTop: 6 }}>
      <div hidden={!length} style={{
        display: length ? 'flex' : 'none', gap: 3,
      }}>
        {[0, 1, 2, 3, 4].map((slot) => (
          <div
            key={slot}
            style={{
              flex: 1, height: 3, borderRadius: 999,
              background: slot <= i ? colors[i] : 'var(--border-color)',
              transition: 'background 150ms ease',
            }}
          />
        ))}
      </div>
      <div id="register-password-hint" role="status" aria-live="polite" style={{ fontSize: 12, color: !length ? 'var(--text-tertiary)' : colors[i], marginTop: 4, fontWeight: 600 }}>
        <span>{lengthHint}</span>
      </div>
      <div hidden={short} style={{ fontSize: 10, color: colors[i], marginTop: 3 }}><span>{t('registerPasswordStrength', { strength: labels[i] })}</span></div>
    </div>
  );
}

/** Tally character classes — quick heuristic, not a security audit. */
function scorePassword(pwd) {
  if (!pwd) return -1;
  let s = 0;
  if (pwd.length >= 8) s++;
  if (pwd.length >= 12) s++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) s++;
  if (/[0-9]/.test(pwd)) s++;
  if (/[^A-Za-z0-9]/.test(pwd)) s++;
  return Math.min(s, 4);
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        minHeight: '100vh', background: 'var(--bg-primary)',
      }}>
        <div className="spinner" />
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
