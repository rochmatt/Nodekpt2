'use client';

/**
 * Mobile-only filter wrapper. On phones (<= 768px) renders a "Filter (N)"
 * trigger button that opens a bottom-sheet modal containing the filter UI;
 * on desktop renders nothing (the page's regular sidebar filter handles it).
 *
 * Buffered apply: the sheet maintains its own local `tempFilters` copy so the
 * user can adjust freely without firing fetches on every change. Tapping
 * "Apply" commits via `onApply(tempFilters)`; tapping "Reset" clears local
 * state. Closing without applying discards changes.
 *
 * Usage (render-prop child receives tempFilters + setTempFilters):
 *
 *   <MobileFilterSheet filters={filters} onApply={apply} activeCount={n}>
 *     {({ tempFilters, setTempFilters }) => (
 *       <BareMetalFilters filters={tempFilters} facets={facets} onChange={setTempFilters} />
 *     )}
 *   </MobileFilterSheet>
 */

import { useEffect, useState, useRef } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMobileLayer } from '../lib/mobileLayers';

export default function MobileFilterSheet({
  filters,
  onApply,
  onReset,
  activeCount = 0,
  resultCount,
  triggerLabel: triggerLabelProp,
  applyLabel,
  resetLabel: resetLabelProp,
  children,
}) {
  const t = useTranslations('filterSheet');
  const triggerLabel = triggerLabelProp ?? t('trigger');
  const resetLabel = resetLabelProp ?? t('reset');
  const [open, setOpen] = useState(false);
  const [tempFilters, setTempFilters] = useState(filters);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  // Focus into the sheet on open, trap Tab inside it, return focus to the
  // trigger on close (Escape is also handled by the effect below).
  useMobileLayer({ open, panelRef, onClose: () => setOpen(false), triggerRef });

  // Re-sync local buffer with the parent state every time the sheet OPENS,
  // so it always starts from the currently-applied filters.
  useEffect(() => { if (open) setTempFilters(filters); }, [open, filters]);

  function handleApply() {
    onApply(tempFilters);
    setOpen(false);
  }

  function handleReset() {
    // Clear local first so the user can see the cleared state, then either
    // bubble the reset up (parent's onReset) or just apply the empty state.
    const cleared = onReset ? onReset(true) : null;
    setTempFilters(cleared || {});
  }

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        onClick={() => setOpen(true)}
        className="mfsTrigger"
        aria-expanded={open}
        aria-controls="mfs-drawer"
        aria-haspopup="dialog"
        style={{
          display: 'none', // shown only on mobile via CSS rule below
          alignItems: 'center', gap: 8,
          padding: '10px 14px', borderRadius: 10, cursor: 'pointer',
          background: 'var(--bg-card)', border: '1px solid var(--border-color)',
          color: 'var(--tw-slate-900)', fontSize: 14, fontWeight: 600,
          position: 'relative',
        }}>
        <SlidersHorizontal size={16} strokeWidth={2.2} />
        {triggerLabel}
        {activeCount > 0 && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            minWidth: 20, height: 20, padding: '0 6px',
            background: '#0d9488', color: '#fff',
            borderRadius: 999, fontSize: 11, fontWeight: 700,
          }}>{activeCount}</span>
        )}
      </button>

      {open && (
        <div data-shell-overlay onClick={() => setOpen(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 500,
            background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(2px)',
            display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
            animation: 'mfsFade 0.18s ease-out',
          }}>
          <div onClick={(e) => e.stopPropagation()}
            ref={panelRef}
            id="mfs-drawer" tabIndex={-1}
            role="dialog" aria-modal="true" aria-label={triggerLabel}
            style={{
              width: '100%', maxHeight: '88vh',
              background: 'var(--bg-card)', borderTopLeftRadius: 18, borderTopRightRadius: 18,
              display: 'flex', flexDirection: 'column',
              boxShadow: '0 -20px 60px -20px rgba(15,23,42,0.35)',
              animation: 'mfsSlide 0.28s cubic-bezier(0.2,0.9,0.3,1.1)',
            }}>
            {/* Handle bar + header */}
            <div style={{ padding: '10px 16px 0' }}>
              <div style={{
                width: 40, height: 4, borderRadius: 2,
                background: 'var(--border-color-hover)', margin: '0 auto 12px',
              }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--tw-slate-900)' }}>{triggerLabel}</h3>
                <button type="button" onClick={() => setOpen(false)} aria-label={t('close')}
                  style={{ border: 'none', background: 'var(--tw-slate-100)', color: 'var(--tw-slate-600)', cursor: 'pointer', display: 'inline-flex', padding: 6, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Scrollable filter body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px 12px' }}>
              {typeof children === 'function'
                ? children({ tempFilters, setTempFilters })
                : children}
            </div>

            {/* Sticky footer with Reset + Apply */}
            <div style={{
              display: 'flex', gap: 10, padding: '12px 16px',
              borderTop: '1px solid var(--border-color)', background: 'var(--bg-card)',
              paddingBottom: 'calc(12px + env(safe-area-inset-bottom))',
            }}>
              <button type="button" onClick={handleReset}
                style={{
                  flex: '0 0 auto', padding: '12px 18px', borderRadius: 10,
                  background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--tw-slate-600)',
                  fontSize: 14, fontWeight: 600, cursor: 'pointer',
                }}>
                {resetLabel}
              </button>
              <button type="button" onClick={handleApply}
                style={{
                  flex: 1, padding: '12px 18px', borderRadius: 10, border: 'none',
                  background: '#0d9488', color: '#fff', fontSize: 14, fontWeight: 700,
                  cursor: 'pointer', boxShadow: '0 6px 16px -4px rgba(13,148,136,0.35)',
                }}>
                {applyLabel || (typeof resultCount === 'number' ? t('showResults', { n: resultCount }) : t('apply'))}
              </button>
            </div>
          </div>

          <style>{`
            @keyframes mfsFade  { from { opacity: 0; } to { opacity: 1; } }
            @keyframes mfsSlide { from { transform: translateY(20px); } to { transform: translateY(0); } }
          `}</style>
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .mfsTrigger { display: inline-flex !important; }
        }
      `}</style>
    </>
  );
}
