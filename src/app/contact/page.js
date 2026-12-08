'use client';

/**
 * Public /contact page. Two-column layout: contact info on the left
 * (email, phone, address, hours, social), form on the right. Form POSTs to
 * /api/public/contact which emails the admin inbox + sends an auto-ack to
 * the submitter. Honeypot field hidden via CSS catches naive spam bots.
 */

import { Children, cloneElement, isValidElement, useId, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useBranding } from '../components/BrandingContext';
import { getContact, telHref } from '../lib/siteContent';
import {
  Mail, Phone, MapPin, Clock, Send, MessageSquare, CheckCircle2, AlertCircle,
  Building2, Globe, Shield, HeartHandshake,
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

// Labels live in i18n ns `contactPage` (labelKey).
const CATEGORIES = [
  { value: 'general',     labelKey: 'catGeneral' },
  { value: 'sales',       labelKey: 'catSales' },
  { value: 'support',     labelKey: 'catSupport' },
  { value: 'partnership', labelKey: 'catPartnership' },
  { value: 'abuse',       labelKey: 'catAbuse' },
  { value: 'other',       labelKey: 'catOther' },
];

export default function ContactPage() {
  const t = useTranslations('contactPage');
  // Same email / phone / address as the footer and /about (site settings), never a second copy.
  const contact = getContact(useBranding());
  const [form, setForm] = useState({
    name: '', email: '', subject: '', category: 'general', message: '',
    // Honeypot — bots fill every input; humans don't see this.
    website: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null); // { ok: true } | { error: '...' }

  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult({ error: data.error || t('sendFailed') });
      } else {
        setResult({ ok: true });
        setForm((f) => ({ ...f, subject: '', message: '', category: 'general' }));
      }
    } catch (e) {
      setResult({ error: t('connFailed') });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flush-x-sm" style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px' }}>
      <style jsx>{`
        .contact-grid {
          display: grid;
          grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
          gap: 28px;
          align-items: start;
        }
        @media (max-width: 900px) {
          .contact-grid { grid-template-columns: 1fr; }
        }
        /* Honeypot — invisible to humans, irresistible to dumb bots. */
        .hp {
          position: absolute;
          left: -9999px;
          top: -9999px;
          width: 1px; height: 1px;
          opacity: 0;
          pointer-events: none;
        }
        .field-input {
          width: 100%;
          padding: 10px 12px;
          background: var(--bg-primary);
          border: 1px solid var(--border-color);
          border-radius: 8px;
          font-size: 14px;
          color: var(--text-primary);
          outline: none;
          transition: all 150ms ease;
          font-family: inherit;
          box-sizing: border-box;
        }
        .field-input:focus {
          background: var(--bg-card);
          border-color: var(--accent-primary);
          box-shadow: 0 0 0 3px rgba(13,148,136,0.1);
        }
        textarea.field-input {
          resize: vertical;
          min-height: 140px;
          line-height: 1.5;
        }
      `}</style>

      {/* Hero */}
      <section style={{ marginBottom: 28 }}>
        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
          {t('title')}
        </h1>
        <p style={{ margin: '8px 0 0', fontSize: 15, color: 'var(--text-muted-strong)', maxWidth: 720, lineHeight: 1.6 }}>
          {t('intro')}
        </p>
      </section>

      <div className="contact-grid">
        {/* ===== Left: contact info ===== */}
        <aside>
          {/* Primary contact card */}
          <div style={cardStyle}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-link)', letterSpacing: 0.6, marginBottom: 12 }}>
              {t('directContact')}
            </div>
            <InfoRow Icon={Mail} label={t('email')} value={contact.email} href={`mailto:${contact.email}`} />
            <InfoRow Icon={Phone} label={t('phone')} value={contact.phone} href={telHref(contact.phone)} />
            <InfoRow Icon={MapPin} label={t('address')} value={contact.address} />
            <InfoRow
              Icon={Clock}
              label={t('hours')}
              value={<>
                {t('hoursValue')}<br />
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('weekend')}</span>
              </>}
            />
            <Link href="/about" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4, fontSize: 13, fontWeight: 600, color: 'var(--accent-link)', textDecoration: 'none' }}>
              <Building2 size={14} /> {t('aboutLink')}
            </Link>
          </div>

          {/* Quick-help cards */}
          <div style={{ marginTop: 16, display: 'grid', gap: 12 }}>
            <QuickCard
              Icon={Building2}
              title={t('sellerTitle')}
              body={t('sellerBody')}
              cta={{ href: '/auth/register', label: t('sellerCta') }}
            />
            <QuickCard
              Icon={Globe}
              title={t('statusTitle')}
              body={t('statusBody')}
              cta={{ href: '/status', label: t('statusCta') }}
            />
            <QuickCard
              Icon={Shield}
              title={t('abuseTitle')}
              body={t('abuseBody')}
            />
          </div>
        </aside>

        {/* ===== Right: contact form ===== */}
        <section>
          <div style={{ ...cardStyle, padding: 'clamp(16px, 5vw, 24px)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
              <MessageSquare size={20} color="#0d9488" />
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
                {t('sendMessage')}
              </h2>
            </div>

            {/* Success / error banners — replace inline after submit. We render
                the form regardless so the user can send another message
                without a page reload. */}
            {result?.ok && (
              <div style={{
                background: 'var(--tw-green-50)', border: '1px solid var(--tw-green-300)',
                borderRadius: 10, padding: 14, marginBottom: 16,
                color: 'var(--tw-green-800)', fontSize: 13,
                display: 'flex', alignItems: 'flex-start', gap: 10,
              }}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>{t('sentTitle')}</strong><br />
                  {t('sentBody', { email: form.email || t('yourEmail') })}
                </div>
              </div>
            )}
            {result?.error && (
              <div style={{
                background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)',
                borderRadius: 10, padding: 14, marginBottom: 16,
                color: 'var(--tw-red-800)', fontSize: 13,
                display: 'flex', alignItems: 'flex-start', gap: 10,
              }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>{result.error}</div>
              </div>
            )}

            <form onSubmit={submit}>
              {/* Honeypot — must come BEFORE the real fields so a bot's
                  field-traversal autofiller hits it first. */}
              <div className="hp" aria-hidden="true">
                <label>
                  Website (jangan diisi):
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                  />
                </label>
              </div>

              <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                <Field label={t('fullName')} required>
                  <input
                    className="field-input"
                    type="text" required maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="John Doe"
                    autoComplete="name"
                  />
                </Field>
                <Field label={t('email')} required>
                  <input
                    className="field-input"
                    type="email" required maxLength={200}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder={t('emailPh')}
                    autoComplete="email"
                  />
                </Field>
              </div>

              <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, marginTop: 12 }}>
                <Field label={t('category')}>
                  <select
                    className="field-input"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{t(c.labelKey)}</option>
                    ))}
                  </select>
                </Field>
                <Field label={t('subject')}>
                  <input
                    className="field-input"
                    type="text" maxLength={200}
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder={t('subjectPh')}
                  />
                </Field>
              </div>

              <div style={{ marginTop: 12 }}>
                <Field label={t('message')} required>
                  <textarea
                    className="field-input"
                    required maxLength={4000}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder={t('messagePh')}
                    rows={6}
                  />
                  <div style={{
                    textAlign: 'right', fontSize: 11, color: 'var(--text-muted-strong)',
                    marginTop: 4,
                  }}>{form.message.length}/4000</div>
                </Field>
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  marginTop: 6,
                  background: submitting ? 'var(--border-color-hover)' : 'var(--accent-primary)',
                  color: 'var(--text-inverse)',
                  border: 'none',
                  borderRadius: 8,
                  padding: '12px 20px',
                  fontSize: 14, fontWeight: 600,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  boxShadow: submitting ? 'none' : '0 2px 6px rgba(13,148,136,0.3)',
                  transition: 'all 150ms ease',
                }}
              >
                <Send size={16} />
                {submitting ? t('sending') : t('send')}
              </button>

              <p style={{ fontSize: 11, color: 'var(--text-muted-strong)', margin: '14px 0 0', lineHeight: 1.5 }}>
                {t.rich('consent', {
                  a: (c) => <Link href="/legal/privacy" style={{ color: 'var(--accent-link)', textDecoration: 'underline' }}>{c}</Link>,
                })}
              </p>
            </form>
          </div>

          {/* SLA reminder strip — extra reassurance below the form. */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)',
            borderRadius: 10, padding: '12px 14px',
            marginTop: 14,
            fontSize: 13, color: 'var(--tint-accent-fg-strong)',
          }}>
            <HeartHandshake size={18} color="#0d9488" style={{ flexShrink: 0 }} />
            <span>
              {t('activeCustomer')}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

