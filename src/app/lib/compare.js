'use client';

/**
 * Client-side compare list. Mirrors the cart's localStorage pattern so it
 * survives reloads, syncs across tabs, and stays purely browser-local (no
 * server roundtrips). Capped at 4 items because a side-by-side table beyond
 * that doesn't fit on a desktop card and definitely doesn't fit on mobile.
 *
 * Items are deduplicated by packageId — clicking the same product twice
 * removes it (toggle semantics) rather than adding a duplicate.
 */

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const CompareContext = createContext(null);
const STORAGE_KEY = 'nodekpt_compare_v1';
const MAX_ITEMS = 4;

export function CompareProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);

  // Hydrate from localStorage on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed.slice(0, MAX_ITEMS));
      }
    } catch { /* ignore corrupt storage */ }
    setReady(true);
  }, []);

  // Persist on every change.
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* ignore quota */ }
  }, [items, ready]);

  // Cross-tab sync.
  useEffect(() => {
    function onStorage(e) {
      if (e.key === STORAGE_KEY) {
        try { setItems(e.newValue ? JSON.parse(e.newValue) : []); } catch { /* ignore */ }
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /**
   * Toggle a product. If it's already in the list, remove it. Otherwise add
   * (up to the MAX_ITEMS cap). Returns the new "isComparing" boolean so the
   * caller can update its own UI immediately without re-reading state.
   */
  const toggle = useCallback((product) => {
    if (!product?.packageId && !product?.id) return false;
    const key = product.packageId || product.id;
    let nowIn = false;
    setItems((prev) => {
      const idx = prev.findIndex((it) => (it.packageId || it.id) === key);
      if (idx >= 0) {
        nowIn = false;
        return prev.filter((_, i) => i !== idx);
      }
      if (prev.length >= MAX_ITEMS) {
        // Caller decides whether to show a toast; we silently refuse here.
        nowIn = false;
        return prev;
      }
      nowIn = true;
      return [...prev, normalize(product)];
    });
    return nowIn;
  }, []);

  const remove = useCallback((key) => {
    setItems((prev) => prev.filter((it) => (it.packageId || it.id) !== key));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const has = useCallback((key) => {
    return items.some((it) => (it.packageId || it.id) === key);
  }, [items]);

  const value = useMemo(() => ({
    items, ready,
    count: items.length,
    max: MAX_ITEMS,
    toggle, remove, clear, has,
  }), [items, ready, toggle, remove, clear, has]);

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

/** Strip a product down to the fields the compare table actually renders. */
function normalize(p) {
  return {
    id: p.id,
    packageId: p.packageId || p.id,
    slug: p.slug,
    name: p.name,
    image: p.images?.[0]?.url || p.image || null,
    priceMonthly: Number(p.priceMonthly) || 0,
    vcpu: p.vcpu,
    ramMb: p.ramMb,
    diskGb: p.diskGb,
    bandwidthGb: p.bandwidthGb,
    bandwidthMbps: p.bandwidthMbps,
    location: p.location,
    rating: Number(p.rating) || 0,
    reviewCount: Number(p.reviewCount) || 0,
    stock: p.stock,
    sellerName: p.seller?.storeName || p.sellerName || '',
    sellerKyc: p.seller?.kycStatus || null,
    productType: p.productType,
  };
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    // Inert fallback if used outside the provider — avoid crashing pages
    // that happen to render a card before CompareProvider mounts.
    return {
      items: [], ready: false, count: 0, max: MAX_ITEMS,
      toggle: () => false, remove: () => {}, clear: () => {}, has: () => false,
    };
  }
  return ctx;
}
