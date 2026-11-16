'use client';

/**
 * Combobox — searchable single-select dropdown.
 *
 * Why this exists: native `<select>` opens a dropdown owned by the browser
 * that can't be sized, scrolled internally, or filtered. With ~200 country
 * options or 38 provinces, the native popup either overflows the viewport
 * (rendering above sticky headers, looking broken) or forces the user to
 * scroll a huge list with no way to type-ahead.
 *
 * Behaviour:
 *   - Click the trigger to open. Type to filter (case-insensitive substring).
 *   - Arrow keys to navigate, Enter to pick, Escape to close.
 *   - Click outside or press Tab to close without choosing.
 *   - Options live in a portal anchored under document.body so z-index never
 *     fights with parent overflow/transform contexts.
 *
 * Public API:
 *   <Combobox
 *     value={code}          ← controlled string
 *     onChange={(v) => …}
 *     options={[{value, label}, …]}
 *     placeholder="Pilih…"
 *     allowEmpty             ← include a "— None —" row at the top
 *     emptyLabel="— Lainnya —"
 *     disabled
 *   />
 */

import { useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

const DROPDOWN_MAX_HEIGHT = 280;
const ITEM_HEIGHT = 34;

export default function Combobox({
  value,
  onChange,
  options,
  placeholder: placeholderProp,
  allowEmpty = false,
  emptyLabel: emptyLabelProp,
  disabled = false,
  ariaLabel,
}) {
  const t = useTranslations('combobox');
  const tc = useTranslations('common');
  const placeholder = placeholderProp ?? t('placeholder');
  const emptyLabel = emptyLabelProp ?? t('none');
  const [open, setOpen]       = useState(false);
  const [query, setQuery]     = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [pos, setPos]         = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef(null);
  const listRef    = useRef(null);
  const inputRef   = useRef(null);

  // Selected option lookup. `value` may be empty for the "no selection" case.
  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value],
  );

  // Filter the option list against the user's typed query.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = allowEmpty
      ? [{ value: '', label: emptyLabel }, ...options]
      : options;
    if (!q) return base;
    return base.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
  }, [options, query, allowEmpty, emptyLabel]);

  // Anchor the popup to the trigger using getBoundingClientRect on open. We
  // intentionally re-measure on scroll/resize while open so the popup tracks
  // the trigger if the page shifts behind it.
  function measure() {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const margin = 4;
    const spaceBelow = window.innerHeight - r.bottom;
    const spaceAbove = r.top;
    const fitsBelow = spaceBelow >= DROPDOWN_MAX_HEIGHT + margin;
    const top = fitsBelow || spaceAbove < spaceBelow
      ? r.bottom + margin
      : r.top - DROPDOWN_MAX_HEIGHT - margin;
    setPos({ top, left: r.left, width: r.width });
  }

  useLayoutEffect(() => {
    if (!open) return;
    measure();
    const onScroll = () => measure();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open]);

  // Focus the search input as soon as the popup mounts, and reset the
  // highlighted row to the top.
  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  // Click-outside dismisses. We listen on `mousedown` (not click) so the
  // trigger's own click handler doesn't immediately re-open after we close.
  useEffect(() => {
    if (!open) return;
    function onDown(e) {
      if (triggerRef.current?.contains(e.target)) return;
      if (listRef.current?.contains(e.target))    return;
      setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Keep the active row visible inside the scroll container.
  useEffect(() => {
    if (!open || !listRef.current) return;
    const scroller = listRef.current.querySelector('[data-options]');
    if (!scroller) return;
    const top = activeIdx * ITEM_HEIGHT;
    if (top < scroller.scrollTop) scroller.scrollTop = top;
    else if (top + ITEM_HEIGHT > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = top + ITEM_HEIGHT - scroller.clientHeight;
    }
  }, [activeIdx, open]);

  function pick(opt) {
    onChange?.(opt.value);
    setOpen(false);
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = filtered[activeIdx];
      if (opt) pick(opt);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="form-input"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((v) => !v)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 8, cursor: disabled ? 'not-allowed' : 'pointer', textAlign: 'left',
          color: selected ? 'var(--text-primary, #0f172a)' : 'var(--text-muted, #94a3b8)',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={16} style={{ flexShrink: 0, color: 'var(--text-muted, #94a3b8)' }} />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={listRef}
          role="listbox"
          style={{
            position: 'fixed',
            top: pos.top, left: pos.left, width: pos.width,
            maxHeight: DROPDOWN_MAX_HEIGHT,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 9,
            boxShadow: '0 12px 28px rgba(15,23,42,.18)',
            display: 'flex', flexDirection: 'column',
            zIndex: 1000,
            overflow: 'hidden',
          }}
        >
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '8px 10px', borderBottom: '1px solid var(--bg-secondary)', background: 'var(--bg-primary)',
          }}>
            <Search size={14} color="#94a3b8" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActiveIdx(0); }}
              onKeyDown={onKeyDown}
              placeholder={tc('search')}
              style={{
                flex: 1, border: 'none', outline: 'none', background: 'transparent',
                fontSize: 13, color: 'var(--text-primary, #0f172a)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => { setQuery(''); inputRef.current?.focus(); }}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'inline-flex', color: '#94a3b8' }}
                aria-label={t('clear')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div data-options style={{ overflowY: 'auto', flex: 1 }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '14px 12px', textAlign: 'center', fontSize: 12, color: '#94a3b8' }}>
                {t('noResults')}
              </div>
            ) : (
              filtered.map((opt, i) => {
                const isSelected = opt.value === value;
                const isActive = i === activeIdx;
                return (
                  <div
                    key={`${opt.value}::${opt.label}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => pick(opt)}
                    style={{
                      padding: '8px 12px', height: ITEM_HEIGHT, boxSizing: 'border-box',
                      cursor: 'pointer',
                      fontSize: 13,
                      background: isActive ? 'var(--bg-tertiary)' : 'transparent',
                      color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary, #0f172a)',
                      fontWeight: isSelected ? 600 : 400,
                      display: 'flex', alignItems: 'center',
                    }}
                  >
                    {opt.label}
                  </div>
                );
              })
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
