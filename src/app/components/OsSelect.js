'use client';

/**
 * OsSelect — an accessible, theme-safe single-select dropdown that shows the
 * real OS logo (via <OsIcon/>) next to each option, for replacing native
 * <select>s in the OS pickers.
 *
 * Why not reuse Combobox.js: that component renders text-only rows and hardcodes
 * light-only hover/selected fills (#f0fdfa/#ecfeff) that don't flip in dark mode.
 * These pickers live on dark-ready buyer surfaces (/marketplace, /buyer), so this
 * component uses CSS theme tokens throughout. It mirrors Combobox's interaction
 * model — portal into <body>, getBoundingClientRect anchoring with flip-above,
 * mousedown-outside + Escape dismissal, and Arrow/Enter/Home/End keyboard nav.
 *
 * Options are normalised by the caller:
 *   { value, label, os, windows? }
 *     value   — returned by onChange and matched against `value` (keep it the
 *               exact string the backend expects: a label for dedicated, an id
 *               for bare-metal reinstall).
 *     label   — visible text.
 *     os      — string fed to OsIcon for logo resolution (usually the label).
 *     windows — optional; renders a small "Windows" tag on the row.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { OsIcon } from '../lib/osIcon';

const MAX_H = 280;

// Measure before paint on the client (avoids a first-frame flash at 0,0), but
// fall back to useEffect during SSR where useLayoutEffect is a no-op + warns.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export default function OsSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select OS',
  ariaLabel = 'Operating system',
  ariaLabelledBy,
  radius = 8,
  disabled = false,
  zIndex = 1000,
  style,
}) {
  const instanceId = useId();
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0, maxHeight: MAX_H });
  const [active, setActive] = useState(-1);
  const typeBuf = useRef('');
  const typeAt = useRef(0);

  const selectedIdx = options.findIndex((o) => o.value === value);
  const selected = selectedIdx >= 0 ? options[selectedIdx] : null;
  // Read the current selection inside the open effect without making it a
  // dependency (so re-seeding doesn't clobber in-flight keyboard nav).
  const selectedIdxRef = useRef(selectedIdx);
  selectedIdxRef.current = selectedIdx;

  const measure = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const spaceBelow = vh - r.bottom - 8;
    const spaceAbove = r.top - 8;
    const dropUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const avail = dropUp ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(120, Math.min(MAX_H, avail));
    setPos({
      left: r.left,
      width: r.width,
      top: dropUp ? r.top - maxHeight - 4 : r.bottom + 4,
      maxHeight,
    });
  }, []);

  // Open: measure before paint (no 0,0 flash), seed the active row to the current
  // selection, focus the list. Keyed on `open` only — value changes while open
  // must not re-seed and discard the user's keyboard navigation.
  useIsoLayoutEffect(() => {
    if (!open) return undefined;
    measure();
    setActive(selectedIdxRef.current >= 0 ? selectedIdxRef.current : 0);
    const raf = requestAnimationFrame(() => listRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open, measure]);

  // Re-anchor on scroll/resize while open (matches Combobox).
  useEffect(() => {
    if (!open) return undefined;
    const onMove = () => measure();
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, measure]);

  // Outside-click dismiss. mousedown (not click) so the trigger doesn't re-open.
  useEffect(() => {
    if (!open) return undefined;
    function onDown(e) {
      if (triggerRef.current?.contains(e.target)) return;
      if (listRef.current?.contains(e.target)) return;
      setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Keep the active row scrolled into view.
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-oidx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const closeTo = useCallback((refocus) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const pick = useCallback((opt) => {
    if (opt) onChange?.(opt.value);
    closeTo(true);
  }, [onChange, closeTo]);

  function typeAhead(ch) {
    const now = Date.now();
    typeBuf.current = (now - typeAt.current > 800 ? '' : typeBuf.current) + ch.toLowerCase();
    typeAt.current = now;
    const idx = options.findIndex((o) => String(o.label).toLowerCase().startsWith(typeBuf.current));
    if (idx >= 0) setActive(idx);
  }

  function onListKeyDown(e) {
    // Tab/Escape both close and return focus to the trigger so the browser's
    // natural tab order resumes from there (the popup is portaled to <body>, so
    // letting default Tab run would strand focus at the end of the document).
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeTo(true); return; }
    if (!options.length) return;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); break;
      case 'ArrowUp': e.preventDefault(); setActive((i) => Math.max(0, i - 1)); break;
      case 'Home': e.preventDefault(); setActive(0); break;
      case 'End': e.preventDefault(); setActive(options.length - 1); break;
      case 'Enter': case ' ': e.preventDefault(); pick(options[active]); break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); typeAhead(e.key); }
        break;
    }
  }

  function onTriggerKeyDown(e) {
    // Enter/Space are handled by the native button click; only arrows need to
    // open the list explicitly (buttons don't do that natively).
    if (open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    }
  }

  const triggerStyle = {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '9px 11px',
    border: `1px solid ${open ? 'var(--accent-primary)' : 'var(--border-color)'}`,
    borderRadius: radius,
    background: 'var(--bg-card)',
    color: selected ? 'var(--text-primary)' : 'var(--text-muted)',
    fontSize: 14,
    fontFamily: 'inherit',
    cursor: disabled ? 'not-allowed' : 'pointer',
    boxSizing: 'border-box',
    textAlign: 'left',
    opacity: disabled ? 0.6 : 1,
    ...style,
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabelledBy ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledBy}
        style={triggerStyle}
      >
        {selected ? <OsIcon os={selected.os} size={18} /> : null}
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          style={{ flexShrink: 0, color: 'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
          aria-hidden="true"
        />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          aria-label={ariaLabelledBy ? undefined : ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-activedescendant={active >= 0 ? `${instanceId}opt-${active}` : undefined}
          onKeyDown={onListKeyDown}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width: pos.width,
            maxHeight: pos.maxHeight,
            overflowY: 'auto',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 8,
            boxShadow: 'var(--shadow-lg)',
            zIndex,
            padding: 4,
            outline: 'none',
          }}
        >
          {options.length === 0 ? (
            <div style={{ padding: '10px 12px', fontSize: 13, color: 'var(--text-muted)' }}>—</div>
          ) : (
            options.map((o, i) => {
              const isSel = o.value === value;
              const isActive = i === active;
              return (
                <button
                  key={o.value}
                  id={`${instanceId}opt-${i}`}
                  data-oidx={i}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    border: 'none',
                    borderRadius: 6,
                    background: isActive ? 'var(--bg-tertiary)' : 'transparent',
                    color: isSel ? 'var(--accent-primary)' : 'var(--text-primary)',
                    fontSize: 13,
                    fontWeight: isSel ? 600 : 400,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'background .1s',
                  }}
                >
                  <OsIcon os={o.os} size={20} />
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {o.label}
                  </span>
                  {o.windows ? (
                    <span style={{
                      flexShrink: 0, fontSize: 10, fontWeight: 600, letterSpacing: 0.2,
                      padding: '1px 6px', borderRadius: 999,
                      border: '1px solid var(--border-color-hover)', color: 'var(--text-muted-strong)',
                    }}>Windows</span>
                  ) : null}
                  {isSel ? <Check size={15} style={{ flexShrink: 0, color: 'var(--accent-primary)' }} aria-hidden="true" /> : null}
                </button>
              );
            })
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
