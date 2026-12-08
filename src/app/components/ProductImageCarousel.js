'use client';

/**
 * ProductImageCarousel — marketplace detail-page product image gallery with
 * synced thumbnails.
 *
 * Shows one image at a time (white background, never cropped) with prev/next
 * controls and a position counter. A thumbnail strip stays in sync with the
 * active image: selecting a thumbnail jumps to it, and navigating the main
 * image (arrows / swipe / arrow keys) highlights the matching thumbnail and
 * auto-scrolls it into view (centered). Renders nothing when there are no
 * images, and drops the controls when there's only one.
 */

import { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);
const SWIPE_THRESHOLD = 40; // px

export default function ProductImageCarousel({ images = [], name = 'Product' }) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef(null);
  const stripRef = useRef(null);
  const thumbRefs = useRef([]);

  // Keep the active thumbnail centered in the strip as the main image changes.
  // Scrolls only the strip (not the page) so navigating never jumps the view.
  useEffect(() => {
    const strip = stripRef.current;
    const el = thumbRefs.current[index];
    if (strip && el) {
      const target = el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2;
      strip.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
    }
  }, [index]);

  if (!images || images.length === 0) return null;

  const count = images.length;
  const clamp = (i) => (i + count) % count;
  const go = (i) => setIndex(clamp(i));
  const prev = () => go(index - 1);
  const next = () => go(index + 1);

  function onTouchStart(e) {
    touchStartX.current = e.touches[0].clientX;
  }
  function onTouchEnd(e) {
    if (touchStartX.current == null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > SWIPE_THRESHOLD) {
      if (delta < 0) next(); else prev();
    }
    touchStartX.current = null;
  }
  function onKeyDown(e) {
    if (e.key === 'ArrowLeft') { prev(); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { next(); e.preventDefault(); }
  }

  const current = images[index];

  return (
    <div>
      {/* Main viewport — white background to match the theme; contain so the
          full image stays visible (letterboxed against white, never cropped). */}
      <div
        tabIndex={0}
        onKeyDown={onKeyDown}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        style={{
          position: 'relative', width: '100%', aspectRatio: '16 / 10',
          background: '#fff', border: '1px solid #e2e8f0',
          borderRadius: 12, overflow: 'hidden',
          outline: 'none', userSelect: 'none',
        }}
      >
        {/* objectFit: cover — image fills the 16:10 frame edge-to-edge with
            no white bars. The seller upload guide recommends 1280×800 (16:10)
            so crop is minimal; if a portrait image is uploaded, small edge
            trim is the tradeoff for a full-bleed look. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={absUrl(current.url)}
          alt={current.alt || `${name} — image ${index + 1}`}
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />

        {count > 1 && (
          <>
            <button type="button" onClick={prev} aria-label="Previous image" style={arrowStyle('left')}>
              <ChevronLeft size={22} />
            </button>
            <button type="button" onClick={next} aria-label="Next image" style={arrowStyle('right')}>
              <ChevronRight size={22} />
            </button>
            <div style={{
              position: 'absolute', top: 10, right: 12,
              background: 'rgba(15,23,42,0.65)', color: '#fff',
              fontSize: 12, fontWeight: 600, padding: '3px 9px', borderRadius: 999,
            }}>
              {index + 1} / {count}
            </div>
          </>
        )}
      </div>

      {/* Synced thumbnail strip */}
      {count > 1 && (
        <div ref={stripRef} style={{ display: 'flex', gap: 8, marginTop: 10, overflowX: 'auto', paddingBottom: 2, scrollbarWidth: 'thin' }}>
          {images.map((img, i) => {
            const active = i === index;
            return (
              <button
                key={img.url + i}
                ref={(el) => { thumbRefs.current[i] = el; }}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to image ${i + 1}`}
                aria-current={active ? 'true' : undefined}
                style={{
                  flex: '0 0 auto', width: 68, height: 50, padding: 0,
                  borderRadius: 8, overflow: 'hidden', cursor: 'pointer',
                  border: `2px solid ${active ? '#0d9488' : '#e2e8f0'}`,
                  boxShadow: active ? '0 0 0 2px rgba(13,148,136,0.18)' : 'none',
                  opacity: active ? 1 : 0.7,
                  transition: 'opacity 0.15s, border-color 0.15s, box-shadow 0.15s',
                  background: '#fff',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={absUrl(img.url)} alt={img.alt || `${name} thumbnail ${i + 1}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function arrowStyle(side) {
  return {
    position: 'absolute', top: '50%', [side]: 10, transform: 'translateY(-50%)',
    width: 38, height: 38, borderRadius: '50%', cursor: 'pointer',
    border: '1px solid #e2e8f0', background: 'rgba(255,255,255,0.95)', color: '#0f172a',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(15,23,42,0.18)',
  };
}
