'use client';

/**
 * Client-side shopping cart for the marketplace.
 *
 * Stored in localStorage (per-browser, survives reloads, works for guests and
 * logged-in users alike). Each line item captures a fully-configured purchase
 * intent (package + chosen variant + billing cycle), so the cart page can
 * create real orders at checkout without re-deriving anything.
 *
 * Cart items are deduplicated by their complete purchase configuration; adding
 * the same configuration again just bumps its quantity.
 */

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { trackAddToCart } from './adEvents';

const CartContext = createContext(null);
const STORAGE_KEY = 'nodekpt_cart_v1';

/** Match the order endpoint: hourly, manual and proxy delivery cannot auto-renew. */
export function supportsAutoRenew(item) {
  return item.billingMode !== 'HOURLY' && !['MANUAL', 'PROXY_9PROXY'].includes(item.fulfillmentType);
}

export function normalizeCartItem(item) {
  // Older carts did not save this choice. Never infer consent to wallet charges.
  return { ...item, autoRenew: supportsAutoRenew(item) && item.autoRenew === true };
}

/** Stable identity for every order option; display metadata and price can change. */
export function cartKey(item) {
  const i = normalizeCartItem(item);
  return JSON.stringify([
    i.packageId, i.variantId || '', i.billingCycle || 'MONTHLY',
    i.subLocation || '', i.ipKind || '', i.billingMode || 'MONTHLY',
    i.fulfillmentType || '', i.osTemplate || '', i.hostname || '',
    i.trafficKey || '', i.ipKey || '', Number(i.additionalIpv4) || 0, i.autoRenew,
  ]);
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);

  // Hydrate from localStorage once on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed.map(normalizeCartItem));
      }
    } catch { /* ignore corrupt storage */ }
    setReady(true);
  }, []);

  // Persist on every change (after initial hydration).
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* ignore quota */ }
  }, [items, ready]);

  // Sync across tabs.
  useEffect(() => {
    function onStorage(e) {
      if (e.key === STORAGE_KEY) {
        try {
          const parsed = e.newValue ? JSON.parse(e.newValue) : [];
          if (Array.isArray(parsed)) setItems(parsed.map(normalizeCartItem));
        } catch { /* ignore */ }
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addItem = useCallback((input) => {
    const item = normalizeCartItem(input);
    // Meta Pixel AddToCart (no-op unless the pixel is on). Outside the state updater,
    // which React may run twice.
    trackAddToCart({ id: item.variantId || item.packageId, name: item.name, price: item.unitPrice, qty: item.qty || 1 });
    setItems((prev) => {
      const k = cartKey(item);
      const idx = prev.findIndex((i) => cartKey(i) === k);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: (next[idx].qty || 1) + (item.qty || 1) };
        return next;
      }
      return [...prev, { ...item, qty: item.qty || 1 }];
    });
  }, []);

  const removeItem = useCallback((key) => {
    setItems((prev) => prev.filter((i) => cartKey(i) !== key));
  }, []);

  const updateQty = useCallback((key, qty) => {
    setItems((prev) => prev.map((i) => (cartKey(i) === key ? { ...i, qty: Math.max(1, qty) } : i)));
  }, []);

  // The server's current unit price (e.g. a seller promotion started or ended since the item was added).
  const updatePrice = useCallback((key, unitPrice) => {
    setItems((prev) => prev.map((i) => (cartKey(i) === key ? { ...i, unitPrice: Number(unitPrice) || 0 } : i)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const { count, subtotal } = useMemo(() => ({
    count: items.reduce((n, i) => n + (i.qty || 1), 0),
    subtotal: items.reduce((s, i) => s + (Number(i.unitPrice) || 0) * (i.qty || 1), 0),
  }), [items]);

  const value = useMemo(() => ({
    items, ready, addItem, removeItem, updateQty, updatePrice, clear, count, subtotal,
  }), [items, ready, addItem, removeItem, updateQty, updatePrice, clear, count, subtotal]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    // Be forgiving: if a component using the cart is rendered outside the
    // provider, return an inert cart instead of throwing.
    return {
      items: [], ready: false, count: 0, subtotal: 0,
      addItem: () => {}, removeItem: () => {}, updateQty: () => {}, updatePrice: () => {}, clear: () => {},
    };
  }
  return ctx;
}
