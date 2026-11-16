'use client';

/**
 * DisputeUploader — file picker for dispute evidence (image + video).
 *
 * Used by buyer, seller, and admin dispute detail pages. Hits the shared
 * `/api/disputes/:id/attachments` endpoint, returns metadata array to caller.
 *
 * Limits (max file size, max files per submit) come from the wallet endpoint
 * — that's the cheapest place to surface public settings without an extra
 * API roundtrip. Caller passes the values in via props.
 */

import { useRef, useState } from 'react';
import { Paperclip, X, Image as ImageIcon, Video as VideoIcon, AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';

const ALLOWED_IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic'];
const ALLOWED_VIDEO = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'];
const ALLOWED = [...ALLOWED_IMAGE, ...ALLOWED_VIDEO];

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(mime) { return ALLOWED_IMAGE.includes(mime); }
function isVideo(mime) { return ALLOWED_VIDEO.includes(mime); }

export default function DisputeUploader({ disputeId, maxMB = 25, maxFiles = 5, onChange, attachments = [] }) {
  const t = useTranslations('disputes');
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  function pickFiles() {
    inputRef.current?.click();
  }

  async function handleFiles(e) {
    setError('');
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    // Client-side validation — server enforces too, this is just nicer UX
    const wouldExceed = attachments.length + files.length > maxFiles;
    if (wouldExceed) {
      setError(t('upTooMany', { max: maxFiles, count: attachments.length }));
      e.target.value = '';
      return;
    }

    const overSize = files.find((f) => f.size > maxMB * 1024 * 1024);
    if (overSize) {
      setError(t('upTooBig', { name: overSize.name, size: formatBytes(overSize.size), max: maxMB }));
      e.target.value = '';
      return;
    }

    const badType = files.find((f) => !ALLOWED.includes(f.type));
    if (badType) {
      setError(t('upBadType', { type: badType.type || 'unknown' }));
      e.target.value = '';
      return;
    }

    // Upload
    setUploading(true);
    try {
      const form = new FormData();
      for (const f of files) form.append('files', f, f.name);
      const r = await api.post(`/api/disputes/${disputeId}/attachments`, form);
      onChange?.([...attachments, ...(r.uploaded || [])]);
    } catch (err) {
      setError(err.message || t('upFailed'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function removeAt(idx) {
    const next = attachments.slice();
    next.splice(idx, 1);
    onChange?.(next);
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED.join(',')}
        multiple
        onChange={handleFiles}
        style={{ display: 'none' }}
      />

      <button
        type="button"
        onClick={pickFiles}
        disabled={uploading || attachments.length >= maxFiles}
        className="btn btn-sm"
        style={{
          background: 'var(--bg-secondary)', color: 'var(--text-muted-strong)', border: '1px dashed var(--border-color-hover)',
          display: 'inline-flex', alignItems: 'center', gap: 6,
        }}
      >
        <Paperclip size={14} />
        {uploading ? t('upUploading') : attachments.length === 0 ? t('upAttach') : t('upAddMore', { count: attachments.length, max: maxFiles })}
      </button>

      <span style={{ marginLeft: 10, fontSize: 11, color: '#94a3b8' }}>
        {t('upLimits', { mb: maxMB, max: maxFiles })}
      </span>

      {error && (
        <div style={{
          marginTop: 8, padding: 8, background: 'var(--tw-red-100)',
          border: '1px solid var(--tw-red-200)', borderRadius: 6,
          fontSize: 12, color: 'var(--tw-red-800)',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {attachments.length > 0 && (
        <div style={{
          marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap',
        }}>
          {attachments.map((a, idx) => (
            <div key={`${a.url}-${idx}`} style={{
              position: 'relative',
              padding: 8, background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)', borderRadius: 8,
              display: 'flex', alignItems: 'center', gap: 8,
              maxWidth: 240,
            }}>
              <div style={{
                width: 40, height: 40, borderRadius: 6, flexShrink: 0,
                background: '#0f172a', color: 'var(--text-inverse)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {isImage(a.mime) ? <ImageIcon size={18} /> : isVideo(a.mime) ? <VideoIcon size={18} /> : '?'}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.name}>
                  {a.name}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                  {formatBytes(a.sizeBytes)} · {a.mime.split('/')[1]}
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                title={t('upRemove')}
                style={{
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  color: '#94a3b8', padding: 4,
                }}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * AttachmentPreview — render an inline image or video player for a single
 * uploaded attachment. Used in MessageThread to show evidence inline.
 */
export function AttachmentPreview({ attachment }) {
  const t = useTranslations('disputes');
  const { url, name, mime, sizeBytes } = attachment;
  if (isImage(mime)) {
    return (
      <a href={url} target="_blank" rel="noreferrer" title={`${name} (${formatBytes(sizeBytes)})`}
        style={{ display: 'inline-block' }}>
        <img src={url} alt={name}
          style={{
            /* min(320px, 100%): cap at 320 on desktop, but never exceed the
               chat bubble on a phone (a fixed 320px overflowed the 75%-wide
               bubble → page h-scroll). */
            maxWidth: 'min(320px, 100%)', maxHeight: 240, width: 'auto', height: 'auto',
            borderRadius: 8, border: '1px solid var(--border-color)',
            objectFit: 'cover', display: 'block',
          }}
        />
      </a>
    );
  }
  if (isVideo(mime)) {
    return (
      <video controls preload="metadata"
        style={{
          maxWidth: 'min(320px, 100%)', maxHeight: 240, width: 'auto',
          borderRadius: 8, border: '1px solid var(--border-color)',
          background: '#000',
        }}>
        <source src={url} type={mime} />
        {t('upNoVideo')}
      </video>
    );
  }
  // Fallback: filename link
  return (
    <a href={url} target="_blank" rel="noreferrer" style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '4px 10px', background: 'var(--bg-secondary)', borderRadius: 6,
      fontSize: 12, color: 'var(--accent-primary)', textDecoration: 'none',
    }}>
      📎 {name} ({formatBytes(sizeBytes)})
    </a>
  );
}
