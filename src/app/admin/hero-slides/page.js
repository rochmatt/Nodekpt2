'use client';

/**
 * Admin hero slider manager. Two slide kinds:
 *   - AD    = paid advertiser slot (rendered first when enabled)
 *   - HOUSE = admin/platform fallback (rendered when no AD enabled)
 *
 * Single page with a kind filter (Semua / Iklan / Cadangan) and an inline
 * editor on the right. Image upload via /api/admin/hero-slides/image; the
 * returned URL is stored in the slide row's imageUrl.
 */

import { useCallback, useEffect, useState } from 'react';
import { Megaphone, Plus, Pencil, Trash2, Eye, EyeOff, ArrowUp, ArrowDown, ExternalLink, Upload, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const EMPTY = { kind: 'AD', imageUrl: '', linkUrl: '', alt: '', enabled: true, sortOrder: 0, advertiserName: '', notes: '' };
const KIND_LABEL = { AD: 'Iklan', HOUSE: 'Cadangan' };
const KIND_COLOR = { AD: { bg: '#eff6ff', fg: '#1e40af', border: '#bfdbfe' }, HOUSE: { bg: '#f1f5f9', fg: '#475569', border: '#cbd5e1' } };

export default function AdminHeroSlidesPage() {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [editing, setEditing] = useState(null); // null = none, 'new' = create, else slide.id
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(null);
  const [uploading, setUploading] = useState(false);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    try { setSlides((await api.get('/api/admin/hero-slides')).slides || []); }
    catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);
  useEffect(() => { load(); }, [load]);

  function startCreate() { setForm(EMPTY); setEditing('new'); }
  function startEdit(s) {
    setForm({
      kind: s.kind, imageUrl: s.imageUrl, linkUrl: s.linkUrl,
      alt: s.alt || '', enabled: !!s.enabled, sortOrder: s.sortOrder || 0,
      advertiserName: s.advertiserName || '', notes: s.notes || '',
    });
    setEditing(s.id);
  }
  function cancelEdit() { setEditing(null); setForm(EMPTY); }
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function uploadImage(file) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const d = await api.post('/api/admin/hero-slides/image', fd);
      set({ imageUrl: d.url });
      addToast('Gambar terupload', 'success');
    } catch (e) { addToast(e.message || 'Gagal upload', 'error'); }
    finally { setUploading(false); }
  }

  async function save() {
    if (!form.imageUrl) { addToast('Upload gambar dulu', 'error'); return; }
    if (!form.linkUrl) { addToast('Link tujuan wajib diisi', 'error'); return; }
    setBusy('save');
    try {
      if (editing === 'new') {
        await api.post('/api/admin/hero-slides', form);
        addToast('Slide ditambahkan', 'success');
      } else {
        await api.put(`/api/admin/hero-slides/${editing}`, form);
        addToast('Slide tersimpan', 'success');
      }
      cancelEdit();
      load();
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); }
    finally { setBusy(null); }
  }

  async function toggle(s) {
    setBusy('toggle-' + s.id);
    try { await api.put(`/api/admin/hero-slides/${s.id}`, { enabled: !s.enabled }); load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  async function remove(s) {
    if (!confirm(`Hapus slide ini? Tindakan permanen.`)) return;
    setBusy('del-' + s.id);
    try { await api.delete(`/api/admin/hero-slides/${s.id}`); addToast('Slide dihapus', 'success'); load(); }
    catch (e) { addToast(e.message || 'Gagal hapus', 'error'); }
    finally { setBusy(null); }
  }

  async function move(s, dir) {
    setBusy('move-' + s.id);
    try { await api.put(`/api/admin/hero-slides/${s.id}`, { sortOrder: (s.sortOrder || 0) + dir }); load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  const visible = slides.filter((s) => filter === 'ALL' || s.kind === filter);
  const adCount = slides.filter((s) => s.kind === 'AD' && s.enabled).length;
  const houseCount = slides.filter((s) => s.kind === 'HOUSE' && s.enabled).length;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Megaphone size={22} strokeWidth={2} color="#0d9488" /> Hero Slider / Iklan
        </h1>
        <p className={styles.pageSubtitle}>
          Slide tipe <strong>Iklan</strong> tampil pertama; <strong>Cadangan</strong> tampil otomatis bila tidak ada iklan aktif.
          {' '}Saat ini aktif: <strong>{adCount}</strong> iklan, <strong>{houseCount}</strong> cadangan.
        </p>
      </div>

      {/* Filter tabs + add button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ display: 'inline-flex', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 9, padding: 3 }}>
          {[
            { k: 'ALL', label: `Semua (${slides.length})` },
            { k: 'AD', label: `Iklan (${slides.filter((s) => s.kind === 'AD').length})` },
            { k: 'HOUSE', label: `Cadangan (${slides.filter((s) => s.kind === 'HOUSE').length})` },
          ].map((t) => (
            <button key={t.k} type="button" onClick={() => setFilter(t.k)}
              style={{
                padding: '7px 14px', borderRadius: 7, border: 'none', cursor: 'pointer',
                background: filter === t.k ? '#0d9488' : 'transparent',
                color: filter === t.k ? '#fff' : '#475569',
                fontSize: 13, fontWeight: 600,
              }}>{t.label}</button>
          ))}
        </div>
        <button type="button" onClick={startCreate} className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Plus size={15} /> Tambah slide
        </button>
      </div>

      <style>{`@media (max-width: 768px) { .heroSlidesGrid { grid-template-columns: 1fr !important; } }`}</style>
      <div className="heroSlidesGrid" style={{ display: 'grid', gridTemplateColumns: editing ? 'minmax(0, 1fr) minmax(0, 420px)' : '1fr', gap: 16, alignItems: 'start' }}>
        {/* List */}
        <div className={styles.card}>
          {loading ? (
            <PageSkeleton />
          ) : visible.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}><Megaphone size={36} color="#cbd5e1" /></div>
              <div className={styles.emptyTitle}>Belum ada slide</div>
              <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Klik &quot;Tambah slide&quot; untuk mulai.</div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {visible.map((s) => {
                const k = KIND_COLOR[s.kind] || KIND_COLOR.HOUSE;
                return (
                  // grid-1-sm: thumbnail, details and actions stack on a phone (the details column
                  // was squeezed to ~15px between the 110px thumbnail and five icon buttons).
                  <div key={s.id} className="grid-1-sm" style={{
                    display: 'grid', gridTemplateColumns: '110px minmax(0, 1fr) auto', gap: 14, padding: 10,
                    border: '1px solid #e2e8f0', borderRadius: 10, background: s.enabled ? '#fff' : '#f8fafc',
                    opacity: s.enabled ? 1 : 0.72,
                  }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.imageUrl} alt={s.alt || ''} style={{ width: 110, height: 62, objectFit: 'cover', borderRadius: 7, background: '#f1f5f9' }} />
                    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em',
                          background: k.bg, color: k.fg, border: `1px solid ${k.border}`,
                          padding: '2px 8px', borderRadius: 4,
                        }}>{KIND_LABEL[s.kind]}</span>
                        {s.advertiserName && <span style={{ fontSize: 12.5, fontWeight: 600, color: '#0f172a' }}>{s.advertiserName}</span>}
                        <span style={{ fontSize: 11.5, color: '#94a3b8' }}>order #{s.sortOrder}</span>
                        <span style={{ fontSize: 11.5, color: '#0d9488' }}>{s.clickCount || 0} klik</span>
                      </div>
                      <a href={s.linkUrl} target="_blank" rel="noopener noreferrer"
                        style={{ fontSize: 12, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 4, wordBreak: 'break-all' }}>
                        <ExternalLink size={11} /> {s.linkUrl}
                      </a>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <button type="button" onClick={() => move(s, -1)} disabled={busy === 'move-' + s.id}
                        title="Urutkan ke atas" className="iconBtn" style={iconBtn}><ArrowUp size={14} /></button>
                      <button type="button" onClick={() => move(s, 1)} disabled={busy === 'move-' + s.id}
                        title="Urutkan ke bawah" className="iconBtn" style={iconBtn}><ArrowDown size={14} /></button>
                      <button type="button" onClick={() => toggle(s)} disabled={busy === 'toggle-' + s.id}
                        title={s.enabled ? 'Nonaktifkan' : 'Aktifkan'} className="iconBtn" style={iconBtn}>
                        {s.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <button type="button" onClick={() => startEdit(s)} title="Edit" className="iconBtn" style={iconBtn}><Pencil size={14} /></button>
                      <button type="button" onClick={() => remove(s)} disabled={busy === 'del-' + s.id}
                        title="Hapus" className="iconBtn" style={{ ...iconBtn, color: '#dc2626' }}><Trash2 size={14} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Editor */}
        {editing && (
          <div className={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <h3 className={styles.cardTitle} style={{ margin: 0 }}>{editing === 'new' ? 'Tambah Slide' : 'Edit Slide'}</h3>
              <button type="button" onClick={cancelEdit} className="iconBtn" style={iconBtn} aria-label="Tutup"><X size={15} /></button>
            </div>

            <Field label="Tipe slide">
              <select className="form-input" value={form.kind} onChange={(e) => set({ kind: e.target.value })} style={{ width: '100%' }}>
                <option value="AD">Iklan (advertiser)</option>
                <option value="HOUSE">Cadangan / House (fallback admin)</option>
              </select>
            </Field>

            <Field label="Gambar slide" hint="Rasio 16:6, ukuran rekomendasi 1920×720 px. Maks 8 MB.">
              {form.imageUrl ? (
                <div style={{ position: 'relative', borderRadius: 9, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.imageUrl} alt="" style={{ width: '100%', display: 'block', maxHeight: 180, objectFit: 'cover' }} />
                  <button type="button" onClick={() => set({ imageUrl: '' })} aria-label="Hapus gambar"
                    style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(15,23,42,0.7)', color: '#fff', border: 'none', borderRadius: 6, padding: 4, cursor: 'pointer', display: 'inline-flex' }}>
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <label style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  gap: 6, padding: 24, border: '1px dashed #cbd5e1', borderRadius: 9, cursor: 'pointer',
                  background: '#f8fafc', color: '#64748b',
                }}>
                  <Upload size={20} />
                  <span style={{ fontSize: 13 }}>{uploading ? 'Mengunggah…' : 'Klik untuk pilih gambar'}</span>
                  <input type="file" accept="image/*" hidden onChange={(e) => uploadImage(e.target.files?.[0])} />
                </label>
              )}
            </Field>

            <Field label="Link tujuan (saat slide diklik)">
              <input className="form-input" value={form.linkUrl} onChange={(e) => set({ linkUrl: e.target.value })}
                placeholder="https://… atau /marketplace" style={{ width: '100%' }} />
            </Field>

            <Field label="Alt text" hint="Untuk pembaca layar & SEO.">
              <input className="form-input" value={form.alt} onChange={(e) => set({ alt: e.target.value })}
                placeholder="mis. Promo akhir tahun: diskon 30% semua paket VPS" style={{ width: '100%' }} />
            </Field>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10 }}>
              <Field label="Nama advertiser (opsional)">
                <input className="form-input" value={form.advertiserName} onChange={(e) => set({ advertiserName: e.target.value })}
                  placeholder="mis. PT Acme" style={{ width: '100%' }} />
              </Field>
              <Field label="Urutan">
                <input type="number" className="form-input" value={form.sortOrder}
                  onChange={(e) => set({ sortOrder: Number(e.target.value) || 0 })} style={{ width: '100%' }} />
              </Field>
            </div>

            <Field label="Catatan internal (opsional)" hint="Tidak ditampilkan ke publik.">
              <textarea className="form-input" value={form.notes} onChange={(e) => set({ notes: e.target.value })}
                rows={2} placeholder="mis. kontrak Q1, exp 31 Mar" style={{ width: '100%', resize: 'vertical' }} />
            </Field>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
              Aktifkan slide ini
            </label>

            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={save} disabled={busy === 'save'} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                {busy === 'save' ? 'Menyimpan…' : 'Simpan slide'}
              </button>
              <button type="button" onClick={cancelEdit} className="btn btn-secondary btn-sm">Batal</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const iconBtn = {
  width: 28, height: 28, padding: 0, border: '1px solid #e2e8f0', borderRadius: 6,
  background: '#fff', color: '#475569', cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
};

function Field({ label, hint, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 5, color: '#0f172a' }}>{label}</label>
      {children}
      {hint && <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 4 }}>{hint}</div>}
    </div>
  );
}
