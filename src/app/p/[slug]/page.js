'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '../../lib/api';
import LegalRenderer from '../../components/LegalRenderer';
import { useTranslations } from 'next-intl';

export default function CmsPage() {
  const t = useTranslations('cmsPage');
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/api/pages/${encodeURIComponent(slug)}`)
      .then((d) => setPage(d.page || null))
      .catch(() => setPage(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><div className="spinner" /></div>;

  if (!page) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center', padding: 80 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{t('notFound')}</div>
        <Link href="/" className="btn btn-primary btn-sm" style={{ marginTop: 16, display: 'inline-flex' }}>{t('home')}</Link>
      </div>
    );
  }

  return (
    <article className="flush-x-sm" style={{ maxWidth: 760, margin: '0 auto', padding: '32px 20px 64px' }}>
      <h1 style={{ fontSize: 34, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 20px', lineHeight: 1.25 }}>{page.title}</h1>
      <div style={{ fontSize: 16, lineHeight: 1.75, color: 'var(--tw-slate-800)' }}>
        <LegalRenderer body={page.body} />
      </div>
    </article>
  );
}
