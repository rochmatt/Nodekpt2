'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PRODUCT_IMAGE_ASPECT_RATIO } from '../../lib/productImages';
import s from './detail.module.css';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);
const SWIPE_PX = 40;

/**
 * Cover and additional images share the standard card frame and always show whole.
 * Navigation and thumbnails select the active image; the viewer opens it full size.
 * `children` are the overlays on the frame (share, featured badge).
 */
export default function ProductGallery({ images = [], name, fallback, children }) {
  const t = useTranslations('marketplace');
  const list = (images || []).filter((im) => im && im.url).map((im, i) => ({
    src: absUrl(im.url),
    alt: im.alt || (i === 0 ? name : t('dpGalleryAlt', { name, n: i + 1 })),
  }));
  const count = list.length;
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const stageRef = useRef(null);
  const closeRef = useRef(null);
  const touchX = useRef(null);
  const at = count ? Math.min(idx, count - 1) : 0;
  const cur = list[at];

  const go = useCallback((d) => setIdx((i) => (count ? (Math.min(i, count - 1) + d + count) % count : 0)), [count]);
  const swipe = {
    onTouchStart: (e) => { touchX.current = e.touches[0]?.clientX ?? null; },
    onTouchEnd: (e) => {
      if (touchX.current == null || count < 2) return;
      const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
      touchX.current = null;
      if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
    },
  };

  // Viewer: Escape closes, arrows page, the page behind doesn't scroll, focus goes to Close and
  // comes back to the image that opened it.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const opener = stageRef.current;
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus();
    };
  }, [open, go]);

  if (!cur) {
    return <div className={s.heroCover}>{fallback}{children}</div>;
  }

  return (
    <>
      <div data-product-gallery className={`${s.heroCoverImg} ${s.stageSoft}`} style={{ aspectRatio: PRODUCT_IMAGE_ASPECT_RATIO }}>
        <button ref={stageRef} type="button" className={s.heroStageBtn} onClick={() => setOpen(true)}
          aria-label={t('dpGalleryOpen')} {...swipe}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cur.src} alt={cur.alt} />
        </button>
        {count > 1 && (
          <>
            <button type="button" className={`${s.galNav} ${s.galPrev}`} onClick={() => go(-1)} aria-label={t('dpGalleryPrev')}><ChevronLeft size={20} /></button>
            <button type="button" className={`${s.galNav} ${s.galNext}`} onClick={() => go(1)} aria-label={t('dpGalleryNext')}><ChevronRight size={20} /></button>
            <span className={s.galCount} aria-live="polite">{at + 1} / {count}</span>
          </>
        )}
        {children}
      </div>

      {count > 1 && (
        <div className={s.galThumbs}>
          {list.map((im, i) => (
            <button key={`${im.src}-${i}`} type="button" className={`${s.galThumb} ${i === at ? s.galThumbOn : ''}`}
              onClick={() => setIdx(i)} aria-label={t('dpGalleryThumb', { n: i + 1, total: count })} aria-current={i === at ? 'true' : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {open && typeof document !== 'undefined' && createPortal(
        // Display-only dialog: a click on the dark backdrop closes it (nothing typed is at risk).
        <div className={s.galViewer} role="dialog" aria-modal="true" aria-label={t('dpGalleryDialog', { name })} onClick={() => setOpen(false)}>
          <div className={s.galViewerTop} onClick={(e) => e.stopPropagation()}>
            <span className={s.galViewerCount}>{count > 1 ? `${at + 1} / ${count}` : ''}</span>
            <button ref={closeRef} type="button" className={s.galViewerBtn} onClick={() => setOpen(false)} aria-label={t('dpGalleryClose')}><X size={20} /></button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.galViewerImg} src={cur.src} alt={cur.alt} onClick={(e) => e.stopPropagation()} {...swipe} />
          {count > 1 && (
            <>
              <button type="button" className={`${s.galViewerBtn} ${s.galViewerPrev}`} onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label={t('dpGalleryPrev')}><ChevronLeft size={22} /></button>
              <button type="button" className={`${s.galViewerBtn} ${s.galViewerNext}`} onClick={(e) => { e.stopPropagation(); go(1); }} aria-label={t('dpGalleryNext')}><ChevronRight size={22} /></button>
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
