'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, X, AlertCircle, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const SURFACES = ['CHAT', 'REVIEW', 'PRODUCT', 'PROFILE', 'USERNAME'];

export default function QueueTab() {
  const { addToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: 'PENDING', surface: '' });
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filter).forEach(([k, v]) => { if (v) qs.set(k, v); });
      const r = await api.get(`/api/admin/moderation/queue?${qs}`);
      setItems(r.items || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { load(); }, [load]);

  async function decide(item, verdict) {
    if (verdict === 'reject' && !confirm('Reject konten ini?')) return;
    const note = verdict === 'reject' ? prompt('Catatan (opsional):') : null;
    setBusy(item.id);
    try {
      await api.post(`/api/admin/moderation/queue/${item.id}/${verdict}`, { note: note || undefined });
      addToast(verdict === 'approve' ? 'Konten disetujui' : 'Konten ditolak', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <select className="form-input" style={{ maxWidth: 150 }} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <select className="form-input" style={{ maxWidth: 140 }} value={filter.surface} onChange={(e) => setFilter({ ...filter, surface: e.target.value })}>
          <option value="">Semua surface</option>
          {SURFACES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>{items.length} item</span>
      </div>

      {loading ? <div className="spinner" /> : items.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 30 }}>Queue kosong — tidak ada konten menunggu review.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {items.map((it) => (
            <div key={it.id} style={{ border: '1px solid var(--border)', borderRadius: 7, padding: 12, background: '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                <div>
                  <span style={{ background: '#fef3c7', color: '#92400e', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, marginRight: 6 }}>
                    {it.surface}
                  </span>
                  <strong>{it.user?.name || it.userId.slice(0, 8)}</strong>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 6 }}>{it.user?.email}</span>
                  {it.user?.strikeCount > 0 && (
                    <span style={{ marginLeft: 6, fontSize: 10, background: '#fee2e2', color: '#991b1b', padding: '2px 6px', borderRadius: 999, fontWeight: 700 }}>
                      <AlertCircle size={9} style={{ verticalAlign: -1 }} /> {it.user.strikeCount} strike
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {new Date(it.createdAt).toLocaleString('id-ID')}
                </span>
              </div>

              {it.snippet && (
                <pre style={{ fontSize: 13, background: '#f8fafc', borderLeft: '3px solid #f59e0b', padding: 8, borderRadius: 4, margin: '6px 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {it.snippet}
                </pre>
              )}

              {Array.isArray(it.hits) && it.hits.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                  {it.hits.map((h, i) => (
                    <span key={i} style={{ fontSize: 10, background: '#fee2e2', color: '#991b1b', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
                      {h.category}: {h.snippet}
                    </span>
                  ))}
                </div>
              )}

              {it.status === 'PENDING' ? (
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                  <button className="btn btn-sm" disabled={busy === it.id} onClick={() => decide(it, 'reject')} style={{ color: '#dc2626' }}>
                    <X size={12} /> Reject
                  </button>
                  <button className="btn btn-sm btn-primary" disabled={busy === it.id} onClick={() => decide(it, 'approve')}>
                    <Check size={12} /> Approve
                  </button>
                </div>
              ) : (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>
                  {it.status} — {new Date(it.reviewedAt).toLocaleString('id-ID')}
                  {it.reviewNote && <div>Note: {it.reviewNote}</div>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
