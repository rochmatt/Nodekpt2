'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Calendar, User, Eye } from 'lucide-react';
import { api } from '../../lib/api';
import { renderRichHtml } from '../../lib/richHtml';
import { useLocale, useTranslations } from 'next-intl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (u) => (!u ? '' : u.startsWith('http') ? u : `${API_BASE}${u}`);
const TEAL = 'var(--tint-accent-fg-soft)';

function fmtDate(d, locale) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function BlogPostPage() {
  const t = useTranslations('blogPage');
  const locale = useLocale();
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/api/blog/${encodeURIComponent(slug)}`)
      .then((d) => setPost(d.post || null))
      .catch(() => setPost(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><div className="spinner" /></div>;

  if (!post) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center', padding: 80 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{t('notFound')}</div>
        <Link href="/blog" className="btn btn-primary btn-sm" style={{ marginTop: 16, display: 'inline-flex' }}>{t('backToBlog')}</Link>
      </div>
    );
  }

  return (
    <article className="flush-x-sm" style={{ maxWidth: 760, margin: '0 auto', padding: '28px 20px 64px' }}>
      <Link href="/blog" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: TEAL, textDecoration: 'none', fontSize: 14, fontWeight: 600, marginBottom: 20 }}>
        <ArrowLeft size={16} /> {t('allArticles')}
      </Link>

      {(post.tags || []).length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {post.tags.map((t) => (
            <span key={t} style={{ fontSize: 12, fontWeight: 600, color: TEAL, background: 'var(--tint-accent-bg)', padding: '3px 10px', borderRadius: 999 }}>{t}</span>
          ))}
        </div>
      )}

      <h1 style={{ fontSize: 'clamp(24px, 6.5vw, 34px)', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 14px', lineHeight: 1.25 }}>{post.title}</h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', color: '#94a3b8', fontSize: 13.5, marginBottom: 22 }}>
        {post.authorName && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><User size={14} /> {post.authorName}</span>}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Calendar size={14} /> {fmtDate(post.publishedAt, locale)}</span>
        {post.viewCount != null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Eye size={14} /> {t('views', { n: post.viewCount })}</span>}
      </div>

      {post.coverImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={absUrl(post.coverImage)} alt={post.title} style={{ width: '100%', aspectRatio: '16/8', objectFit: 'cover', borderRadius: 14, marginBottom: 28 }} />
      )}

      <div
        className="richProse"
        style={{ fontSize: 16, lineHeight: 1.75, color: 'var(--tw-slate-800)' }}
        dangerouslySetInnerHTML={{ __html: renderRichHtml(post.body) }}
      />

      <style>{`
        .richProse h2 { font-size: 1.6rem; font-weight: 800; color: var(--text-primary); margin: 1.8rem 0 .6rem; }
        .richProse h3 { font-size: 1.3rem; font-weight: 700; color: var(--text-primary); margin: 1.4rem 0 .5rem; }
        .richProse h4 { font-size: 1.1rem; font-weight: 700; color: var(--text-primary); margin: 1.2rem 0 .4rem; }
        .richProse p { margin: 0 0 1rem; }
        .richProse a { color: var(--accent-primary); text-decoration: underline; }
        .richProse ul, .richProse ol { margin: 0 0 1rem 1.4rem; }
        .richProse li { margin: .25rem 0; }
        .richProse img { max-width: 100%; height: auto; border-radius: 10px; margin: 1rem 0; }
        .richProse blockquote { border-left: 3px solid var(--accent-primary); background: var(--bg-primary); margin: 1rem 0; padding: .6rem 1rem; color: var(--tw-slate-600); border-radius: 0 8px 8px 0; }
        .richProse pre { background: #0f172a; color: #e2e8f0; padding: 14px; border-radius: 10px; overflow-x: auto; font-size: 13px; }
        .richProse code { background: var(--bg-secondary); padding: 2px 6px; border-radius: 4px; font-size: .9em; }
        .richProse pre code { background: none; padding: 0; }
        .richProse table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
        .richProse th, .richProse td { border: 1px solid var(--border-color); padding: 8px 12px; text-align: left; }
        .richProse iframe { max-width: 100%; border-radius: 10px; }
      `}</style>
    </article>
  );
}
