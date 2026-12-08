'use client';

/**
 * PackageImageManager — seller-side gallery editor for a single package.
 *
 * Loads the package's images, lets the seller upload more (multipart),
 * reorder them (the first image is the marketplace cover), and delete them.
 * All mutations hit the package-scoped image endpoints under
 * /api/seller/packages/:id/images and take effect immediately — this is
 * independent of the package create/update form, so it only renders for a
 * package that already exists (has an id).
 */

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ImagePlus, Trash2, ChevronLeft, ChevronRight, Star, AlertCircle, Info } from 'lucide-react';
import { api } from '../lib/api';
import { PRODUCT_IMAGE_ASPECT_RATIO, PRODUCT_IMAGE_RECOMMENDED_SIZE } from '../lib/productImages';
import { useImageCrop } from './ImageCropDialog';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
// 10 MB — server auto-resizes + re-encodes as WEBP, so sellers can upload
// full-res originals and the pipeline downsizes them server-side.
const MAX_MB = 10;
// Stored URLs use this site's /api proxy unless a separate API origin is configured.
function absUrl(url) {
  return url?.startsWith('http') ? url : `${API_BASE}${url}`;
}

export default function PackageImageManager({ packageId, required = false }) {
  const t = useTranslations('packageImages');
  const inputRef = useRef(null);
  const [cropDialog, cropFile] = useImageCrop();
  const [images, setImages] = useState([]);
  const [max, setMax] = useState(10);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      const r = await api.get(`/api/seller/packages/${packageId}/images`);
      setImages(r.images || []);
      if (r.max) setMax(r.max);
    } catch {
      /* ignore — empty gallery is fine */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (packageId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  async function handleFiles(e) {
    setError('');
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (images.length + files.length > max) {
      setError(t('maxImages', { max, count: images.length }));
      e.target.value = '';
      return;
    }
    const tooBig = files.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig) {
      setError(t('tooLarge', { name: tooBig.name, mb: MAX_MB }));
      e.target.value = '';
      return;
    }
    const badType = files.find((f) => !ALLOWED.includes(f.type));
    if (badType) {
      setError(t('badFormat', { type: badType.type || t('unknownType') }));
      e.target.value = '';
      return;
    }

    const input = e.target;
    // One crop dialog at a time; a cancelled file is skipped, the rest still upload.
    const ready = [];
    for (const f of files) {
      const out = await cropFile(f);
      if (out) ready.push(out);
    }
    if (ready.length === 0) { input.value = ''; return; }

    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of ready) fd.append('files', f, f.name);
      const r = await api.post(`/api/seller/packages/${packageId}/images`, fd);
      setImages(r.images || []);
    } catch (err) {
      setError(err.message || t('uploadFailed'));
    } finally {
      setUploading(false);
      input.value = '';
    }
  }

  async function persistOrder(next) {
    setImages(next); // optimistic
    setBusy(true);
    try {
      const r = await api.put(`/api/seller/packages/${packageId}/images/reorder`, {
        order: next.map((i) => i.id),
      });
      if (r.images) setImages(r.images);
    } catch (err) {
      setError(err.message || t('reorderFailed'));
      load(); // resync on failure
    } finally {
      setBusy(false);
    }
  }

  function move(idx, dir) {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    const next = images.slice();
    [next[idx], next[target]] = [next[target], next[idx]];
    persistOrder(next);
  }

  async function remove(id) {
    setBusy(true);
    setError('');
    try {
      await api.delete(`/api/seller/packages/${packageId}/images/${id}`);
      setImages((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setError(err.message || t('removeFailed'));
    } finally {
      setBusy(false);
    }
  }

  const full = images.length >= max;
  const missing = required && !loading && images.length === 0;

  return (
    <div data-package-images style={{
      background: missing ? '#fef2f2' : '#f8fafc',
      borderRadius: 8,
      border: `1px solid ${missing ? '#fca5a5' : '#e2e8f0'}`,
      padding: 12,
    }}>
      {cropDialog}
      {/* Required-state callout — only shown when no image is uploaded yet
          and the consumer flagged this field as required. */}
      {missing && (
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 8,
          padding: '8px 10px', marginBottom: 10,
          background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: 8,
          fontSize: 12, color: '#991b1b',
        }}>
          <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{t('requiredTitle')}</strong> {t('requiredBody')}
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED.join(',')}
        multiple
        onChange={handleFiles}
        style={{ display: 'none' }}
      />

      {/* Resolution tip — prominent so sellers don't upload blurry/oversize art. */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 8,
        padding: '8px 10px', marginBottom: 10,
        background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 8,
        fontSize: 12, color: '#0f766e',
      }}>
        <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          {t.rich('tip', { res: PRODUCT_IMAGE_RECOMMENDED_SIZE, b: (c) => <strong>{c}</strong> })}
          <div style={{ marginTop: 4, color: '#0e7490' }}>
            {t('tipLarge', { mb: MAX_MB })}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading || busy || full}
          className="btn btn-sm"
          style={{
            background: '#0d9488', color: '#fff', border: 'none',
            display: 'inline-flex', alignItems: 'center', gap: 6,
            opacity: full ? 0.5 : 1, cursor: full ? 'not-allowed' : 'pointer',
          }}
        >
          <ImagePlus size={14} />
          {uploading ? t('uploading') : images.length === 0 ? t('addImages') : t('addMore')}
        </button>
        <span style={{ fontSize: 11, color: '#94a3b8' }}>
          {t('meta', { count: images.length, max, mb: MAX_MB })}
        </span>
      </div>

      {error && (
        <div style={{
          marginTop: 8, padding: 8, background: '#fee2e2', border: '1px solid #fecaca',
          borderRadius: 6, fontSize: 12, color: '#991b1b',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {loading ? (
        <div style={{ padding: 12, fontSize: 13, color: '#64748b' }}>{t('loading')}</div>
      ) : images.length === 0 ? (
        <div style={{ padding: '14px 4px 4px', fontSize: 12, color: '#94a3b8' }}>
          {t('empty')}
        </div>
      ) : (
        <div style={{
          marginTop: 12, display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10,
        }}>
          {images.map((img, idx) => (
            <div key={img.id} style={{
              position: 'relative', borderRadius: 8, overflow: 'hidden',
              border: `1px solid ${idx === 0 ? '#0d9488' : '#e2e8f0'}`,
              background: '#fff',
            }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={absUrl(img.url)}
                alt={img.alt || t('imageAlt', { n: idx + 1 })}
                style={{ width: '100%', aspectRatio: PRODUCT_IMAGE_ASPECT_RATIO, objectFit: 'contain', display: 'block' }}
              />
              {idx === 0 && (
                <span style={{
                  position: 'absolute', top: 6, left: 6,
                  background: '#0d9488', color: '#fff', fontSize: 10, fontWeight: 700,
                  padding: '2px 7px', borderRadius: 999,
                  display: 'inline-flex', alignItems: 'center', gap: 3,
                }}>
                  <Star size={10} fill="#fff" /> {t('cover')}
                </span>
              )}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '5px 6px', borderTop: '1px solid #f1f5f9',
              }}>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button type="button" title={t('moveLeft')} aria-label={t('moveLeft')} onClick={() => move(idx, -1)} disabled={idx === 0 || busy}
                    style={iconBtn(idx === 0 || busy)}>
                    <ChevronLeft size={15} />
                  </button>
                  <button type="button" title={t('moveRight')} aria-label={t('moveRight')} onClick={() => move(idx, 1)} disabled={idx === images.length - 1 || busy}
                    style={iconBtn(idx === images.length - 1 || busy)}>
                    <ChevronRight size={15} />
                  </button>
                </div>
                <button type="button" title={t('remove')} aria-label={t('remove')} onClick={() => remove(img.id)} disabled={busy}
                  style={{ ...iconBtn(busy), color: '#dc2626' }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function iconBtn(disabled) {
  return {
    border: 'none', background: 'transparent',
    cursor: disabled ? 'not-allowed' : 'pointer',
    color: disabled ? '#cbd5e1' : '#475569',
    padding: 3, display: 'inline-flex', alignItems: 'center',
  };
}
