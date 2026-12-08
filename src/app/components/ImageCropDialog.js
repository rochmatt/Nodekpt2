'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Crop, ZoomIn, ZoomOut } from 'lucide-react';
import EscapeToClose from './EscapeToClose';
import { CROP_MAX_ZOOM, clampCenter, hasCropRatio, isCroppable, outputSize, sourceRect } from '../lib/imageCrop';
import s from './ImageCropDialog.module.css';

const loadImage = file => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => resolve({ img, url });
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
  img.src = url;
});

/**
 * Crops a product thumbnail to the 16:10 standard before upload.
 * Returns `[dialog, cropFile]`: render `dialog`, then `await cropFile(file)` gives the cropped File,
 * the original file when no crop is needed (already 16:10, GIF/SVG, unreadable: the server still
 * validates it), or `null` when the user cancels.
 */
export function useImageCrop() {
  const [job, setJob] = useState(null);
  const cropFile = useCallback(async file => {
    if (!isCroppable(file)) return file;
    let loaded;
    try { loaded = await loadImage(file); } catch { return file; }
    if (hasCropRatio(loaded.img.naturalWidth, loaded.img.naturalHeight)) { URL.revokeObjectURL(loaded.url); return file; }
    return new Promise(resolve => setJob({ file, ...loaded, resolve }));
  }, []);
  const finish = useCallback((job, result) => {
    URL.revokeObjectURL(job.url);
    job.resolve(result);
    setJob(current => (current === job ? null : current));
  }, []);
  const dialog = job ? <ImageCropDialog key={job.url} job={job} onDone={result => finish(job, result)} /> : null;
  return [dialog, cropFile];
}

function ImageCropDialog({ job, onDone }) {
  const t = useTranslations('imageCrop');
  const frameRef = useRef(null);
  const drag = useRef(null);
  const { img } = job;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const [frameW, setFrameW] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: iw / 2, y: ih / 2 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const el = frameRef.current;
    const measure = () => setFrameW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const crop = sourceRect(center, iw, ih, zoom);
  const scale = frameW ? frameW / crop.sw : 0;
  const changeZoom = next => {
    const z = Math.min(CROP_MAX_ZOOM, Math.max(1, next));
    setZoom(z);
    setCenter(c => clampCenter(c, iw, ih, z));
  };
  // Screen pixels → image pixels; dragging the picture right moves the crop left.
  const move = (dx, dy) => { if (scale) setCenter(c => clampCenter({ x: c.x - dx / scale, y: c.y - dy / scale }, iw, ih, zoom)); };
  const onPointerDown = e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; };
  const onPointerMove = e => {
    if (!drag.current) return;
    move(e.clientX - drag.current.x, e.clientY - drag.current.y);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = () => { drag.current = null; };
  const onKeyDown = e => {
    const step = e.shiftKey ? 40 : 10;
    const d = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (d) { e.preventDefault(); move(...d); }
  };

  const confirm = async () => {
    setSaving(true);
    const { width, height } = outputSize(crop.sw);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);
    const encode = (type, quality) => new Promise(resolve => canvas.toBlob(resolve, type, quality));
    // WebP keeps transparency and stays small (proxy covers allow 2 MB). Browsers without a WebP
    // encoder hand back PNG; photos then go out as JPEG instead of a heavy PNG.
    let blob = await encode('image/webp', 0.9);
    if (blob && blob.type !== 'image/webp' && job.file.type !== 'image/png') blob = await encode('image/jpeg', 0.92);
    if (!blob) { onDone(job.file); return; }
    const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg' }[blob.type] || 'png';
    const base = job.file.name.replace(/\.[^.]+$/, '') || 'image';
    onDone(new File([blob], `${base}.${ext}`, { type: blob.type, lastModified: Date.now() }));
  };

  return <div className={s.backdrop}>
    <EscapeToClose onClose={saving ? null : () => onDone(null)} />
    <div className={s.dialog} role="dialog" aria-modal="true" aria-labelledby="image-crop-title" aria-describedby="image-crop-help">
      <h2 id="image-crop-title" className={s.title}><Crop size={16} aria-hidden="true" />{t('title')}</h2>
      <p id="image-crop-help" className={s.help}>{t('help', { width: 1280, height: 800 })}</p>
      <div ref={frameRef} className={s.frame} tabIndex={0} role="group" aria-label={t('frameLabel')}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
        {scale > 0 && <img src={job.url} alt="" draggable={false} className={s.image}
          style={{ width: iw * scale, height: ih * scale, transform: `translate(${-crop.sx * scale}px, ${-crop.sy * scale}px)` }} />}
      </div>
      <div className={s.zoom}>
        <button type="button" className={s.iconButton} onClick={() => changeZoom(zoom - 0.25)} disabled={zoom <= 1} aria-label={t('zoomOut')}><ZoomOut size={16} /></button>
        <input type="range" min="1" max={CROP_MAX_ZOOM} step="0.01" value={zoom} onChange={e => changeZoom(Number(e.target.value))} aria-label={t('zoom')} />
        <button type="button" className={s.iconButton} onClick={() => changeZoom(zoom + 0.25)} disabled={zoom >= CROP_MAX_ZOOM} aria-label={t('zoomIn')}><ZoomIn size={16} /></button>
      </div>
      <p className={s.meta}>{t('source', { name: job.file.name, width: iw, height: ih })}</p>
      <div className={s.actions}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDone(null)} disabled={saving}>{t('cancel')}</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={confirm} disabled={saving || !frameW} autoFocus>{saving ? t('saving') : t('confirm')}</button>
      </div>
    </div>
  </div>;
}
