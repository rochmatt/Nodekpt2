'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, X, Save, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const SURFACES = ['ANY', 'CHAT', 'REVIEW', 'PRODUCT', 'PROFILE', 'USERNAME'];
const PATTERN_TYPES = ['literal', 'keyword', 'regex'];

export default function WhitelistTab() {
  const { addToast } = useToast();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/moderation/whitelist');
      setList(r.whitelist || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!adding.pattern) return addToast('Pattern wajib', 'error');
    setBusy('add');
    try {
      await api.post('/api/admin/moderation/whitelist', adding);
      addToast('Whitelist ditambahkan', 'success');
      setAdding(null);
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  async function remove(item) {
    if (!confirm(`Hapus whitelist "${item.pattern}"?`)) return;
    setBusy(item.id);
    try {
      await api.delete(`/api/admin/moderation/whitelist/${item.id}`);
      addToast('Dihapus', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  return (
    <>
      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
        Whitelist: text yang match entry di sini akan di-strip dulu sebelum rule lain dievaluasi. Berguna untuk false-positive
        (mis. nama produk yang kebetulan mengandung kata yang di-block).
      </p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>{list.length} entry</span>
        <button className="btn btn-sm btn-primary" onClick={() => setAdding({ patternType: 'literal', pattern: '', surface: 'ANY', notes: '' })}>
          <Plus size={12} /> Tambah
        </button>
      </div>

      {loading ? <div className="spinner" /> : list.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 30 }}>Whitelist kosong.</p>
      ) : (
        <div style={{ overflow: 'auto', border: '1px solid var(--border)', borderRadius: 7 }}>
          <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                <th style={{ padding: '8px 12px' }}>Pattern</th>
                <th style={{ padding: '8px 12px' }}>Type</th>
                <th style={{ padding: '8px 12px' }}>Surface</th>
                <th style={{ padding: '8px 12px' }}>Notes</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>—</th>
              </tr>
            </thead>
            <tbody>
              {list.map((w) => (
                <tr key={w.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace' }}>{w.pattern}</td>
                  <td style={{ padding: '8px 12px', fontSize: 11 }}>{w.patternType}</td>
                  <td style={{ padding: '8px 12px', fontSize: 11 }}>{w.surface}</td>
                  <td style={{ padding: '8px 12px', fontSize: 12, color: 'var(--text-muted)' }}>{w.notes || '—'}</td>
                  <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                    <button className="btn btn-sm" disabled={busy === w.id} onClick={() => remove(w)} style={{ color: '#dc2626' }}>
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
              <h3 style={{ margin: 0 }}><CheckCircle2 size={16} style={{ verticalAlign: -3 }} /> Tambah whitelist</h3>
              <button className="btn btn-sm" onClick={() => setAdding(null)}><X size={14} /></button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <Field label="Pattern *">
                <input className="form-input" value={adding.pattern} onChange={(e) => setAdding({ ...adding, pattern: e.target.value })} autoFocus />
              </Field>
              <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Field label="Pattern type">
                  <select className="form-input" value={adding.patternType} onChange={(e) => setAdding({ ...adding, patternType: e.target.value })}>
                    {PATTERN_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Surface">
                  <select className="form-input" value={adding.surface} onChange={(e) => setAdding({ ...adding, surface: e.target.value })}>
                    {SURFACES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Notes (opsional)">
                <textarea className="form-input" rows={2} value={adding.notes} onChange={(e) => setAdding({ ...adding, notes: e.target.value })} />
              </Field>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
              <button className="btn btn-sm" onClick={() => setAdding(null)} disabled={busy === 'add'}>Batal</button>
              <button className="btn btn-sm btn-primary" onClick={save} disabled={busy === 'add'}>
                <Save size={12} /> Simpan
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
