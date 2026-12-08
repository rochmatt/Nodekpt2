'use client';

/**
 * Admin blog manager. List + markdown editor in one page (mode: 'list' | 'edit').
 * Reuses LegalRenderer for the live markdown preview so admin sees exactly what
 * the public site renders.
 */

import { useCallback, useEffect, useState } from 'react';
import { Newspaper, Plus, Pencil, Trash2, Eye, EyeOff, ArrowLeft, Upload, ExternalLink, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ClassicEditor from '../../components/ClassicEditor';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (u) => (!u ? '' : u.startsWith('http') ? u : `${API_BASE}${u}`);

const EMPTY = { title: '', slug: '', excerpt: '', body: '', coverImage: '', tags: '', seoTitle: '', seoDescription: '', status: 'DRAFT' };

export default function AdminBlogPage() {
  const [mode, setMode] = useState('list');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [busy, setBusy] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    try {
      const d = await api.get('/api/admin/blog');
      setPosts(d.posts || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  function startCreate() { setForm(EMPTY); setEditId(null); setMode('edit'); }
  async function startEdit(id) {
    setBusy('load-' + id);
    try {
      const d = await api.get(`/api/admin/blog/${id}`);
      const p = d.post;
      setForm({
        title: p.title || '', slug: p.slug || '', excerpt: p.excerpt || '', body: p.body || '',
        coverImage: p.coverImage || '', tags: (p.tags || []).join(', '),
        seoTitle: p.seoTitle || '', seoDescription: p.seoDescription || '', status: p.status || 'DRAFT',
      });
      setEditId(id);
      setMode('edit');
    } catch (e) { addToast(e.message || 'Gagal memuat post', 'error'); }
    finally { setBusy(null); }
  }

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function save(publish) {
    if (!form.title.trim()) return addToast('Judul wajib diisi', 'error');
    if (!form.body.trim()) return addToast('Konten wajib diisi', 'error');
    setBusy('save');
    const payload = {
      ...form,
      tags: form.tags,
      status: publish ? 'PUBLISHED' : (editId ? form.status : 'DRAFT'),
    };
    try {
      if (editId) {
        await api.put(`/api/admin/blog/${editId}`, payload);
        addToast(publish ? 'Post dipublish' : 'Perubahan disimpan', 'success');
      } else {
        const d = await api.post('/api/admin/blog', payload);
        setEditId(d.post.id);
        addToast(publish ? 'Post dibuat & dipublish' : 'Draft tersimpan', 'success');
      }
      await load();
      setMode('list');
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); }
    finally { setBusy(null); }
  }

  async function togglePublish(p) {
    setBusy('pub-' + p.id);
    try {
      await api.post(`/api/admin/blog/${p.id}/publish`, { publish: p.status !== 'PUBLISHED' });
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  async function del(p) {
    if (!confirm(`Hapus post "${p.title}" permanen?`)) return;
    setBusy('del-' + p.id);
    try {
      await api.delete(`/api/admin/blog/${p.id}`);
      addToast('Post dihapus', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal hapus', 'error'); }
    finally { setBusy(null); }
  }

  async function uploadCover(file) {
    if (!file) return;
    setBusy('cover');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const d = await api.post('/api/admin/blog/cover', fd);
      set({ coverImage: d.url });
      addToast('Cover diunggah', 'success');
    } catch (e) { addToast(e.message || 'Gagal upload', 'error'); }
    finally { setBusy(null); }
  }

  if (loading) return <PageSkeleton />;

  // ---- Editor view ----
  if (mode === 'edit') {
    return (
      <>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Newspaper size={24} color="#0d9488" /> {editId ? 'Edit Post' : 'Post Baru'}
          </h1>
        </div>

        <button className="btn btn-secondary btn-sm" onClick={() => setMode('list')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 16 }}>
          <ArrowLeft size={15} /> Kembali ke daftar
        </button>

        <style>{`
          .blogForm { max-width: 900px; }
          .blogForm .form-input { width: 100%; box-sizing: border-box; }
          .blogForm textarea.form-input { line-height: 1.55; }
        `}</style>

        <div className={`${styles.card} blogForm`}>
          <Field label="Judul">
            <input className="form-input" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Judul post…" style={{ fontSize: 16, fontWeight: 600 }} />
          </Field>
          <Field label="Slug (opsional — auto dari judul)">
            <input className="form-input" value={form.slug} onChange={(e) => set({ slug: e.target.value })} placeholder="cara-pilih-vps" style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }} />
          </Field>
          <Field label="Ringkasan (excerpt)">
            <textarea className="form-input" value={form.excerpt} onChange={(e) => set({ excerpt: e.target.value })} rows={3} placeholder="Kalimat singkat untuk kartu & meta description…" style={{ resize: 'vertical' }} />
          </Field>
          <Field label="Cover Image">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {form.coverImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={absUrl(form.coverImage)} alt="cover" style={{ width: 120, height: 68, objectFit: 'cover', borderRadius: 8, border: '1px solid #e2e8f0' }} />
              )}
              <label className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <Upload size={14} /> {busy === 'cover' ? 'Mengunggah…' : 'Upload'}
                <input type="file" accept="image/*" hidden onChange={(e) => uploadCover(e.target.files?.[0])} />
              </label>
              {form.coverImage && <button className="btn btn-sm" onClick={() => set({ coverImage: '' })} style={{ color: '#dc2626' }}>Hapus</button>}
            </div>
          </Field>
          <Field label="Tags">
            <TagInput value={form.tags} onChange={(v) => set({ tags: v })} />
          </Field>
          <Field label="Konten">
            <ClassicEditor value={form.body} onChange={(html) => set({ body: html })} uploadUrl="/api/admin/blog/cover" />
          </Field>

          <details style={{ marginTop: 8 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#64748b' }}>SEO (opsional)</summary>
            <div style={{ marginTop: 10 }}>
              <Field label="SEO Title">
                <input className="form-input" value={form.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} placeholder="Default: judul post" />
              </Field>
              <Field label="SEO Description">
                <textarea className="form-input" value={form.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} rows={2} placeholder="Default: excerpt" style={{ resize: 'vertical' }} />
              </Field>
            </div>
          </details>

          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" onClick={() => save(false)} disabled={busy === 'save'}>
              {busy === 'save' ? 'Menyimpan…' : 'Simpan Draft'}
            </button>
            <button className="btn btn-primary" onClick={() => save(true)} disabled={busy === 'save'} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Eye size={15} /> Publish
            </button>
          </div>
        </div>
      </>
    );
  }

  // ---- List view ----
  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Newspaper size={24} color="#0d9488" /> Blog
        </h1>
        <p className={styles.pageSubtitle}>Tulis & kelola artikel blog. Markdown, draft/publish, SEO.</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={startCreate} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Plus size={15} /> Post Baru
        </button>
        <a href="/blog" target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ExternalLink size={14} /> Lihat blog publik
        </a>
      </div>

      <div className={styles.card}>
        {posts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
            <Newspaper size={40} color="#cbd5e1" />
            <div style={{ marginTop: 10, fontSize: 14 }}>Belum ada post. Klik "Post Baru" untuk mulai menulis.</div>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Judul</th><th>Status</th><th>Views</th><th>Publish</th><th>Aksi</th></tr></thead>
              <tbody>
                {posts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.title}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>/blog/{p.slug}</div>
                    </td>
                    <td>
                      <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 700, borderRadius: 999,
                        background: p.status === 'PUBLISHED' ? '#d1fae5' : '#fef3c7', color: p.status === 'PUBLISHED' ? '#065f46' : '#92400e' }}>
                        {p.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT'}
                      </span>
                    </td>
                    <td>{p.viewCount || 0}</td>
                    <td>{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => startEdit(p.id)} disabled={busy === 'load-' + p.id} style={{ marginRight: 4 }}>
                        <Pencil size={12} /> Edit
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => togglePublish(p)} disabled={busy === 'pub-' + p.id} style={{ marginRight: 4 }} title={p.status === 'PUBLISHED' ? 'Jadikan draft' : 'Publish'}>
                        {p.status === 'PUBLISHED' ? <EyeOff size={12} /> : <Eye size={12} />}
                      </button>
                      <button className="btn btn-sm" onClick={() => del(p)} disabled={busy === 'del-' + p.id} style={{ background: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' }}>
                        <Trash2 size={12} />
                      </button>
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

/**
 * WordPress-style tag input: type + Add (or Enter / comma), tags shown as
 * removable chips. Stored upstream as a comma-separated string for save
 * compatibility (the backend accepts either string or array).
 */
function TagInput({ value, onChange }) {
  const tags = (value || '').split(',').map((t) => t.trim()).filter(Boolean);
  const [input, setInput] = useState('');

  function add() {
    const t = input.trim().replace(/,+$/, '').trim();
    if (!t) { setInput(''); return; }
    if (!tags.some((x) => x.toLowerCase() === t.toLowerCase())) {
      onChange([...tags, t].join(', '));
    }
    setInput('');
  }
  function remove(t) { onChange(tags.filter((x) => x !== t).join(', ')); }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="form-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.keyCode === 229) return; // IME still composing (keyCode 229 covers Safari)
            if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
            else if (e.key === 'Backspace' && !input && tags.length) { remove(tags[tags.length - 1]); }
          }}
          placeholder="Ketik tag lalu Enter / klik Add…"
          style={{ flex: 1 }}
        />
        <button type="button" className="btn btn-secondary" onClick={add} disabled={!input.trim()}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Plus size={14} /> Add
        </button>
      </div>
      {tags.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {tags.map((t) => (
            <span key={t} style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: '#f0fdfa', color: '#0f766e', border: '1px solid #99f6e4',
              borderRadius: 999, padding: '4px 6px 4px 12px', fontSize: 13, fontWeight: 600,
            }}>
              {t}
              <button type="button" onClick={() => remove(t)} aria-label={`Hapus ${t}`}
                style={{ display: 'inline-flex', border: 'none', background: 'transparent', color: '#0d9488', cursor: 'pointer', padding: 0 }}>
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>Pisahkan dengan Enter atau koma. Klik × untuk hapus.</div>
    </div>
  );
}
