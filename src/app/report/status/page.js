'use client';
import { previewFetch } from '@/preview/api.mjs';


import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';

const API_BASE = '';

// Labels live in i18n ns `reportPage` as st_<STATUS>.
const STATUS_LABELS = {
  NEW: { color: 'var(--tw-yellow-700)', bg: 'var(--tw-yellow-100)' },
  INVESTIGATING: { color: 'var(--tw-blue-700)', bg: 'var(--tw-blue-100)' },
  ACTION_TAKEN: { color: 'var(--tw-green-700)', bg: 'var(--tw-green-100)' },
  DISMISSED: { color: '#64748b', bg: 'var(--tw-slate-100)' },
  INVALID: { color: 'var(--tw-red-700)', bg: 'var(--tw-red-100)' },
};
const CATEGORY_CODES = ['SPAM', 'MALWARE', 'PHISHING', 'COPYRIGHT_DMCA', 'FRAUD', 'NETWORK_ABUSE', 'CSAM', 'OTHER'];

function StatusBody() {
  const t = useTranslations('reportPage');
  const sp = useSearchParams();
  const [ref, setRef] = useState(sp.get('ref') || '');
  const [email, setEmail] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function check(e) {
    e?.preventDefault();
    setError(''); setReport(null); setLoading(true);
    try {
      const res = await previewFetch(`${API_BASE}/api/abuse/reports/status?ref=${encodeURIComponent(ref)}&email=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (!res.ok) { setError(data.error || t('stNotFound')); return; }
      setReport(data.report);
    } catch { setError(t('stConnFailed')); }
    finally { setLoading(false); }
  }

  const stKey = report ? (STATUS_LABELS[report.status] ? report.status : 'NEW') : null;
  const st = stKey ? STATUS_LABELS[stKey] : null;

  return (
    <div style={{ maxWidth: 560, margin: '50px auto', padding: '0 20px' }}>
      <Link href="/report" style={{ color: '#6366f1', fontSize: 13 }}>{t('stNewReport')}</Link>
      <h1 style={{ fontSize: 24, margin: '14px 0 6px' }}>{t('stTitle')}</h1>
      <p style={{ color: 'var(--text-tertiary)', marginTop: 0 }}>{t('stIntro')}</p>

      <form onSubmit={check} style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 20, boxShadow: '0 2px 12px rgba(0,0,0,.04)' }}>
        <label style={{ fontSize: 13, fontWeight: 600 }}>{t('stRef')}</label>
        <input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="ABS-260610-XXXX" required
          style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border-color)', borderRadius: 8, marginTop: 4, marginBottom: 12, fontFamily: 'monospace' }} />
        <label style={{ fontSize: 13, fontWeight: 600 }}>{t('stEmail')}</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('yourEmailPh')} required
          style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border-color)', borderRadius: 8, marginTop: 4, marginBottom: 16 }} />
        <button type="submit" disabled={loading}
          style={{ width: '100%', background: '#6366f1', color: 'var(--text-inverse)', border: 'none', borderRadius: 8, padding: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Search size={16} /> {loading ? t('stSearching') : t('stCheck')}
        </button>
      </form>

      {error && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', color: 'var(--tw-red-700)', padding: 12, borderRadius: 8, marginTop: 16 }}>
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      {report && (
        <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 20, boxShadow: '0 2px 12px rgba(0,0,0,.04)', marginTop: 16 }}>
          <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{t('stCode')}</div>
          <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'monospace' }}>{report.referenceCode}</div>
          <div style={{ marginTop: 12, marginBottom: 4, fontSize: 13, color: 'var(--text-tertiary)' }}>{t('stStatus')}</div>
          <span style={{ display: 'inline-block', background: st.bg, color: st.color, fontWeight: 700, padding: '4px 12px', borderRadius: 999, fontSize: 13 }}>{t(`st_${stKey}`)}</span>
          <div style={{ marginTop: 14, fontSize: 14 }}>
            <div style={{ overflowWrap: 'anywhere' }}><strong>{t('stSubject')}</strong> {report.subject}</div>
            <div style={{ marginTop: 4 }}><strong>{t('stCategory')}</strong> {CATEGORY_CODES.includes(report.category) ? t(`cat_${report.category}`) : report.category}</div>
            <div style={{ marginTop: 4, color: 'var(--text-tertiary)' }}>{t('stReported', { date: new Date(report.createdAt).toLocaleString('id-ID') })}</div>
            {report.resolvedAt && <div style={{ color: 'var(--text-tertiary)' }}>{t('stResolved', { date: new Date(report.resolvedAt).toLocaleString('id-ID') })}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReportStatusPage() {
  const t = useTranslations('reportPage');
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>{t('loading')}</div>}>
      <StatusBody />
    </Suspense>
  );
}
