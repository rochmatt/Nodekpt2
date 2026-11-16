'use client';

/**
 * Shared accessibility helpers for the marketplace faceted filters
 * (MarketplaceFilters, BareMetalFilters) and their mobile sheets.
 *
 * Two hooks:
 *   - useRovingTabIndex — arrow-key roving focus over a group of chips/toggles.
 *   - useFilterSheetA11y — focus-in / focus-trap / return-focus for a modal sheet.
 *
 * Kept in one place so both filter components behave identically for keyboard
 * and screen-reader users (the parity the audit asked for).
 */
import { useEffect, useRef, useCallback } from 'react';
import { createElement } from 'react';

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Roving-tabindex arrow-key navigation for one group of chips / toggle buttons.
 *
 * Mark each item with `data-roving`; spread the returned `onKeyDown` on the
 * group container (which should also carry role="group"/"radiogroup"). Exactly
 * one item stays in the Tab order (tabindex 0); ArrowLeft/Right + ArrowUp/Down
 * move focus AND the tabstop between items, Home/End jump to the ends. The tab-
 * stop is re-synced whenever `signature` changes (pass the list's identity, e.g.
 * its joined keys) so a facet-result update never leaves focus/tabstop adrift —
 * if the previously focused chip survives it keeps focus, otherwise the group's
 * active (or first) chip becomes the single tabstop.
 */
export function useRovingTabIndex(containerRef, signature) {
  const getItems = useCallback(
    () => (containerRef.current ? Array.from(containerRef.current.querySelectorAll('[data-roving]')) : []),
    [containerRef],
  );

  useEffect(() => {
    const items = getItems();
    if (!items.length) return;
    const focused = items.indexOf(document.activeElement);
    const pressed = items.findIndex(
      (n) => n.getAttribute('aria-pressed') === 'true' || n.getAttribute('aria-checked') === 'true',
    );
    const stop = focused >= 0 ? focused : pressed >= 0 ? pressed : 0;
    items.forEach((n, i) => { n.tabIndex = i === stop ? 0 : -1; });
  }, [getItems, signature]);

  return useCallback(
    (e) => {
      const items = getItems();
      if (!items.length) return;
      const idx = items.indexOf(document.activeElement);
      if (idx < 0) return;
      let to = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (idx + 1) % items.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (idx - 1 + items.length) % items.length;
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = items.length - 1;
      else return;
      e.preventDefault();
      items.forEach((n, i) => { n.tabIndex = i === to ? 0 : -1; });
      items[to].focus();
    },
    [getItems],
  );
}

/**
 * A group container (default <div>) that wires roving-tabindex arrow-key nav to
 * its `data-roving` children. Rendering it as a COMPONENT (not the raw hook)
 * gives each on-screen copy its own ref — needed because the filter body is
 * rendered twice (desktop panel + mobile drawer). Pass `signature` = the item
 * list's identity so the tabstop re-syncs when facet results change.
 */
export function RovingGroup({ as = 'div', signature, children, ...rest }) {
  const ref = useRef(null);
  const onKeyDown = useRovingTabIndex(ref, signature);
  return createElement(as, { ref, onKeyDown, ...rest }, children);
}

/**
 * Modal-sheet keyboard a11y: while `open`, move focus into the panel, trap Tab
 * inside it, close on Escape, and return focus to the trigger (or whatever was
 * focused) when it closes. Gives a mobile filter drawer the same keyboard
 * behaviour a pointer user gets. `panelRef` → the dialog element; `triggerRef`
 * (optional) → the button that opened it (focus returns there).
 */
export function useFilterSheetA11y(open, panelRef, { onClose, triggerRef } = {}) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const restoreTo = (triggerRef && triggerRef.current) || document.activeElement;
    const focusables = () =>
      Array.from(panel ? panel.querySelectorAll(FOCUSABLE) : []).filter((n) => n.offsetParent !== null);

    const raf = requestAnimationFrame(() => { focusables()[0]?.focus(); });

    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current?.(); return; }
      if (e.key !== 'Tab' || !panel) return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey, true);
      if (restoreTo && typeof restoreTo.focus === 'function') restoreTo.focus();
    };
  }, [open, panelRef, triggerRef]);
}
