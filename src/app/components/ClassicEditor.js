'use client';

/**
 * Classic Editor — WordPress-style rich text editor.
 *
 *   - Visual tab: TinyMCE WYSIWYG (bold/italic, headings, lists, links,
 *     images, tables, blockquote…). Edits HTML behind the scenes.
 *   - Text tab: raw HTML textarea for hand-editing the markup.
 *
 * TinyMCE is loaded self-hosted from jsDelivr (the open-source/GPL build — no
 * API key, no "domain not registered" nag). Content flows up to the parent as
 * an HTML string via onChange.
 *
 * Props: { value, onChange, uploadUrl }  — uploadUrl is the endpoint images
 * are POSTed to (FormData field "file"); it must return { url }.
 */

import { useEffect, useRef, useState, useId } from 'react';
import { api } from '../lib/api';

const TINYMCE_VERSION = '7.6.0';
const TINYMCE_SRC = `https://cdn.jsdelivr.net/npm/tinymce@${TINYMCE_VERSION}/tinymce.min.js`;
const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

// Single shared loader so the ~500KB script is fetched once per page.
let _loaderPromise = null;
function loadTinyMCE() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.tinymce) return Promise.resolve(window.tinymce);
  if (_loaderPromise) return _loaderPromise;
  _loaderPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = TINYMCE_SRC;
    s.referrerPolicy = 'origin';
    s.onload = () => resolve(window.tinymce);
    s.onerror = () => { _loaderPromise = null; reject(new Error('Gagal memuat TinyMCE')); };
    document.head.appendChild(s);
  });
  return _loaderPromise;
}

export default function ClassicEditor({ value, onChange, uploadUrl = '/api/admin/blog/cover' }) {
  const [mode, setMode] = useState('visual'); // 'visual' | 'text'
  const [ready, setReady] = useState(false);
  const taRef = useRef(null);      // textarea TinyMCE attaches to
  const edRef = useRef(null);      // the TinyMCE editor instance
  const valueRef = useRef(value);  // latest value (avoid stale closures)
  valueRef.current = value;
  const uid = useId().replace(/[:]/g, '');
  const editorId = `tmce-${uid}`;

  // Image upload handler → POST to our endpoint, return absolute URL.
  async function uploadImage(blobInfo) {
    const fd = new FormData();
    fd.append('file', blobInfo.blob(), blobInfo.filename());
    const d = await api.post(uploadUrl, fd);
    const url = d.url || '';
    return url.startsWith('http') ? url : `${API_BASE}${url}`;
  }

  // Init / destroy TinyMCE when entering / leaving Visual mode.
  useEffect(() => {
    if (mode !== 'visual') return undefined;
    let cancelled = false;
    let editor = null;

    loadTinyMCE().then((tinymce) => {
      if (cancelled || !tinymce) return;
      tinymce.init({
        selector: `#${editorId}`,
        height: 480,
        menubar: 'edit insert format table',
        plugins: 'lists link image table code fullscreen media wordcount autoresize searchreplace',
        toolbar: 'undo redo | blocks | bold italic underline strikethrough | forecolor backcolor | '
          + 'alignleft aligncenter alignright | bullist numlist outdent indent | '
          + 'link image media table blockquote | removeformat | code fullscreen',
        block_formats: 'Paragraf=p; Heading 2=h2; Heading 3=h3; Heading 4=h4; Kutipan=blockquote; Kode=pre',
        branding: false,
        promotion: false,
        relative_urls: false,
        convert_urls: false,
        content_style: 'body{font-family:Inter,system-ui,sans-serif;font-size:15px;line-height:1.7;color:#1e293b} img{max-width:100%;height:auto;border-radius:8px} h2,h3{color:#0f172a}',
        images_upload_handler: uploadImage,
        automatic_uploads: true,
        setup: (ed) => {
          edRef.current = ed;
          ed.on('init', () => { ed.setContent(valueRef.current || ''); setReady(true); });
          // Debounce-free: push HTML up on every meaningful change.
          const push = () => onChange(ed.getContent());
          ed.on('change keyup undo redo SetContent', push);
        },
      });
    }).catch(() => { /* surfaced by the Text fallback below */ });

    return () => {
      cancelled = true;
      try {
        const tinymce = window.tinymce;
        editor = edRef.current;
        if (tinymce && editor) { onChange(editor.getContent()); tinymce.remove(`#${editorId}`); }
      } catch { /* ignore */ }
      edRef.current = null;
      setReady(false);
    };
  // Re-init only when switching into visual mode.
  // eslint-disable-line react-hooks/exhaustive-deps
  }, [mode, editorId]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabBtn = (active) => ({
    padding: '7px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
    border: '1px solid #e2e8f0', borderBottom: active ? '1px solid #fff' : '1px solid #e2e8f0',
    background: active ? '#fff' : '#f1f5f9', color: active ? '#0d9488' : '#64748b',
    borderRadius: '8px 8px 0 0', marginBottom: -1, position: 'relative', zIndex: active ? 2 : 1,
  });

  return (
    <div>
      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        <button type="button" onClick={() => setMode('visual')} style={tabBtn(mode === 'visual')}>Visual</button>
        <button type="button" onClick={() => setMode('text')} style={tabBtn(mode === 'text')}>Text (HTML)</button>
      </div>

      <div style={{ border: '1px solid #e2e8f0', borderRadius: '0 8px 8px 8px', overflow: 'hidden' }}>
        {/* Visual: TinyMCE attaches to this textarea. Keep it mounted while in
            visual mode; TinyMCE swaps it for its own UI. */}
        {mode === 'visual' ? (
          <>
            {!ready && <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}><div className="spinner" style={{ margin: '0 auto 8px' }} /> Memuat editor…</div>}
            <textarea id={editorId} ref={taRef} defaultValue={value} style={{ width: '100%' }} />
          </>
        ) : (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={20}
            spellCheck={false}
            style={{ width: '100%', border: 'none', outline: 'none', padding: 14, fontFamily: 'var(--font-mono, monospace)', fontSize: 13, lineHeight: 1.6, resize: 'vertical', display: 'block', color: '#0f172a' }}
            placeholder="<h2>Judul</h2>\n<p>Tulis HTML di sini…</p>"
          />
        )}
      </div>
      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>
        {mode === 'visual'
          ? 'Mode Visual (WYSIWYG) — seperti Word. Gambar yang di-paste/upload otomatis tersimpan ke server.'
          : 'Mode Text — edit HTML mentah langsung. Berpindah ke Visual akan merender ulang HTML ini.'}
      </div>
    </div>
  );
}
