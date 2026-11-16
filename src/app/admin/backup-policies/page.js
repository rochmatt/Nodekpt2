'use client';

import { useCallback, useEffect, useState } from 'react';
import { Shield, Plus, Pencil, Trash2, RefreshCw, X, Layers } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';

const FREQ_LABEL = { daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan' };

export default function AdminBackupPoliciesPage() {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/backup-policies');
      setPolicies(r.policies || []);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function save(form) {
    try {
      if (editing?.id) await api.put(`/api/admin/backup-policies/${editing.id}`, form);
      else await api.post('/api/admin/backup-policies', form);
      addToast('Policy disimpan', 'success');
      setEditing(null);
      await load();
    } catch (e) { addToast(e.message || 'Gagal simpan', 'error'); }
  }

  async function remove(id) {
    if (!confirm('Hapus policy ini? Akan gagal jika masih dipakai paket.')) return;
    try {
      await api.delete(`/api/admin/backup-policies/${id}`);
      addToast('Policy dihapus', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal hapus', 'error'); }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Memuat…</div>;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Backup Policy</h1>
          <p className={styles.pageSubtitle}>Standardisasi backup marketplace + storage tiering (hot → warm → cold)</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button onClick={() => setEditing('new')} className="btn btn-sm"
            style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <Plus size={14} /> Buat Policy
          </button>
        </div>
      </div>

      {policies.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📋</div>
            <div className={styles.emptyTitle}>Belum ada backup policy</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16 }}>
          {policies.map((p) => (
            <div key={p.id} className={styles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Shield size={20} color={p.badgeColor || '#0d9488'} />
                  <h3 style={{ margin: 0, fontSize: 16 }}>{p.name}</h3>
                  {!p.isActive && (
                    <span style={{
                      padding: '2px 6px', fontSize: 10, fontWeight: 600,
                      borderRadius: 999, background: '#fee2e2', color: '#991b1b',
                    }}>Inactive</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button onClick={() => setEditing(p)} className="btn btn-sm" style={{ background: '#3b82f6', color: '#fff', padding: '4px 8px' }}>
                    <Pencil size={11} />
                  </button>
                  <button onClick={() => remove(p.id)} className="btn btn-sm" style={{ background: '#ef4444', color: '#fff', padding: '4px 8px' }}>
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
              {p.description && (
                <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 12px 0' }}>{p.description}</p>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                <div><strong>Frekuensi:</strong> {FREQ_LABEL[p.minFrequency]}</div>
                <div><strong>Slot min:</strong> {p.minRetainCount}</div>
                <div><strong>Retain min:</strong> {p.minRetainDays} hari</div>
                <div><strong>Max snapshot:</strong> {p.maxSnapshots}</div>
              </div>
              <div style={{
                marginTop: 12, padding: 10, background: '#f8fafc', borderRadius: 8,
                display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, color: '#475569',
              }}>
                <Layers size={14} color="#94a3b8" />
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 1 }}>
                  <span style={{ padding: '2px 8px', background: '#fef3c7', color: '#92400e', borderRadius: 4, fontWeight: 600 }}>Hot</span>
                  {p.hotTierDays > 0 && (
                    <>
                      <span style={{ color: '#94a3b8' }}>{p.hotTierDays}h →</span>
                      <span style={{ padding: '2px 8px', background: '#dbeafe', color: '#1d4ed8', borderRadius: 4, fontWeight: 600 }}>Warm</span>
                    </>
                  )}
                  {p.warmTierDays > 0 && p.warmTierDays > p.hotTierDays && (
                    <>
                      <span style={{ color: '#94a3b8' }}>{p.warmTierDays}h →</span>
                      <span style={{ padding: '2px 8px', background: '#f3e8ff', color: '#7c3aed', borderRadius: 4, fontWeight: 600 }}>Cold</span>
                    </>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>
                Dipakai oleh <strong>{p.packageCount}</strong> paket
              </div>
            </div>
          ))}
        </div>
      )}

      <EditorModal
        open={!!editing}
        initial={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </>
  );
}

function EditorModal({ open, initial, onClose, onSave }) {
  const [form, setForm] = useState({});
  useEffect(() => {
    if (open) {
      setForm(initial ? { ...initial } : {
        name: 'Custom Policy', description: '',
        minFrequency: 'weekly', minRetainCount: 3, minRetainDays: 7,
        maxSnapshots: 3, hotTierDays: 7, warmTierDays: 30,
        isActive: true, sortOrder: 0, badgeColor: '#0d9488',
      });
    }
  }, [open, initial]);

  if (!open) return null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
    }}>
      <EscapeToClose onClose={onClose} />
      <form onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSave({
          name: form.name, description: form.description,
          minFrequency: form.minFrequency,
          minRetainCount: +form.minRetainCount, minRetainDays: +form.minRetainDays,
          maxSnapshots: +form.maxSnapshots,
          hotTierDays: +form.hotTierDays, warmTierDays: +form.warmTierDays,
          isActive: form.isActive, sortOrder: +form.sortOrder,
          badgeColor: form.badgeColor,
        }); }}
        style={{
          background: '#fff', borderRadius: 12, padding: 24,
          maxWidth: 540, width: '100%', maxHeight: '90vh', overflowY: 'auto',
          boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{initial ? 'Edit' : 'Buat'} Backup Policy</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <Field label="Nama" span={2}>
            <input value={form.name || ''} onChange={(e) => set('name', e.target.value)} required maxLength={40} className="input" />
          </Field>
          <Field label="Deskripsi" span={2}>
            <textarea value={form.description || ''} onChange={(e) => set('description', e.target.value)} maxLength={300} rows={2} className="input" style={{ width: '100%' }} />
          </Field>

          <Field label="Frekuensi minimum">
            <select value={form.minFrequency} onChange={(e) => set('minFrequency', e.target.value)} className="input">
              <option value="monthly">Bulanan</option>
              <option value="weekly">Mingguan</option>
              <option value="daily">Harian</option>
            </select>
          </Field>
          <Field label="Slot min (backup)">
            <input type="number" min={1} max={100} value={form.minRetainCount} onChange={(e) => set('minRetainCount', e.target.value)} className="input" />
          </Field>
          <Field label="Retain min (hari)">
            <input type="number" min={1} max={3650} value={form.minRetainDays} onChange={(e) => set('minRetainDays', e.target.value)} className="input" />
          </Field>
          <Field label="Max snapshot">
            <input type="number" min={0} max={100} value={form.maxSnapshots} onChange={(e) => set('maxSnapshots', e.target.value)} className="input" />
          </Field>

          <Field label="Hot → Warm setelah (hari)">
            <input type="number" min={0} max={3650} value={form.hotTierDays} onChange={(e) => set('hotTierDays', e.target.value)} className="input" />
          </Field>
          <Field label="Warm → Cold setelah (hari)">
            <input type="number" min={0} max={3650} value={form.warmTierDays} onChange={(e) => set('warmTierDays', e.target.value)} className="input" />
          </Field>

          <Field label="Sort order">
            <input type="number" value={form.sortOrder ?? 0} onChange={(e) => set('sortOrder', e.target.value)} className="input" />
          </Field>
          <Field label="Badge color">
            <input type="color" value={form.badgeColor || '#0d9488'} onChange={(e) => set('badgeColor', e.target.value)}
              className="input" style={{ padding: 0, height: 36 }} />
          </Field>
          <Field span={2}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12 }}>
              <input type="checkbox" checked={!!form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
              Aktif (bisa di-assign ke paket)
            </label>
          </Field>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" onClick={onClose} className="btn btn-sm btn-secondary">Batal</button>
          <button type="submit" className="btn btn-sm" style={{ background: '#0d9488', color: '#fff' }}>Simpan</button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, span = 1, children }) {
  return (
    <div style={{ gridColumn: span === 2 ? '1 / -1' : undefined }}>
      {label && <label style={{ display: 'block', fontSize: 11, color: '#64748b', marginBottom: 4 }}>{label}</label>}
      {children}
    </div>
  );
}
