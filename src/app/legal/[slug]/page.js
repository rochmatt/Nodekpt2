
import { previewFetch } from '@/preview/api.mjs';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import LegalContent from './LegalContent';

const API_BASE = '';

// Friendly icons + accent colours per known doc kind. Anything else (custom
// docs admin publishes) falls back to a neutral file icon.
// Labels come from i18n ns `legalPage` as kind_<KIND>.
const KIND_META = {
  TOS:    { accent: '#0d9488' },
  REFUND: { accent: 'var(--tw-red-600)' },
  PRIVACY:{ accent: '#6366f1' },
  OTHER:  { accent: 'var(--tw-slate-600)' },
};

async function fetchDoc(slug, version) {
  try {
    const qs = version ? `?version=${encodeURIComponent(version)}` : '';
    const res = await previewFetch(`${API_BASE}/api/legal/by-slug/${encodeURIComponent(slug)}${qs}`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.document || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params, searchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const doc = await fetchDoc(slug, sp?.version);
  const t = await getTranslations('legalPage');
  return {
    title: doc ? doc.title : t('notFoundTitle'),
    description: doc
      ? t('metaDesc', { title: doc.title, version: doc.version, summary: doc.changeSummary || '' }).trim()
      : t('notFoundMetaDesc'),
    robots: { index: !!doc, follow: !!doc },
  };
}

function formatDate(d, locale) {
  if (!d) return null;
  return new Date(d).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

export default async function LegalSlugPage({ params, searchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const doc = await fetchDoc(slug, sp?.version);
  const t = await getTranslations('legalPage');
  const locale = await getLocale();

  if (!doc) {
    return (
      <div style={{ maxWidth: 760, margin: '60px auto', padding: '0 20px', textAlign: 'center' }}>
        <h1 style={{ fontSize: 22, marginBottom: 12 }}>{t('notFoundTitle')}</h1>
        <p style={{ color: 'var(--text-tertiary)', overflowWrap: 'anywhere' }}>
          {t.rich('notPublished', { slug, c: (ch) => <code style={{ background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: 4 }}>{ch}</code> })}
        </p>
        <Link href="/" style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
          {t('backHome')}
        </Link>
      </div>
    );
  }

  const kind = KIND_META[doc.kind] ? doc.kind : 'OTHER';
  const meta = { ...KIND_META[kind], label: t(`kind_${kind}`) };
  const published = formatDate(doc.publishedAt, locale);
  const effective = formatDate(doc.effectiveAt, locale);

  return (
    <div className="flush-x-sm" style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px 60px' }}>
      {/* Breadcrumb */}
      <nav style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Link href="/" style={{ color: 'var(--text-tertiary)', textDecoration: 'none' }}>{t('home')}</Link>
        <span>›</span>
        <span style={{ color: 'var(--text-muted-strong)', fontWeight: 500 }}>{meta.label}</span>
        <span>›</span>
        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{doc.title}</span>
      </nav>

      {/* Hero header card */}
      <header style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 16,
        padding: 'clamp(18px, 5vw, 24px) clamp(18px, 6vw, 28px)',
        marginBottom: 24,
        boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Accent stripe */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: 3,
          background: `linear-gradient(90deg, ${meta.accent}, ${meta.accent}99)`,
        }} />
        <div style={{
          fontSize: 11, fontWeight: 700, letterSpacing: 0.6,
          color: meta.accent, textTransform: 'uppercase',
          marginBottom: 6,
        }}>
          {meta.label}
        </div>
        <h1 style={{
          margin: 0, fontSize: 'clamp(1.5rem, 5vw, 1.875rem)', fontWeight: 800,
          color: 'var(--text-primary)', letterSpacing: '-0.02em', overflowWrap: 'anywhere',
        }}>{doc.title}</h1>

        <div style={{
          marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 14,
          fontSize: 13, color: 'var(--text-muted-strong)',
        }}>
          <Meta label={t('version')} value={doc.version} />
          {published && <Meta label={t('effectiveSince')} value={published} />}
          {effective && <Meta label={t('effective')} value={effective} />}
        </div>

        {doc.changeSummary && (
          <div style={{
            marginTop: 14,
            background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)',
            borderRadius: 10, padding: '10px 14px',
            fontSize: 13, color: 'var(--tint-accent-fg-strong)',
          }}>
            <strong style={{ marginRight: 6 }}>{t('changeSummary')}</strong>
            {doc.changeSummary}
          </div>
        )}
      </header>

      {/* Body + TOC */}
      <LegalContent body={doc.body} />

      {/* Footer link strip — quick paths between sister legal docs */}
      <footer style={{
        marginTop: 36,
        padding: '20px 24px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 12,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 14,
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>
          {t('otherDocs')}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <FooterLink slug={slug} target="faq" label="FAQ" />
          <FooterLink slug={slug} target="tos" label={t('tos')} />
          <FooterLink slug={slug} target="refund-policy" label={t('refundPolicy')} />
          <FooterLink slug={slug} target="privacy" label={t('privacyPolicy')} />
          <Link href="/contact" style={pillLink('var(--accent-primary)')}>
            {t('contact')}
          </Link>
        </div>
      </footer>
    </div>
  );
}

function Meta({ label, value }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 5 }}>
      <span style={{ color: '#94a3b8', fontSize: 12 }}>{label}:</span>
      <strong style={{ color: 'var(--text-primary)' }}>{value}</strong>
    </div>
  );
}

function FooterLink({ slug, target, label }) {
  if (slug === target) return null;
  return (
    <Link href={`/legal/${target}`} style={pillLink('#475569')}>
      {label}
    </Link>
  );
}

function pillLink(color) {
  return {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    background: color === 'var(--accent-primary)' ? 'var(--accent-primary)' : 'transparent',
    color: color === 'var(--accent-primary)' ? 'var(--text-inverse)' : color,
    border: color === 'var(--accent-primary)' ? 'none' : '1px solid var(--border-color)',
    borderRadius: 999,
    padding: '6px 14px',
    fontSize: 12,
    fontWeight: 600,
    textDecoration: 'none',
  };
}
