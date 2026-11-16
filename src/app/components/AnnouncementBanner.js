'use client';

/**
 * Site-wide announcement / pemberitahuan banner. Admin-configurable via the
 * public `site.announcement.*` settings (edited in /admin/site-content).
 *
 *   - Shows on the landing (surface="public") and/or the logged-in dashboard
 *     (surface="dashboard") depending on the `audience` setting.
 *   - Dismissible: the dismissal is keyed by a hash of the current text, so
 *     editing the announcement re-shows it to everyone who'd dismissed the old
 *     one.
 *
 * Placement:
 *   - surface="public": a FIXED strip pinned to the very top, ABOVE the fixed
 *     landing header. It publishes its own height to `--annc-h` on <html> so
 *     the header (top: var(--annc-h)) and hero padding shift down — no overlap.
 *     When hidden/dismissed, `--annc-h` resets to 0 and the chrome snaps back.
 *   - surface="dashboard": a normal in-flow card at the top of the content area.
 *
 * Reads from BrandingContext (all public settings), which is injected
 * server-side — no extra fetch, no flicker.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Megaphone, AlertTriangle, CheckCircle2, X, Copy, Check } from 'lucide-react';
import { useBranding } from './BrandingContext';
import { useTranslations } from 'next-intl';

// Each type gets a saturated gradient + white text so the strip reads as a
// lively promo bar instead of a flat colored block. `shadow` tints the drop
// shadow to match the hue.
const STYLES = {
  info: {
    // NodeKPT brand teal (deep → bright) so the default announcement is on-brand.
    bg: 'linear-gradient(120deg, #0f766e 0%, #0d9488 50%, #14b8a6 100%)',
    fg: '#ffffff', shadow: 'rgba(13,148,136,0.32)', Icon: Megaphone,
  },
  warning: {
    bg: 'linear-gradient(120deg, #f59e0b 0%, #f97316 55%, #ea580c 100%)',
    fg: '#ffffff', shadow: 'rgba(234,88,12,0.30)', Icon: AlertTriangle,
  },
  success: {
    bg: 'linear-gradient(120deg, #10b981 0%, #059669 55%, #047857 100%)',
    fg: '#ffffff', shadow: 'rgba(5,150,105,0.30)', Icon: CheckCircle2,
  },
};

// Decorative overlay: a soft diagonal sheen + faint stripes. Sits under the
// content (pointer-events: none) to add depth without hurting readability.
const DECOR = {
  position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0,
  background:
    'radial-gradient(120% 140% at 0% 0%, rgba(255,255,255,0.22), transparent 45%),' +
    'radial-gradient(120% 160% at 100% 100%, rgba(0,0,0,0.12), transparent 50%),' +
    'repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0 12px, transparent 12px 24px)',
};

// Tiny stable hash so the dismiss key changes when the content changes.
function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) | 0; }
  return Math.abs(h).toString(36);
}

// useLayoutEffect warns during SSR; fall back to useEffect on the server.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export default function AnnouncementBanner({ surface = 'public' }) {
  const t = useTranslations('announcement');
  const b = useBranding() || {};
  const enabled = b['site.announcement.enabled'];
  const text = (b['site.announcement.text'] || '').trim();
  const type = b['site.announcement.type'] || 'info';
  const link = (b['site.announcement.link'] || '').trim();
  const linkLabel = b['site.announcement.linkLabel'] || 'Selengkapnya';
  const audience = b['site.announcement.audience'] || 'all';
  const promoCode = (b['site.announcement.promoCode'] || '').trim();

  const dismissKey = text ? `nodekpt:annc:${hash(type + '|' + text + '|' + link + '|' + promoCode)}` : '';
  const [dismissed, setDismissed] = useState(true); // assume dismissed until we check localStorage (avoids flash)
  const [copied, setCopied] = useState(false);
  // Detect mobile so the public-surface banner can switch from "fixed top
  // strip" (desktop) to "floating bottom popup" (mobile) — avoids stealing
  // header real-estate on small screens.
  const [isMobile, setIsMobile] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!dismissKey) return;
    setDismissed(typeof window !== 'undefined' && localStorage.getItem(dismissKey) === '1');
  }, [dismissKey]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 640px)');
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply);
    return () => {
      mq.removeEventListener ? mq.removeEventListener('change', apply) : mq.removeListener(apply);
    };
  }, []);

  // Audience gate: 'all' everywhere, else must match the surface.
  const audienceOk = audience === 'all' || audience === surface;
  const visible = Boolean(enabled && text && audienceOk && !dismissed);
  // Three rendering modes:
  //   - desktop public  → fixed top strip (pushes header down via --annc-h)
  //   - mobile  public  → floating popup card pinned bottom-right
  //   - dashboard       → in-flow rounded card (always, both viewports)
  const isFixed = surface === 'public' && !isMobile;
  const isPopup = surface === 'public' && isMobile;

  // Publish the fixed banner's height to <html> so the fixed header/hero can
  // offset themselves. Recompute on resize (text can wrap on narrow screens).
  useIsoLayoutEffect(() => {
    if (!isFixed) return undefined;
    const root = document.documentElement;
    if (!visible) { root.style.setProperty('--annc-h', '0px'); return undefined; }
    const apply = () => {
      const h = ref.current ? ref.current.offsetHeight : 0;
      root.style.setProperty('--annc-h', `${h}px`);
    };
    apply();
    window.addEventListener('resize', apply);
    return () => {
      window.removeEventListener('resize', apply);
      root.style.setProperty('--annc-h', '0px');
    };
  }, [isFixed, visible, text, type, link, linkLabel, promoCode]);

  if (!visible) return null;

  const s = STYLES[type] || STYLES.info;
  const { Icon } = s;

  function close() {
    if (dismissKey) try { localStorage.setItem(dismissKey, '1'); } catch { /* ignore */ }
    setDismissed(true);
  }

  async function copyCode() {
    if (!promoCode) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(promoCode);
      } else {
        // Fallback for insecure contexts / older browsers.
        const ta = document.createElement('textarea');
        ta.value = promoCode;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore */ }
  }

  // Three positioning modes:
  //   - fixed (desktop public)   → top strip
  //   - popup (mobile public)    → floating card pinned bottom of viewport,
  //                                clears the mobile bottom bar
  //   - in-flow (dashboard)      → rounded card in the document flow
  let wrap;
  if (isFixed) {
    wrap = { position: 'fixed', top: 0, left: 0, right: 0, zIndex: 300 };
  } else if (isPopup) {
    wrap = {
      position: 'fixed',
      left: 12, right: 12,
      bottom: 'calc(78px + env(safe-area-inset-bottom))', // clear MobileBottomBar
      zIndex: 300,
      maxWidth: 'none',
    };
  } else {
    wrap = { position: 'relative', margin: '0 0 16px' };
  }
  const cornerRadius = isFixed ? 0 : 12;

  return (
    <div ref={ref} className={`annc${isPopup ? ' annc-popup' : ''}`} style={{
      ...wrap,
      overflow: 'hidden',
      display: 'flex', alignItems: isPopup ? 'flex-start' : 'center', gap: 12,
      padding: isPopup ? '14px 16px' : '11px 18px',
      background: s.bg,
      borderRadius: cornerRadius,
      fontSize: 13.5, fontWeight: 500, color: s.fg,
      boxShadow: isPopup
        ? `0 12px 28px ${s.shadow}, 0 2px 6px rgba(15,23,42,0.18)`
        : `0 2px 12px ${s.shadow}`,
      animation: isPopup ? 'annc-pop-in 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.1)' : undefined,
    }}>
      {/* decorative sheen + stripes */}
      <div style={DECOR} />

      {/* Icon + text + promo chip kept together as one group so they cluster
          near the message (centered when fixed, left-aligned on dashboard/popup). */}
      <div className="annc-body" style={{
        flex: 1, position: 'relative', zIndex: 1,
        display: 'flex', alignItems: isPopup ? 'flex-start' : 'center', flexWrap: 'wrap',
        gap: isPopup ? '8px 10px' : '6px 12px', lineHeight: 1.5,
        justifyContent: isFixed ? 'center' : 'flex-start',
      }}>
        <Icon size={isPopup ? 20 : 18} className="annc-icon" style={{ flexShrink: 0, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.15))', marginTop: isPopup ? 1 : 0 }} />
        <span className="annc-text" style={{ textShadow: '0 1px 1px rgba(0,0,0,0.12)', flex: isPopup ? '1 1 100%' : undefined }}>
          {text}
          {link && (
            <Link href={link} className="annc-link" style={{ marginLeft: 10, color: s.fg, fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 2, whiteSpace: 'nowrap' }}>
              {linkLabel} →
            </Link>
          )}
        </span>
        {promoCode && (
          <button type="button" onClick={copyCode}
            aria-label={copied ? t('copied') : t('copy', { code: promoCode })}
            title={t('copyHint')}
            className="annc-chip"
            style={{
              flexShrink: 0,
              display: 'inline-flex', alignItems: 'center', gap: 7,
              padding: '5px 11px', borderRadius: 7, cursor: 'pointer',
              background: 'rgba(255,255,255,0.16)',
              border: '1px dashed rgba(255,255,255,0.6)',
              color: s.fg, fontSize: 12.5, fontWeight: 700,
              letterSpacing: '0.06em', whiteSpace: 'nowrap',
              fontFamily: 'var(--font-mono)',
            }}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? t('copiedShort') : promoCode}</span>
          </button>
        )}
      </div>

      <button type="button" onClick={close} aria-label={t('close')} className="annc-close"
        style={{ border: 'none', background: 'rgba(255,255,255,0.18)', color: s.fg, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 3, borderRadius: 6, flexShrink: 0, position: 'relative', zIndex: 1 }}>
        <X size={15} />
      </button>

      {/* Popup-mode polish (mobile public). Keyframe slide-in from below + a
          slight scale so it pops without feeling abrupt. */}
      <style>{`
        @keyframes annc-pop-in {
          from { transform: translateY(16px) scale(0.98); opacity: 0; }
          to   { transform: translateY(0) scale(1); opacity: 1; }
        }
        @media (max-width: 640px) {
          .annc-popup {
            font-size: 12.5px !important;
          }
          .annc-popup .annc-body {
            gap: 6px 10px !important;
            line-height: 1.45 !important;
            justify-content: flex-start !important;
            text-align: left !important;
          }
          .annc-popup .annc-text { flex: 1 1 100%; }
          .annc-popup .annc-chip {
            padding: 4px 9px !important;
            font-size: 11px !important;
            letter-spacing: 0.04em !important;
            gap: 5px !important;
          }
          .annc-popup .annc-close { padding: 3px !important; }
        }
      `}</style>
    </div>
  );
}
