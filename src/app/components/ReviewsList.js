'use client';

/**
 * Generic reviews list with rating summary + breakdown bars + paginated rows.
 * Used by marketplace package detail and (could be reused for) public seller
 * profile pages.
 *
 * Props:
 *   fetchUrl    — API endpoint (returns {reviews, total, summary})
 *   pageSize    — rows per page (default 10)
 *   showPackage — include package name on each review row (true for seller-
 *                 wide views, false for per-package)
 */

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageSquare } from 'lucide-react';
import StarRating from './StarRating';
import { useLocale, useTranslations } from 'next-intl';
import { api } from './../lib/api';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);

function BreakdownBar({ stars, count, total }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ width: 30, color: 'var(--text-muted)' }}>{stars}★</span>
      <div style={{
        flex: 1, height: 8, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden',
      }}>
        <div style={{
          width: `${pct}%`, height: '100%', background: '#f59e0b',
          transition: 'width 0.3s',
        }} />
      </div>
      <span style={{ width: 30, textAlign: 'right', color: 'var(--text-muted)' }}>{count}</span>
    </div>
  );
}

export default function ReviewsList({ fetchUrl, pageSize = 10, showPackage = false }) {
  const t = useTranslations('reviewsList');
  const dateLocale = useLocale() === 'en' ? 'en-GB' : 'id-ID';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [ratingFilter, setRatingFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        limit: String(pageSize),
        offset: String(page * pageSize),
      });
      if (ratingFilter) qs.set('rating', ratingFilter);
      const sep = fetchUrl.includes('?') ? '&' : '?';
      const d = await api.get(`${fetchUrl}${sep}${qs}`);
      setData(d);
    } catch {
      setData(null);
    } finally { setLoading(false); }
  }, [fetchUrl, page, pageSize, ratingFilter]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <div className="spinner" />;
  if (!data) return <p style={{ color: 'var(--text-muted)' }}>{t('loadFailed')}</p>;

  const { reviews = [], total = 0, summary = {} } = data;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  // Nothing to summarise or filter yet: one short empty state instead of a 0.0
  // score, five empty bars and six "(0)" chips.
  if (!summary.reviewCount && !ratingFilter && reviews.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '18px 12px', borderRadius: 10, border: '1px dashed var(--border-color-hover)' }}>
        <StarRating value={0} size={18} />
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 6 }}>{t('none')}</div>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>{t('emptyHint')}</div>
      </div>
    );
  }

  return (
    <div>
      {/* Summary header */}
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '160px minmax(0, 1fr)', gap: 24, marginBottom: 20, alignItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--text-primary)' }}>
            {Number(summary.rating || 0).toFixed(1)}
          </div>
          <StarRating value={summary.rating || 0} size={18} />
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {t('count', { n: summary.reviewCount || 0 })}
          </div>
        </div>
        <div style={{ display: 'grid', gap: 4 }}>
          {[5, 4, 3, 2, 1].map((s) => (
            <BreakdownBar
              key={s} stars={s}
              count={summary.breakdown?.[s] || 0}
              total={summary.reviewCount || 0}
            />
          ))}
        </div>
      </div>

      {/* Filter chips */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => { setRatingFilter(''); setPage(0); }} className="btn btn-sm"
          style={{ background: ratingFilter === '' ? 'var(--accent-primary)' : 'var(--bg-secondary)', color: ratingFilter === '' ? '#fff' : 'var(--text-secondary)' }}>
          {t('all')}
        </button>
        {[5, 4, 3, 2, 1].map((s) => (
          <button type="button" key={s} onClick={() => { setRatingFilter(String(s)); setPage(0); }} className="btn btn-sm"
            style={{ background: ratingFilter === String(s) ? 'var(--accent-primary)' : 'var(--bg-secondary)', color: ratingFilter === String(s) ? '#fff' : 'var(--text-secondary)' }}>
            {s}★ ({summary.breakdown?.[s] || 0})
          </button>
        ))}
      </div>

      {/* Reviews */}
      {reviews.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: 13, padding: 20, textAlign: 'center' }}>
          {ratingFilter ? t('noneForRating', { stars: ratingFilter }) : t('none')}
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {reviews.map((r) => (
            <div key={r.id} style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: 13 }}>{r.buyer?.name || t('anonymous')}</strong>
                  <span style={{ marginLeft: 8 }}>
                    <StarRating value={r.rating} size={14} />
                  </span>
                  {showPackage && r.package?.name && (
                    <span style={{ marginLeft: 8, fontSize: 11, padding: '2px 8px', background: 'var(--bg-secondary)', borderRadius: 999, color: 'var(--text-muted)' }}>
                      {r.package.name}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {new Date(r.createdAt).toLocaleDateString(dateLocale, { dateStyle: 'medium' })}
                  {r.editedAt && t('edited')}
                </span>
              </div>
              {r.comment && (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '6px 0 0', lineHeight: 1.5 }}>
                  {r.comment}
                </p>
              )}
              {Array.isArray(r.media) && r.media.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {r.media.map((m, i) => (m.type === 'video' ? (
                    <video key={i} src={absUrl(m.url)} controls preload="metadata"
                      style={{ width: 150, height: 110, borderRadius: 8, border: '1px solid var(--border-color)', objectFit: 'cover', background: '#000' }} />
                  ) : (
                    <a key={i} href={absUrl(m.url)} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={absUrl(m.url)} alt={t('mediaAlt')}
                        style={{ width: 90, height: 90, borderRadius: 8, border: '1px solid var(--border-color)', objectFit: 'cover', cursor: 'pointer' }} />
                    </a>
                  )))}
                </div>
              )}
              {r.sellerReply && (
                <div style={{
                  marginTop: 8, padding: '8px 10px',
                  background: 'var(--bg-secondary)', borderLeft: '3px solid var(--accent-primary)', borderRadius: 4,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--accent-primary)', fontWeight: 600, marginBottom: 4 }}>
                    <MessageSquare size={11} /> {t('storeReply')}
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>{r.sellerReply}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 16 }}>
          <button type="button" className="btn btn-sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
            <ChevronLeft size={13} /> {t('prev')}
          </button>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {t('pageOf', { page: page + 1, pages })}
          </span>
          <button type="button" className="btn btn-sm" disabled={page >= pages - 1} onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>
            {t('next')} <ChevronRight size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
