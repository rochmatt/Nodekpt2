'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Newspaper, Calendar, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import { useLocale, useTranslations } from 'next-intl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (u) => (!u ? '' : u.startsWith('http') ? u : `${API_BASE}${u}`);
const TEAL = '#0d9488'; // lucide icons get it as an SVG attribute — keep a literal

function fmtDate(d, locale) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function BlogIndexPage() {
  const t = useTranslations('blogPage');
  const locale = useLocale();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/blog')
      .then((d) => setPosts(d.posts || []))
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flush-x-sm" style={{ maxWidth: 1080, margin: '0 auto', padding: '32px 20px 64px' }}>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 'clamp(1.625rem, 6vw, 2rem)', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
          <Newspaper size={30} color={TEAL} /> Blog
        </h1>
        <p style={{ color: 'var(--text-tertiary)', fontSize: 16, margin: '8px 0 0' }}>
          {t('subtitle')}
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><div className="spinner" /></div>
      ) : posts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 16px', color: '#94a3b8' }}>
          <Newspaper size={44} color="#cbd5e1" />
          <div style={{ fontSize: 16, fontWeight: 600, marginTop: 12 }}>{t('empty')}</div>
          <div style={{ fontSize: 14 }}>{t('emptyDesc')}</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 22 }}>
          {posts.map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <article style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column', transition: 'box-shadow .15s, transform .15s' }}
                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 8px 24px rgba(15,23,42,.08)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.transform = 'none'; }}>
                {p.coverImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={absUrl(p.coverImage)} alt={p.title} style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block' }} />
                ) : (
                  <div style={{ width: '100%', aspectRatio: '16/9', background: 'linear-gradient(135deg, var(--tint-accent-bg), var(--tint-cyan-bg))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Newspaper size={40} color={TEAL} strokeWidth={1.5} />
                  </div>
                )}
                <div style={{ padding: 18, display: 'flex', flexDirection: 'column', flex: 1 }}>
                  {(p.tags || []).length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                      {p.tags.slice(0, 3).map((t) => (
                        <span key={t} style={{ fontSize: 11, fontWeight: 600, color: 'var(--tint-accent-fg-soft)', background: 'var(--tint-accent-bg)', padding: '2px 8px', borderRadius: 999 }}>{t}</span>
                      ))}
                    </div>
                  )}
                  <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 8px', lineHeight: 1.35 }}>{p.title}</h2>
                  {p.excerpt && <p style={{ fontSize: 14, color: 'var(--text-tertiary)', margin: 0, lineHeight: 1.6, flex: 1 }}>{p.excerpt}</p>}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#94a3b8', marginTop: 14 }}>
                    <Calendar size={13} /> {fmtDate(p.publishedAt, locale)}
                    <ArrowRight size={14} color={TEAL} style={{ marginLeft: 'auto' }} />
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
