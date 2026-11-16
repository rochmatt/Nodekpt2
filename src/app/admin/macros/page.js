'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Edit, Trash2, BookOpen, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';
import { PageSkeleton } from '../../components/Skeleton';

const CATEGORIES = ['TECHNICAL', 'BILLING', 'ACCOUNT', 'ABUSE', 'OTHER'];

function Modal({ title, onClose, children }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', zIndex: 1000,
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '6vh 16px', overflowY: 'auto' }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, width: '100%',
        maxWidth: 560, boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px',
          borderBottom: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}><X size={18} /></button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
}

export default function AdminMacrosPage() {
  const { addToast } = useToast();
  const [macros, setMacros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, {id, ...} = edit

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filter ? `?category=${filter}` : '';
      const r = await api.get(`/api/admin/macros${qs}`);
      setMacros(r.macros || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    if (!confirm('Hapus macro ini?')) return;
    try { await api.delete(`/api/admin/macros/${id}`); addToast('Macro dihapus', 'success'); load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  if (loading) return <PageSkeleton />;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}><BookOpen size={20} style={{ verticalAlign: -3 }} /> Macros / Canned Replies</h1>
          <p className={styles.pageSubtitle}>
            Template balasan reusable untuk support. Variabel yang didukung: <code>{'{{userName}}'}</code>, <code>{'{{userEmail}}'}</code>, <code>{'{{ticketId}}'}</code>, <code>{'{{subject}}'}</code>.
          </p>
        </div>
        <button className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} onClick={() => setEditing({ title: '', body: '', category: '', scope: 'PUBLIC' })}>
          <Plus size={15} /> Macro baru
        </button>
      </div>

      <div className={styles.card} style={{ marginBottom: 14 }}>
        <select className={styles.filterSelect} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Semua kategori</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {macros.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><BookOpen size={36} /></div>
            <div className={styles.emptyTitle}>Belum ada macro</div>
            <div className={styles.emptyDesc}>Buat template balasan agar tim CS bisa jawab pertanyaan repetitif lebih cepat.</div>
          </div>
        </div>
      ) : (
        <div className={styles.card}>
          <ResponsiveTable
            data={macros}
            rowKey={(m) => m.id}
            columns={[
              { key: 'title', header: 'Judul', primary: true, cellStyle: { fontWeight: 600 }, render: (m) => m.title },
              {
                key: 'scope', header: 'Scope', mobileHeader: true,
                render: (m) => <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: m.scope === 'PUBLIC' ? '#dcfce7' : '#e0e7ff', color: m.scope === 'PUBLIC' ? '#15803d' : '#4338ca' }}>{m.scope}</span>,
              },
              { key: 'category', header: 'Kategori', cellStyle: { fontSize: 12 }, render: (m) => m.category || <span style={{ color: '#94a3b8' }}>—</span> },
              { key: 'creator', header: 'Pembuat', cellStyle: { fontSize: 12, color: 'var(--text-muted)' }, render: (m) => m.createdBy || '—' },
              { key: 'preview', header: 'Preview', cellStyle: { fontSize: 12, color: 'var(--text-muted)', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, render: (m) => m.body },
              {
                key: 'action', header: '', mobileFullWidth: true,
                render: (m) => (
                  <>
                    <button className={styles.actionBtn} onClick={() => setEditing(m)} title="Edit"><Edit size={13} /> Edit</button>{' '}
                    <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => remove(m.id)} title="Hapus"><Trash2 size={13} /> Hapus</button>
                  </>
                ),
              },
            ]}
          />
        </div>
      )}

      {editing && (
        <MacroEditor
          macro={editing}
          onSaved={() => { setEditing(null); load(); }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function MacroEditor({ macro, onSaved, onClose }) {
  const { addToast } = useToast();
  const isEdit = !!macro.id;
  const [draft, setDraft] = useState({
    title: macro.title || '',
    body: macro.body || '',
    category: macro.category || '',
    scope: macro.scope || 'PUBLIC',
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!draft.title.trim() || !draft.body.trim()) return addToast('Judul + body wajib diisi', 'error');
    setBusy(true);
    try {
      const payload = {
        title: draft.title.trim(),
        body: draft.body,
        category: draft.category || null,
        scope: draft.scope,
      };
      if (isEdit) await api.put(`/api/admin/macros/${macro.id}`, payload);
      else await api.post('/api/admin/macros', payload);
      addToast(isEdit ? 'Macro disimpan' : 'Macro dibuat', 'success');
      onSaved();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={isEdit ? 'Edit Macro' : 'Macro Baru'} onClose={onClose}>
      <form onSubmit={submit}>
        <label style={{ fontSize: 13, fontWeight: 600 }}>Judul</label>
        <input className={styles.searchInput} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="cth: Refund prosedur 7 hari" style={{ width: '100%', marginTop: 4, marginBottom: 12 }} />

        <div style={{ display: 'flex', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Kategori</label>
            <select className={styles.filterSelect} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              style={{ width: '100%', marginTop: 4 }}>
              <option value="">— Tanpa kategori —</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Scope</label>
            <select className={styles.filterSelect} value={draft.scope} onChange={(e) => setDraft({ ...draft, scope: e.target.value })}
              style={{ width: '100%', marginTop: 4 }}>
              <option value="PUBLIC">PUBLIC — semua admin</option>
              <option value="PERSONAL">PERSONAL — hanya saya</option>
            </select>
          </div>
        </div>

        <label style={{ fontSize: 13, fontWeight: 600 }}>Body</label>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
          Bisa pakai: <code>{'{{userName}}'}</code>, <code>{'{{userEmail}}'}</code>, <code>{'{{ticketId}}'}</code>, <code>{'{{subject}}'}</code>
        </div>
        <textarea
          className="form-input"
          rows={8}
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
          maxLength={5000}
          style={{ width: '100%', resize: 'vertical', border: '1px solid #e2e8f0', borderRadius: 6, padding: 10, fontSize: 13, marginBottom: 14 }}
        />

        <div className={styles.formActions}>
          <button type="button" className={styles.actionBtn} onClick={onClose}>Batal</button>
          <button type="submit" className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} disabled={busy}>{busy ? 'Menyimpan…' : (isEdit ? 'Simpan' : 'Buat Macro')}</button>
        </div>
      </form>
    </Modal>
  );
}
