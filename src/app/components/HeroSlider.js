'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * Full-bleed hero image slider for the landing page. Slides are admin-managed
 * via /admin/hero-slides (kind=AD shown first; kind=HOUSE shown as fallback
 * when no AD is enabled). When the server returns zero slides this component
 * renders nothing — the landing falls back to the original hardcoded hero.
 *
 * Behavior:
 *   - Auto-rotates every 6s, paused while user hovers.
 *   - Arrow buttons (desktop) + dot pager (always).
 *   - Touch swipe (mobile): horizontal drag >40px switches slide.
 *   - Whole slide is a click target. Click fires a sendBeacon to the
 *     /click counter (non-blocking) before the navigation happens.
 *   - "Iklan" label shown on kind=AD slides so the platform stays transparent.
 *
 * Layout: 16:6 aspect ratio at desktop, capped to 480px tall; at narrow widths
 * we relax to 4:3 so the image stays meaningful on mobile.
 */

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const ROTATE_MS = 6000;
const SWIPE_THRESHOLD = 40;

export default function HeroSlider({ slides }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef(null);
  const count = slides.length;

  // Auto-rotate timer. Resets every time `i`, `paused`, or slide count changes.
  useEffect(() => {
    if (paused || count <= 1) return undefined;
    const t = setTimeout(() => setI((cur) => (cur + 1) % count), ROTATE_MS);
    return () => clearTimeout(t);
  }, [i, paused, count]);

  if (count === 0) return null;

  function go(n) { setI(((n % count) + count) % count); }

  function recordClick(slide) {
    try {
      const url = `/api/public/hero-slides/${slide.id}/click`;
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, '');
      } else {
        previewFetch(url, { method: 'POST', keepalive: true }).catch(() => {});
      }
    } catch { /* ignore */ }
  }

  function onTouchStart(e) { touchStart.current = e.touches[0].clientX; }
  function onTouchEnd(e) {
    if (touchStart.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(dx) < SWIPE_THRESHOLD) return;
    go(dx < 0 ? i + 1 : i - 1);
  }

  const slide = slides[i];

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{
        position: 'relative', width: '100%',
        aspectRatio: '16 / 6', maxHeight: 480, minHeight: 280,
        borderRadius: 16, overflow: 'hidden',
        background: '#0f172a',
        boxShadow: '0 14px 38px rgba(15,23,42,0.14)',
      }}
      className="heroSlider"
    >
      {/* Slides stacked, fading in/out via opacity. Keeps DOM stable so click
          tracking + lazy decoding aren't reset every rotation. */}
      {slides.map((s, idx) => (
        <a key={s.id} href={s.linkUrl}
          aria-label={s.alt || 'Hero slide'}
          aria-hidden={idx !== i}
          tabIndex={idx === i ? 0 : -1}
          onClick={() => recordClick(s)}
          style={{
            position: 'absolute', inset: 0, display: 'block',
            opacity: idx === i ? 1 : 0,
            transition: 'opacity 0.6s ease',
            pointerEvents: idx === i ? 'auto' : 'none',
          }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.imageUrl} alt={s.alt || ''}
            loading={idx === 0 ? 'eager' : 'lazy'}
            decoding="async"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          {s.kind === 'AD' && (
            <span style={{
              position: 'absolute', top: 14, left: 14,
              padding: '4px 10px', borderRadius: 6,
              background: 'rgba(15,23,42,0.55)', color: '#fff',
              fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em',
              backdropFilter: 'blur(4px)',
            }}>IKLAN</span>
          )}
        </a>
      ))}

      {/* Prev / next arrows — desktop only via media query in the parent. */}
      {count > 1 && (
        <>
          <button type="button" onClick={() => go(i - 1)} aria-label="Slide sebelumnya"
            className="heroSliderArrow heroSliderArrowLeft" style={arrowStyle('left')}>
            <ChevronLeft size={20} />
          </button>
          <button type="button" onClick={() => go(i + 1)} aria-label="Slide berikutnya"
            className="heroSliderArrow heroSliderArrowRight" style={arrowStyle('right')}>
            <ChevronRight size={20} />
          </button>

          {/* Dot pager. Active dot is wider — gives a subtle progress feel. */}
          <div style={{
            position: 'absolute', left: '50%', bottom: 14,
            transform: 'translateX(-50%)',
            display: 'flex', gap: 6, padding: '6px 10px',
            background: 'rgba(15,23,42,0.35)', borderRadius: 999,
            backdropFilter: 'blur(4px)',
          }}>
            {slides.map((_, idx) => (
              <button key={idx} type="button" onClick={() => go(idx)}
                aria-label={`Slide ${idx + 1}`} aria-current={idx === i}
                style={{
                  width: idx === i ? 22 : 8, height: 8, padding: 0, border: 'none',
                  borderRadius: 4, cursor: 'pointer',
                  background: idx === i ? '#fff' : 'rgba(255,255,255,0.55)',
                  transition: 'width 0.25s ease, background 0.25s ease',
                }} />
            ))}
          </div>
        </>
      )}

      <style>{`
        .heroSliderArrow { transition: background 0.15s ease, transform 0.15s ease; }
        .heroSliderArrow:hover { background: rgba(0,0,0,0.55) !important; transform: translateY(-50%) scale(1.05); }
        @media (max-width: 768px) {
          .heroSlider { aspect-ratio: 4 / 3 !important; }
          .heroSliderArrow { display: none !important; }
        }
      `}</style>
    </div>
  );
}

function arrowStyle(side) {
  return {
    position: 'absolute', top: '50%', [side]: 14, transform: 'translateY(-50%)',
    width: 38, height: 38, borderRadius: '50%', border: 'none', cursor: 'pointer',
    background: 'rgba(0,0,0,0.4)', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    backdropFilter: 'blur(4px)', zIndex: 2,
  };
}
