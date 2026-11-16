'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { MessageSquare, Star, Pencil, Check } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import StarRating from '../../components/StarRating';
import styles from '../../components/dashboard.module.css';

function BreakdownBar({ stars, count, total }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ width: 30, color: 'var(--text-muted)' }}>{stars}★</span>
      <div style={{ flex: 1, height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: '#f59e0b' }} />
      </div>
      <span style={{ width: 30, textAlign: 'right', color: 'var(--text-muted)' }}>{count}</span>
    </div>
  );
}

function ReplyEditor({ review, onSaved }) {
  const t = useTranslations('sellerReviews');
  const [reply, setReply] = useState(review.sellerReply || '');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  async function save(e) {
    e.preventDefault();
    if (!reply.trim()) return addToast(t('replyEmpty'), 'error');
    setBusy(true);
    try {
      await api.post(`/api/seller/reviews/${review.id}/reply`, { reply });
      addToast(t('replySaved'), 'success');
      setOpen(false);
      onSaved?.();
    } catch (e) {
      addToast(e.message || t('replyFailed'), 'error');
    } finally { setBusy(false); }
  }

  if (!open && review.sellerReply) {
    return (
      <div style={{ marginTop: 10, padding: 10, background: '#f8fafc', borderLeft: '3px solid #3b82f6', borderRadius: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 11, color: '#3b82f6', fontWeight: 600 }}>
            <MessageSquare size={11} style={{ verticalAlign: 'middle' }} /> {t('yourReply')}
          </span>
          <button onClick={() => setOpen(true)} className="btn btn-sm" style={{ padding: '2px 8px', fontSize: 11 }}>
            <Pencil size={11} /> {t('editBtn')}
          </button>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>{review.sellerReply}</p>
      </div>
    );
  }

  if (!open) {
    return (
      <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>
        <MessageSquare size={12} /> {t('replyBtn')}
      </button>
    );
  }

  return (
    <form onSubmit={save} style={{ marginTop: 10 }}>
      <textarea className="form-input" rows={3} value={reply}
        onChange={(e) => setReply(e.target.value)} maxLength={1000}
        placeholder={t('replyPlaceholder')} />
      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 6 }}>
        <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>{t('cancelBtn')}</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          <Check size={12} /> {busy ? t('savingBtn') : t('saveBtn')}
        </button>
      </div>
    </form>
  );
}

export default function SellerReviewsPage() {
  const t = useTranslations('sellerReviews');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ rating: '', withReply: '' });
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filter.rating) qs.set('rating', filter.rating);
      if (filter.withReply) qs.set('withReply', filter.withReply);
      const d = await api.get(`/api/seller/reviews?${qs}`);
      setData(d);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally { setLoading(false); }
  }, [filter, addToast, t]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <div className="spinner" />;

  const summary = data?.summary || { rating: 0, reviewCount: 0, breakdown: {} };
  const reviews = data?.reviews || [];

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      {/* Summary */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <style>{`@media (max-width: 480px) { .reviewsSummaryGrid { grid-template-columns: 1fr !important; gap: 14px !important; } }`}</style>
        <div className="reviewsSummaryGrid" style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 24, alignItems: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 36, fontWeight: 700 }}>{Number(summary.rating || 0).toFixed(1)}</div>
            <StarRating value={summary.rating} size={18} />
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {t('reviewCount', { n: summary.reviewCount })}
            </div>
          </div>
          <div style={{ display: 'grid', gap: 4 }}>
            {[5, 4, 3, 2, 1].map((s) => (
              <BreakdownBar key={s} stars={s} count={summary.breakdown?.[s] || 0} total={summary.reviewCount} />
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <select className={styles.filterSelect || 'form-input'} value={filter.rating}
          onChange={(e) => setFilter({ ...filter, rating: e.target.value })}
          style={{ maxWidth: 160 }}>
          <option value="">{t('allRatings')}</option>
          {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s}★</option>)}
        </select>
        <select className={styles.filterSelect || 'form-input'} value={filter.withReply}
          onChange={(e) => setFilter({ ...filter, withReply: e.target.value })}
          style={{ maxWidth: 200 }}>
          <option value="">{t('allReplyStatus')}</option>
          <option value="false">{t('unreplied')}</option>
          <option value="true">{t('replied')}</option>
        </select>
      </div>

      {/* List */}
      <div style={{ display: 'grid', gap: 12 }}>
        {reviews.length === 0 && <p style={{ color: 'var(--text-muted)', textAlign: 'center' }}>{t('noReviews')}</p>}
        {reviews.map((r) => (
          <div key={r.id} className={styles.card} style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong style={{ fontSize: 13 }}>{r.buyer?.name || t('buyerFallback')}</strong>
                <span style={{ marginLeft: 8 }}><StarRating value={r.rating} size={14} /></span>
                {/* One-line chip: a long package name broke the pill over two lines on a phone. */}
                <span style={{ marginLeft: 8, fontSize: 11, padding: '2px 8px', background: '#f1f5f9', borderRadius: 999, color: 'var(--text-muted)', display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                  {r.package?.name}
                </span>
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {new Date(r.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })} · {t('orderRef', { ref: r.order?.orderNumber })}
              </span>
            </div>
            {r.comment && (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '8px 0 0' }}>{r.comment}</p>
            )}
            {r.hiddenByAdmin && (
              <div style={{ background: '#fee2e2', color: '#991b1b', padding: 8, borderRadius: 6, fontSize: 11, marginTop: 6 }}>
                {t('hiddenByAdmin', { reason: r.hiddenReason })}
              </div>
            )}
            <ReplyEditor review={r} onSaved={load} />
          </div>
        ))}
      </div>
    </>
  );
}
