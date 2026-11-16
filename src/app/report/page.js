'use client';
import { previewFetch } from '@/preview/api.mjs';


import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Upload, Check, AlertTriangle, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';

const API_BASE = '';

// Labels live in i18n ns `reportPage` as cat_<CODE> / tgt_<CODE>.
const CATEGORY_CODES = ['SPAM', 'MALWARE', 'PHISHING', 'COPYRIGHT_DMCA', 'FRAUD', 'NETWORK_ABUSE', 'CSAM', 'OTHER'];
const TARGET_CODES = ['USER', 'VPS', 'PACKAGE', 'IP', 'OTHER'];

export default function ReportPage() {
  const t = useTranslations('reportPage');
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState({
    category: 'SPAM', targetType: 'IP', targetUrl: '', targetId: '',
    subject: '', description: '', reporterName: '', reporterEmail: '', reporterPhone: '',
    evidenceUrls: '',
    dmcaCopyrightOwner: '', dmcaWorkDescription: '', dmcaSignature: '', dmcaSworn: false,
  });
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    previewFetch(`${API_BASE}/api/abuse/info`).then((r) => r.json()).then(setInfo).catch(() => setInfo({ intakeEnabled: true, categories: CATEGORY_CODES, targetTypes: TARGET_CODES, dmca: {} }));
    // Pre-select category from ?category= (e.g. DMCA footer link).
    try {
      const cat = new URLSearchParams(window.location.search).get('category');
      if (cat && CATEGORY_CODES.includes(cat)) setForm((f) => ({ ...f, category: cat }));
    } catch { /* ignore */ }
  }, []);

  const isDmca = form.category === 'COPYRIGHT_DMCA';

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (isDmca && !form.dmcaSworn) {
      setError(t('dmcaSwornRequired'));
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('targetType', form.targetType);
      fd.append('targetUrl', form.targetUrl);
      if (form.targetId) fd.append('targetId', form.targetId);
      fd.append('subject', form.subject);
      fd.append('description', form.description);
      fd.append('reporterName', form.reporterName);
      fd.append('reporterEmail', form.reporterEmail);
      if (form.reporterPhone) fd.append('reporterPhone', form.reporterPhone);
      const urls = form.evidenceUrls.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
      fd.append('evidenceUrls', JSON.stringify(urls));
      if (isDmca) {
        fd.append('dmcaCopyrightOwner', form.dmcaCopyrightOwner);
        fd.append('dmcaWorkDescription', form.dmcaWorkDescription);
        fd.append('dmcaSignature', form.dmcaSignature);
        fd.append('dmcaSwornStatement', 'true');
      }
      for (const f of files) fd.append('files', f);

      const res = await previewFetch(`${API_BASE}/api/abuse/reports`, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data.error || t('sendFailed')); return; }
      setResult(data);
    } catch {
      setError(t('connFailed'));
    } finally { setSubmitting(false); }
  }

  if (info && info.intakeEnabled === false) {
    return (
      <div style={{ maxWidth: 640, margin: '60px auto', padding: '0 20px', textAlign: 'center' }}>
        <ShieldAlert size={40} color="#dc2626" />
        <h1 style={{ fontSize: 22 }}>{t('disabledTitle')}</h1>
        {info.contactEmail && <p>{t.rich('disabledContact', { email: info.contactEmail, a: (c) => <a href={`mailto:${info.contactEmail}`} style={{ color: '#6366f1' }}>{c}</a> })}</p>}
        <Link href="/" style={{ color: '#6366f1' }}>{t('home')}</Link>
      </div>
    );
  }

  if (result) {
    return (
      <div style={{ maxWidth: 620, margin: '60px auto', padding: '0 20px', textAlign: 'center' }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--tw-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
          <Check size={28} color="#16a34a" />
        </div>
        <h1 style={{ fontSize: 24, margin: '0 0 8px' }}>{t('receivedTitle')}</h1>
        <p style={{ color: 'var(--text-tertiary)' }}>{t('receivedDesc')}</p>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '12px 18px', margin: '16px 0' }}>
          <code style={{ fontSize: 20, fontWeight: 700, letterSpacing: 1 }}>{result.referenceCode}</code>
          <button onClick={() => { navigator.clipboard.writeText(result.referenceCode); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
            style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#6366f1' }}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
        <div>
          <Link href={`/report/status?ref=${result.referenceCode}`} style={{ color: '#6366f1' }}>{t('checkStatus')}</Link>
        </div>
        <div style={{ marginTop: 12 }}>
          <Link href="/" style={{ color: '#94a3b8', fontSize: 13 }}>{t('home')}</Link>
        </div>
      </div>
    );
  }

  const inputStyle = { width: '100%', padding: '9px 12px', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, marginTop: 4 };
  const labelStyle = { fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' };

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px' }}>
      <Link href="/" style={{ color: '#6366f1', fontSize: 13 }}>{t('home')}</Link>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '14px 0 6px' }}>
        <ShieldAlert size={26} color="#dc2626" />
        <h1 style={{ margin: 0, fontSize: 26 }}>{t('title')}</h1>
      </div>
      <p style={{ color: 'var(--text-tertiary)', marginTop: 0 }}>
        {t.rich('intro', { a: (c) => <Link href="/report/status" style={{ color: '#6366f1' }}>{c}</Link> })}
      </p>

      {error && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', color: 'var(--tw-red-700)', padding: 12, borderRadius: 8, marginBottom: 16 }}>
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      <form onSubmit={submit} style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, boxShadow: '0 2px 12px rgba(0,0,0,.04)' }}>
        <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14, marginBottom: 14 }}>
          <div>
            <label style={labelStyle}>{t('category')}</label>
            <select style={inputStyle} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {(info?.categories || CATEGORY_CODES).map((c) => <option key={c} value={c}>{CATEGORY_CODES.includes(c) ? t(`cat_${c}`) : c}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>{t('targetType')}</label>
            <select style={inputStyle} value={form.targetType} onChange={(e) => setForm({ ...form, targetType: e.target.value })}>
              {(info?.targetTypes || TARGET_CODES).map((ty) => <option key={ty} value={ty}>{TARGET_CODES.includes(ty) ? t(`tgt_${ty}`) : ty}</option>)}
            </select>
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>{t('target')}</label>
          <input style={inputStyle} value={form.targetUrl} onChange={(e) => setForm({ ...form, targetUrl: e.target.value })}
            placeholder={t('targetPh')} />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>{t('subject')}</label>
          <input style={inputStyle} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}
            required maxLength={200} placeholder={t('subjectPh')} />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>{t('description')}</label>
          <textarea style={{ ...inputStyle, minHeight: 120, resize: 'vertical' }} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} required maxLength={5000}
            placeholder={t('descriptionPh')} />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>{t('evidenceLinks')}</label>
          <textarea style={{ ...inputStyle, minHeight: 60, resize: 'vertical' }} value={form.evidenceUrls}
            onChange={(e) => setForm({ ...form, evidenceUrls: e.target.value })}
            placeholder="https://pastebin.com/…" />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}><Upload size={13} style={{ verticalAlign: -2 }} /> {t('attachments')}</label>
          <input type="file" multiple accept="image/*,application/pdf,text/plain"
            onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 6))}
            style={{ ...inputStyle, padding: 8 }} />
        </div>

        {/* DMCA-specific section */}
        {isDmca && (
          <div style={{ background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 10, padding: 16, marginBottom: 14 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 15, color: 'var(--tw-amber-800)' }}>{t('dmcaTitle')}</h3>
            {info?.dmca?.agentName && (
              <p style={{ fontSize: 12, color: 'var(--tw-amber-900)', marginTop: 0 }}>
                DMCA Agent: {info.dmca.agentName}{info.dmca.agentEmail ? ` · ${info.dmca.agentEmail}` : ''}
              </p>
            )}
            <div style={{ marginBottom: 10 }}>
              <label style={labelStyle}>{t('dmcaOwner')}</label>
              <input style={inputStyle} value={form.dmcaCopyrightOwner} onChange={(e) => setForm({ ...form, dmcaCopyrightOwner: e.target.value })}
                placeholder={t('dmcaOwnerPh')} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={labelStyle}>{t('dmcaWork')}</label>
              <textarea style={{ ...inputStyle, minHeight: 70, resize: 'vertical' }} value={form.dmcaWorkDescription}
                onChange={(e) => setForm({ ...form, dmcaWorkDescription: e.target.value })}
                placeholder={t('dmcaWorkPh')} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={labelStyle}>{t('dmcaSignature')}</label>
              <input style={inputStyle} value={form.dmcaSignature} onChange={(e) => setForm({ ...form, dmcaSignature: e.target.value })}
                placeholder={t('dmcaSignaturePh')} />
            </div>
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12, color: 'var(--tw-amber-900)', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.dmcaSworn} onChange={(e) => setForm({ ...form, dmcaSworn: e.target.checked })} style={{ marginTop: 3 }} />
              <span>
                {t('dmcaSworn')}
              </span>
            </label>
          </div>
        )}

        {/* Reporter info */}
        <div style={{ borderTop: '1px solid var(--bg-secondary)', paddingTop: 14, marginBottom: 14 }}>
          <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
            <div>
              <label style={labelStyle}>{t('yourName')}</label>
              <input style={inputStyle} value={form.reporterName} onChange={(e) => setForm({ ...form, reporterName: e.target.value })}
                required placeholder={t('yourNamePh')} />
            </div>
            <div>
              <label style={labelStyle}>{t('yourEmail')}</label>
              <input type="email" style={inputStyle} value={form.reporterEmail} onChange={(e) => setForm({ ...form, reporterEmail: e.target.value })}
                required placeholder={t('yourEmailPh')} />
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            <label style={labelStyle}>{t('phone')}</label>
            <input style={inputStyle} value={form.reporterPhone} onChange={(e) => setForm({ ...form, reporterPhone: e.target.value })} placeholder="+62…" />
          </div>
        </div>

        <button type="submit" disabled={submitting}
          style={{ width: '100%', background: submitting ? 'var(--border-color-hover)' : '#dc2626', color: 'var(--text-inverse)', border: 'none', borderRadius: 8, padding: '12px', fontWeight: 600, cursor: submitting ? 'not-allowed' : 'pointer' }}>
          {submitting ? t('sending') : t('submit')}
        </button>
      </form>
    </div>
  );
}
