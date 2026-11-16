'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * ImageUploader — generic photo picker used by the profile pages for
 * avatars, store logos, and store cover banners.
 *
 * Renders a preview tile with Replace/Remove controls. The caller supplies
 * the upload + delete endpoints; this component handles the multipart POST,
 * passes the returned URL back via `onUploaded`, and confirms before delete.
 *
 * Props:
 *   currentUrl    — existing image URL (relative or absolute)
 *   uploadUrl     — endpoint accepting `file` field via POST multipart
 *   deleteUrl     — endpoint for DELETE (optional)
 *   onUploaded(url) — called with the new URL after a successful upload
 *   onRemoved()     — called after a successful delete
 *   shape          — 'circle' (default) or 'rounded' or 'banner'
 *   size           — preview pixel size; for 'banner' this is the height
 *   label          — small caption shown beside the controls
 *   accept         — input accept attribute (default image only)
 *   helpText       — tiny grey text under the controls
 *   badge          — small teal chip shown next to the label (e.g. recommended size)
 */

import { useRef, useState } from 'react';
import { Upload, Trash2, RefreshCw, ImagePlus } from 'lucide-react';

const API_BASE = '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);

export default function ImageUploader({
  currentUrl,
  uploadUrl,
  deleteUrl,
  onUploaded,
  onRemoved,
  shape = 'circle',
  size = 88,
  label,
  accept = 'image/png,image/jpeg,image/webp',
  helpText,
  badge,
}) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fullUrl = currentUrl ? absUrl(currentUrl) : null;

  async function handleFile(file) {
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await previewFetch(`${API_BASE}${uploadUrl}`, {
        method: 'POST', credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
      onUploaded?.(data.url || data.avatarUrl);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    if (!deleteUrl || !fullUrl) return;
    if (!confirm('Remove this image?')) return;
    setError('');
    setBusy(true);
    try {
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await previewFetch(`${API_BASE}${deleteUrl}`, {
        method: 'DELETE', credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Remove failed (${res.status})`);
      onRemoved?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Preview shape — circle (avatar/logo) or 16:5 banner (store cover).
  const isBanner = shape === 'banner';
  const previewStyle = isBanner
    ? { width: '100%', aspectRatio: '16 / 5', borderRadius: 12 }
    : {
        width: size, height: size,
        borderRadius: shape === 'circle' ? '50%' : 12,
        flexShrink: 0,
      };

  return (
    <div style={{ display: 'flex', flexDirection: isBanner ? 'column' : 'row', gap: 14, alignItems: isBanner ? 'stretch' : 'center' }}>
      <div style={{
        ...previewStyle,
        background: 'var(--tw-slate-100)', border: '1px solid var(--border-color)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#94a3b8', overflow: 'hidden',
      }}>
        {fullUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fullUrl} alt={label || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <ImagePlus size={isBanner ? 36 : Math.round(size * 0.4)} strokeWidth={1.5} />
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        {label && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--tw-slate-900)' }}>{label}</div>
            {badge && (
              <span style={{
                fontSize: 11, fontWeight: 600,
                background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)',
                border: '1px solid var(--tint-accent-line)', padding: '2px 8px', borderRadius: 999,
                whiteSpace: 'nowrap',
              }}>{badge}</span>
            )}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input ref={inputRef} type="file" accept={accept} style={{ display: 'none' }}
            onChange={(e) => handleFile(e.target.files?.[0])} />
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? 'Working…' : fullUrl ? <><RefreshCw size={13} /> Replace</> : <><Upload size={13} /> Upload</>}
          </button>
          {fullUrl && deleteUrl && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={handleRemove} style={{ color: 'var(--tw-red-700)' }}>
              <Trash2 size={13} /> Remove
            </button>
          )}
        </div>
        {helpText && <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 6, marginBottom: 0 }}>{helpText}</p>}
        {error && <p style={{ fontSize: 12, color: 'var(--tw-red-700)', marginTop: 6, marginBottom: 0 }}>{error}</p>}
      </div>
    </div>
  );
}
