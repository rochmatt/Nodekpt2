'use client';

/**
 * Admin CMS page manager. List + markdown editor (mode: 'list' | 'edit').
 * Mirrors /admin/blog; adds a "show in footer" toggle + sort order.
 */

import { useCallback, useEffect, useState } from 'react';
import { FileText, Plus, Pencil, Trash2, Eye, EyeOff, ArrowLeft, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import LegalRenderer from '../../components/LegalRenderer';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const EMPTY = { title: '', slug: '', body: '', seoTitle: '', seoDescription: '', status: 'DRAFT', showInFooter: false, sortOrder: 0 };

export default function AdminPagesPage() {
  const [mode, setMode] = useState('list');
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [busy, setBusy] = useState(null);
  const [showPreview, setShowPreview] = useState(true);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    try { setPages((await api.get('/api/admin/pages')).pages || []); }
    catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);
  useEffect(() => { load(); }, [load]);

  function startCreate() { setForm(EMPTY); setEditId(null); setMode('edit'); }
  async function startEdit(id) {
    setBusy('load-' + id);
    try {
      const p = (await api.get(`/api/admin/pages/${id}`)).page;
      setForm({
        title: p.title || '', slug: p.slug || '', body: p.body || '',
        seoTitle: p.seoTitle || '', seoDescription: p.seoDescription || '',
        status: p.status || 'DRAFT', showInFooter: !!p.showInFooter, sortOrder: p.sortOrder || 0,
      });
      setEditId(id); setMode('edit');
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setBusy(null); }
  }

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function save(publish) {
    if (!form.title.trim()) return addToast('Judul wajib diisi', 'error');
    if (!form.body.trim()) return addToast('Konten wajib diisi', 'error');
    setBusy('save');
    const payload = { ...form, status: publish ? 'PUBLISHED' : (editId ? form.status : 'DRAFT') };
    try {
      if (editId) { await api.put(`/api/admin/pages/${editId}`, payload); addToast(publish ? 'Halaman dipublish' : 'Perubahan disimpan', 'success'); }
      else { await api.post('/api/admin/pages', payload); addToast(publish ? 'Halaman dibuat & dipublish' : 'Draft tersimpan', 'success'); }
      await load(); setMode('list');
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); }
    finally { setBusy(null); }
  }

  async function togglePublish(p) {
    setBusy('pub-' + p.id);
    try { await api.post(`/api/admin/pages/${p.id}/publish`, { publish: p.status !== 'PUBLISHED' }); await load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }
  async function del(p) {
    if (!confirm(`Hapus halaman "${p.title}" permanen?`)) return;
    setBusy('del-' + p.id);
    try { await api.delete(`/api/admin/pages/${p.id}`); addToast('Halaman dihapus', 'success'); await load(); }
    catch (e) { addToast(e.message || 'Gagal hapus', 'error'); }
    finally { setBusy(null); }
  }

  if (loading) return <PageSkeleton />;

  if (mode === 'edit') {
    return (
      <>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileText size={24} color="#0d9488" /> {editId ? 'Edit Halaman' : 'Halaman Baru'}
          </h1>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => setMode('list')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 16 }}>
          <ArrowLeft size={15} /> Kembali ke daftar
        </button>

        <style>{`
          .pageEditGrid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start; }
          .pageEditGrid[data-preview="0"] { grid-template-columns: 1fr; }
          @media (max-width: 768px) { .pageEditGrid { grid-template-columns: 1fr !important; } }
          .pageForm .form-input { width: 100%; box-sizing: border-box; }
        `}</style>

        <div className="pageEditGrid" data-preview={showPreview ? '1' : '0'}>
          <div className={`${styles.card} pageForm`}>
            <Field label="Judul">
              <input className="form-input" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Tentang Kami, FAQ, …" style={{ fontSize: 16, fontWeight: 600 }} />
            </Field>
            <Field label="Slug (opsional — auto dari judul)">
              <input className="form-input" value={form.slug} onChange={(e) => set({ slug: e.target.value })} placeholder="tentang-kami" style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }} />
            </Field>
            <Field label="Konten (Markdown)">
              <textarea className="form-input" value={form.body} onChange={(e) => set({ body: e.target.value })} rows={18}
                placeholder={'# Judul\n\nParagraf...\n\n## Subjudul\n\n- poin 1\n- poin 2'} style={{ resize: 'vertical', fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.6 }} />
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>Markdown: # heading, **tebal**, *miring*, - list, [teks](url). Link hanya https.</div>
            </Field>

            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.showInFooter} onChange={(e) => set({ showInFooter: e.target.checked })} />
                Tampilkan di footer
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                Urutan
                <input type="number" className="form-input" value={form.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })} style={{ width: 80, padding: '6px 8px' }} />
              </label>
            </div>

            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#64748b' }}>SEO (opsional)</summary>
              <div style={{ marginTop: 10 }}>
                <Field label="SEO Title"><input className="form-input" value={form.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} placeholder="Default: judul" /></Field>
                <Field label="SEO Description"><textarea className="form-input" value={form.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} rows={2} style={{ resize: 'vertical' }} /></Field>
              </div>
            </details>

            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <button className="btn btn-secondary" onClick={() => save(false)} disabled={busy === 'save'}>{busy === 'save' ? 'Menyimpan…' : 'Simpan Draft'}</button>
              <button className="btn btn-primary" onClick={() => save(true)} disabled={busy === 'save'} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Eye size={15} /> Publish</button>
              <button className="btn btn-sm" onClick={() => setShowPreview((v) => !v)} style={{ marginLeft: 'auto' }}>{showPreview ? 'Sembunyikan preview' : 'Tampilkan preview'}</button>
            </div>
          </div>

          {showPreview && (
            <div className={styles.card} style={{ position: 'sticky', top: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>Preview</div>
              <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', margin: '0 0 12px' }}>{form.title || 'Judul halaman'}</h1>
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
                <LegalRenderer body={form.body || '_Konten preview akan muncul di sini…_'} />
              </div>
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FileText size={24} color="#0d9488" /> Halaman (Pages)
        </h1>
        <p className={styles.pageSubtitle}>Halaman statis custom (Tentang, FAQ, dll). Markdown, draft/publish, SEO.</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={startCreate} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Plus size={15} /> Halaman Baru</button>
      </div>

      <div className={styles.card}>
        {pages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
            <FileText size={40} color="#cbd5e1" />
            <div style={{ marginTop: 10, fontSize: 14 }}>Belum ada halaman. Klik "Halaman Baru".</div>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Judul</th><th>Status</th><th>Footer</th><th>Publish</th><th>Aksi</th></tr></thead>
              <tbody>
                {pages.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.title}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>/p/{p.slug}</div>
                    </td>
                    <td>
                      <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 700, borderRadius: 999, background: p.status === 'PUBLISHED' ? '#d1fae5' : '#fef3c7', color: p.status === 'PUBLISHED' ? '#065f46' : '#92400e' }}>{p.status}</span>
                    </td>
                    <td>{p.showInFooter ? '✓' : '—'}</td>
                    <td>{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm" style={{ marginRight: 4 }} title="Lihat"><ExternalLink size={12} /></a>
                      <button className="btn btn-secondary btn-sm" onClick={() => startEdit(p.id)} disabled={busy === 'load-' + p.id} style={{ marginRight: 4 }}><Pencil size={12} /> Edit</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => togglePublish(p)} disabled={busy === 'pub-' + p.id} style={{ marginRight: 4 }} title={p.status === 'PUBLISHED' ? 'Jadikan draft' : 'Publish'}>{p.status === 'PUBLISHED' ? <EyeOff size={12} /> : <Eye size={12} />}</button>
                      <button className="btn btn-sm" onClick={() => del(p)} disabled={busy === 'del-' + p.id} style={{ background: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' }}><Trash2 size={12} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label className="form-label" style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600, color: '#334155' }}>{label}</label>
      {children}
    </div>
  );
}
