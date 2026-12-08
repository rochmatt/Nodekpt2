'use client';

/**
 * Admin cover-image grid for auto-synced reseller packages (HostHatch /
 * WebHorizon). One card per region product: 16:10 thumb, click to replace,
 * small × to clear.
 *
 * REPLACE-semantics on purpose. The sync seeds a generated SVG placeholder and
 * the seller-side uploader APPENDS, so an upload there lands at sortOrder 1 and
 * the placeholder keeps winning as the cover — looks like nothing happened.
 * The endpoint behind this wipes and re-inserts at sortOrder 0.
 *
 * Packages carrying the generated placeholder are badged so it's obvious at a
 * glance which regions still need real art.
 */
import { useEffect, useState, useCallback } from 'react';
import { Upload, ImageOff, Loader2, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useImageCrop } from './ImageCropDialog';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (u) => (!u ? null : u.startsWith('http') ? u : `${API_BASE}${u}`);
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

export default function PackageCoverGrid({ basePath, title = 'Cover Produk', hint }) {
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const [cropDialog, cropFile] = useImageCrop();

  const load = useCallback(() => {
    api.get(`${basePath}/packages`)
      .then((r) => setItems(r.items || []))
      .catch((e) => setMsg({ type: 'err', text: e.message || 'Gagal memuat daftar produk' }));
  }, [basePath]);

  useEffect(() => { load(); }, [load]);

  async function upload(pkg, picked) {
    if (picked.size > 10 * 1024 * 1024) {
      setMsg({ type: 'err', text: `${picked.name} lebih dari 10 MB.` });
      return;
    }
    const file = await cropFile(picked);
    if (!file) return;
    setBusy(pkg.id); setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`${basePath}/packages/${pkg.id}/cover`, fd);
      setMsg({ type: 'ok', text: `Cover "${pkg.name}" diperbarui. Kartu marketplace ikut berubah dalam ~5 menit (cache CDN).` });
      load();
    } catch (e) {
      setMsg({ type: 'err', text: e.message || 'Upload gagal' });
    } finally { setBusy(null); }
  }

  async function remove(pkg) {
    setBusy(pkg.id); setMsg(null);
    try {
      await api.delete(`${basePath}/packages/${pkg.id}/cover`);
      setMsg({ type: 'ok', text: `Cover "${pkg.name}" dihapus — produk ini SEMBUNYI dari marketplace sampai ada gambar lagi (sync akan membuat placeholder otomatis).` });
      load();
    } catch (e) {
      setMsg({ type: 'err', text: e.message || 'Gagal menghapus cover' });
    } finally { setBusy(null); }
  }

  if (items === null) {
    return <div style={{ padding: 16, color: '#64748b', fontSize: 13 }}>Memuat produk…</div>;
  }

  const pending = items.filter((i) => i.generated).length;

  return (
    <section style={{ background: '#fff', border: '1px solid #e8edf2', borderRadius: 14, padding: 18, marginTop: 20 }}>
      {cropDialog}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>{title}</h2>
        {pending > 0 && (
          <span style={{ fontSize: 11, fontWeight: 600, color: '#92400e', background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 999, padding: '2px 8px' }}>
            {pending} masih placeholder
          </span>
        )}
      </div>
      <p style={{ margin: '0 0 14px', fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
        {hint || 'Klik gambar untuk mengganti cover produk. Gambar lama otomatis diganti (bukan ditambah), jadi yang baru langsung jadi cover.'}
        {' '}Rasio ideal 16:10 · JPG/PNG/WEBP/GIF · maks 10 MB · otomatis di-resize + dikonversi ke WebP.
      </p>

      {msg && (
        <div style={{
          marginBottom: 12, padding: '8px 12px', borderRadius: 8, fontSize: 12.5, lineHeight: 1.5,
          background: msg.type === 'ok' ? '#ecfdf5' : '#fef2f2',
          border: `1px solid ${msg.type === 'ok' ? '#6ee7b7' : '#fca5a5'}`,
          color: msg.type === 'ok' ? '#065f46' : '#b91c1c',
        }}>{msg.text}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 14 }}>
        {items.map((p) => {
          const inputId = `cover-${p.id}`;
          const isBusy = busy === p.id;
          return (
            <div key={p.id} style={{ border: '1px solid #e8edf2', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
              <div style={{ position: 'relative', aspectRatio: '16 / 10', background: '#f8fafc' }}>
                <label htmlFor={inputId} title="Klik untuk mengganti cover" style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: '100%', height: '100%', cursor: isBusy ? 'wait' : 'pointer',
                }}>
                  {p.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={absUrl(p.cover)} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <Upload size={20} color="#94a3b8" />
                  )}
                </label>
                {isBusy && (
                  <div style={{
                    position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'rgba(255,255,255,.7)',
                  }}><Loader2 size={18} className="spin" color="#0d9488" /></div>
                )}
                {p.generated && !isBusy && (
                  <span title="Masih memakai placeholder yang dibuat otomatis oleh sync" style={{
                    position: 'absolute', top: 6, left: 6, display: 'inline-flex', alignItems: 'center', gap: 4,
                    fontSize: 10, fontWeight: 700, color: '#92400e', background: 'rgba(254,243,199,.95)',
                    border: '1px solid #fde68a', borderRadius: 999, padding: '2px 7px',
                  }}><Sparkles size={10} /> placeholder</span>
                )}
                {p.cover && !isBusy && (
                  <button type="button" onClick={() => remove(p)} title="Hapus cover"
                    style={{
                      position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 999,
                      border: '1px solid #fecaca', background: 'rgba(255,255,255,.95)', color: '#dc2626',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
                    }}><ImageOff size={11} /></button>
                )}
                <input id={inputId} type="file" accept={ACCEPT} style={{ display: 'none' }} disabled={isBusy}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(p, f); e.target.value = ''; }} />
              </div>
              <div style={{ padding: '8px 10px 10px' }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#0f172a', lineHeight: 1.3 }}>{p.name}</div>
                <div style={{ marginTop: 2, fontSize: 11, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{p.location || '—'}</span>
                  {!p.isActive && <span style={{ color: '#b45309', fontWeight: 600 }}>· nonaktif</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {!items.length && <div style={{ fontSize: 13, color: '#64748b' }}>Belum ada produk untuk provider ini.</div>}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} .spin{animation:spin 1s linear infinite}`}</style>
    </section>
  );
}
