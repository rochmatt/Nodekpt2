'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import StarRating from '../../components/StarRating';
import styles from '../../components/dashboard.module.css';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [filter, setFilter] = useState({ hidden: 'false', rating: '' });
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filter.hidden) qs.set('hidden', filter.hidden);
      if (filter.rating) qs.set('rating', filter.rating);
      const d = await api.get(`/api/admin/reviews?${qs}`);
      setReviews(d.reviews || []);
      setTotal(d.total || 0);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { load(); }, [load]);

  async function hide(r) {
    const reason = prompt('Alasan hide review ini?');
    if (!reason) return;
    setBusy(r.id);
    try {
      await api.post(`/api/admin/reviews/${r.id}/hide`, { reason });
      addToast('Review di-hide', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    } finally { setBusy(null); }
  }

  async function unhide(r) {
    if (!confirm('Munculkan lagi review ini?')) return;
    setBusy(r.id);
    try {
      await api.post(`/api/admin/reviews/${r.id}/unhide`, {});
      addToast('Review dipulihkan', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    } finally { setBusy(null); }
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Moderation Review</h1>
        <p className={styles.pageSubtitle}>Hide / unhide ulasan yang melanggar guideline</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <select className="form-input" style={{ maxWidth: 180 }} value={filter.hidden}
          onChange={(e) => setFilter({ ...filter, hidden: e.target.value })}>
          <option value="false">Visible</option>
          <option value="true">Hidden</option>
          <option value="">Semua</option>
        </select>
        <select className="form-input" style={{ maxWidth: 140 }} value={filter.rating}
          onChange={(e) => setFilter({ ...filter, rating: e.target.value })}>
          <option value="">Semua rating</option>
          {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s}★</option>)}
        </select>
        <span style={{ marginLeft: 'auto', alignSelf: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
          Total: {total}
        </span>
      </div>

      {loading ? <div className="spinner" /> : reviews.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 30 }}>Tidak ada review pada filter ini.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {reviews.map((r) => (
            <div key={r.id} className={styles.card} style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{r.buyer?.name}</strong>
                  <span style={{ marginLeft: 8 }}><StarRating value={r.rating} size={14} /></span>
                  <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--text-muted)' }}>
                    {r.buyer?.email}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {new Date(r.createdAt).toLocaleString('id-ID')}
                </div>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0' }}>
                Toko: <strong>{r.seller?.storeName}</strong> · Paket: <strong>{r.package?.name}</strong> · Order: {r.order?.orderNumber}
              </div>
              {r.comment && <p style={{ fontSize: 13, margin: '6px 0 0', padding: 8, background: '#f8fafc', borderRadius: 6 }}>{r.comment}</p>}
              {r.sellerReply && (
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '6px 0 0', padding: 8, background: '#eff6ff', borderLeft: '3px solid #3b82f6', borderRadius: 4 }}>
                  <strong>Balasan toko:</strong> {r.sellerReply}
                </p>
              )}
              {r.hiddenByAdmin && (
                <div style={{ background: '#fee2e2', color: '#991b1b', padding: 8, borderRadius: 6, fontSize: 11, marginTop: 6 }}>
                  🚫 Hidden — alasan: {r.hiddenReason}
                </div>
              )}
              <div style={{ display: 'flex', gap: 6, marginTop: 10, justifyContent: 'flex-end' }}>
                {r.hiddenByAdmin ? (
                  <button className="btn btn-sm" disabled={busy === r.id} onClick={() => unhide(r)}>
                    <Eye size={12} /> Unhide
                  </button>
                ) : (
                  <button className="btn btn-sm" style={{ color: '#b91c1c' }} disabled={busy === r.id} onClick={() => hide(r)}>
                    <EyeOff size={12} /> Hide
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