const cardStyle = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
  borderRadius: 12,
  padding: 20,
  boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
};

function InfoRow({ Icon, label, value, href }) {
  const inner = (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '10px 0', borderBottom: '1px dashed var(--bg-secondary)' }}>
      <div style={{
        width: 36, height: 36, borderRadius: 8,
        background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg-soft)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <Icon size={16} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</div>
        <div style={{ fontSize: 13, color: 'var(--text-primary)', marginTop: 2, lineHeight: 1.5, wordBreak: 'break-word' }}>{value}</div>
      </div>
    </div>
  );
  return href ? (
    <a href={href} style={{ textDecoration: 'none', display: 'block', color: 'inherit' }}>{inner}</a>
  ) : inner;
}

function QuickCard({ Icon, title, body, cta }) {
  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg-soft)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Icon size={16} />
        </div>
        <strong style={{ fontSize: 13, color: 'var(--text-primary)' }}>{title}</strong>
      </div>
      <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>{body}</p>
      {cta && (
        <Link href={cta.href} style={{
          display: 'inline-block', marginTop: 10,
          fontSize: 12, fontWeight: 600,
          color: 'var(--accent-link)', textDecoration: 'none',
        }}>
          {cta.label}
        </Link>
      )}
    </div>
  );
}

function Field({ label, required, children }) {
  const generatedId = useId();
  const controls = ['input', 'select', 'textarea'];
  const control = Children.toArray(children).find(child => isValidElement(child) && controls.includes(child.type));
  const id = control?.props.id || generatedId;
  return (
    <div>
      <label htmlFor={id} style={{
        display: 'block',
        fontSize: 12, fontWeight: 600,
        color: 'var(--text-muted-strong)', marginBottom: 6,
      }}>
        {label} {required && <span style={{ color: 'var(--tw-red-600)' }}>*</span>}
      </label>
      {Children.map(children, child => isValidElement(child) && controls.includes(child.type) ? cloneElement(child, { id }) : child)}
    </div>
  );
}
