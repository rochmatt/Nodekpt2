'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, Plus, X, Save, Ban } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

export default function StrikesTab() {
  const { addToast } = useToast();
  const [strikes, setStrikes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeOnly, setActiveOnly] = useState(true);
  const [busy, setBusy] = useState(null);
  const [adding, setAdding] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (activeOnly) qs.set('active', 'true');
      const r = await api.get(`/api/admin/moderation/strikes?${qs}`);
      setStrikes(r.strikes || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [activeOnly, addToast]);

  useEffect(() => { load(); }, [load]);

  async function remove(s) {
    if (!confirm(`Hapus strike "${s.reason}" untuk ${s.user?.email || s.userId}?`)) return;
    setBusy(s.id);
    try {
      await api.delete(`/api/admin/moderation/strikes/${s.id}`);
      addToast('Strike dihapus', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  async function addStrike() {
    if (!adding?.userId || !adding?.reason) { addToast('User ID + reason wajib', 'error'); return; }
    setBusy('add');
    try {
      await api.post('/api/admin/moderation/strikes', {
        userId: adding.userId,
        weight: Number(adding.weight) || 1,
        reason: adding.reason,
        expiresInDays: adding.expiresInDays ? Number(adding.expiresInDays) : undefined,
      });
      addToast('Strike ditambahkan', 'success');
      setAdding(null);
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
          <input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} />
          Hanya aktif (belum expired)
        </label>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>{strikes.length} strike</span>
        <button className="btn btn-sm btn-primary" onClick={() => setAdding({ userId: '', weight: 1, reason: '', expiresInDays: 30 })}>
          <Plus size={12} /> Strike manual
        </button>
      </div>

      {loading ? <div className="spinner" /> : strikes.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 30 }}>Tidak ada strike{activeOnly ? ' aktif' : ''}.</p>
      ) : (
        <div style={{ overflow: 'auto', border: '1px solid var(--border)', borderRadius: 7 }}>
          <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                <th style={{ padding: '8px 12px' }}>User</th>
                <th style={{ padding: '8px 12px' }}>Reason</th>
                <th style={{ padding: '8px 12px' }}>Weight</th>
                <th style={{ padding: '8px 12px' }}>Source</th>
                <th style={{ padding: '8px 12px' }}>Issued</th>
                <th style={{ padding: '8px 12px' }}>Expires</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>—</th>
              </tr>
            </thead>
            <tbody>
              {strikes.map((s) => (
                <tr key={s.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px 12px' }}>
                    <div style={{ fontWeight: 600 }}>{s.user?.name || s.userId.slice(0, 8)}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.user?.email}</div>
                    {s.user?.strikeCount > 0 && (
                      <div style={{ fontSize: 10, color: '#991b1b', fontWeight: 700 }}>
                        Total: {s.user.strikeCount} strike
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '8px 12px', maxWidth: 280 }}>{s.reason}</td>
                  <td style={{ padding: '8px 12px', fontWeight: 700 }}>{s.weight}</td>
                  <td style={{ padding: '8px 12px', fontSize: 11 }}>{s.source} {s.surface ? `(${s.surface})` : ''}</td>
                  <td style={{ padding: '8px 12px', fontSize: 11 }}>{new Date(s.createdAt).toLocaleDateString('id-ID')}</td>
                  <td style={{ padding: '8px 12px', fontSize: 11 }}>
                    {s.expiresAt ? new Date(s.expiresAt).toLocaleDateString('id-ID') : <span style={{ color: '#dc2626', fontWeight: 700 }}>permanent</span>}
                  </td>
                  <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                    <button className="btn btn-sm" disabled={busy === s.id} onClick={() => remove(s)} style={{ color: '#dc2626' }} title="Hapus strike">
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <div style={overlay} onClick={() => setAdding(null)}>
          <div style={modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}><Ban size={16} style={{ verticalAlign: -3 }} /> Tambah strike manual</h3>
              <button className="btn btn-sm" onClick={() => setAdding(null)}><X size={14} /></button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <Field label="User ID *">
                <input className="form-input" value={adding.userId} onChange={(e) => setAdding({ ...adding, userId: e.target.value })} placeholder="uuid user" />
              </Field>
              <Field label="Reason *">
                <input className="form-input" value={adding.reason} onChange={(e) => setAdding({ ...adding, reason: e.target.value })} />
              </Field>
              <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Field label="Weight (1–10)">
                  <input type="number" className="form-input" min="1" max="10" value={adding.weight} onChange={(e) => setAdding({ ...adding, weight: e.target.value })} />
                </Field>
                <Field label="Expires (days) — kosong = permanen">
                  <input type="number" className="form-input" min="0" max="365" value={adding.expiresInDays} onChange={(e) => setAdding({ ...adding, expiresInDays: e.target.value })} />
                </Field>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
              <button className="btn btn-sm" onClick={() => setAdding(null)} disabled={busy === 'add'}>Batal</button>
              <button className="btn btn-sm btn-primary" onClick={addStrike} disabled={busy === 'add'}>
                <Save size={12} /> {busy === 'add' ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</label>
      {children}
    </div>
  );
}

const overlay = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16,
};
const modal = {
  background: '#fff', borderRadius: 8, padding: 20, width: '100%', maxWidth: 480,
  boxShadow: '0 20px 60px rgba(0,0,0,.25)',
};
