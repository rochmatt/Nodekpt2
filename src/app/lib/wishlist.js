'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * Wishlist hook. Hybrid storage:
 *
 *   - Anonymous users → localStorage only. We never bounce them to /auth/login
 *     just for clicking the heart icon — that's a hostile UX.
 *   - Logged-in users → server-backed (POST/DELETE /api/buyer/wishlist), with
 *     localStorage acting as an optimistic mirror so the UI reacts instantly.
 *
 * On mount we try `GET /api/buyer/wishlist`. If it returns 200 the user is
 * signed in and we merge the server list with whatever's in localStorage
 * (union — anything saved while logged out gets pushed up). If we get 401
 * we stay in local-only mode silently.
 *
 * Mutations write through to local immediately; server calls happen in the
 * background and failures are swallowed so a flaky network never strands
 * the UI in a bad state.
 */

import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';

const WishlistContext = createContext(null);
const STORAGE_KEY = 'nodekpt_wishlist_v1';
const API_BASE = '';

function readLocal() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function writeLocal(items) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* quota */ }
}

function normalize(p) {
  return {
    packageId: p.packageId || p.id,
    slug: p.slug,
    name: p.name,
    image: p.images?.[0]?.url || p.image || null,
    priceMonthly: Number(p.priceMonthly) || 0,
    vcpu: p.vcpu,
    ramMb: p.ramMb,
    diskGb: p.diskGb,
    location: p.location,
    sellerName: p.seller?.storeName || p.sellerName || '',
    sellerKyc: p.seller?.kycStatus || null,
    productType: p.productType,
    fulfillmentType: p.fulfillmentType,
    // Real hardware for BAREMETAL cards (package vcpu/ramMb/diskGb are placeholders).
    bareMetalSpec: p.bareMetalSpec ?? null,
    rating: Number(p.rating) || 0,
    reviewCount: Number(p.reviewCount) || 0,
    stock: p.stock,
    addedAt: p.wishlistedAt || p.addedAt || new Date().toISOString(),
  };
}

async function authedFetch(path, opts = {}) {
  const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
  return previewFetch(`${API_BASE}${path}`, {
    ...opts,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...(opts.headers || {}),
    },
  });
}

export function WishlistProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  // Whether the server reported us as authenticated on hydrate. Drives whether
  // toggles also fire API calls (anonymous = local only).
  const authedRef = useRef(false);

  // Hydrate: read localStorage immediately so the UI shows hearts even before
  // the API roundtrip; then attempt to pull the server list. If logged in,
  // merge & push any local-only items to the server.
  useEffect(() => {
    const local = readLocal();
    setItems(local);

    (async () => {
      try {
        const res = await authedFetch('/api/buyer/wishlist', { method: 'GET' });
        if (res.status === 401 || res.status === 403) {
          // Anonymous: stay local-only.
          setReady(true);
          return;
        }
        if (!res.ok) { setReady(true); return; }
        const data = await res.json();
        const serverItems = Array.isArray(data?.items) ? data.items.map(normalize) : [];
        authedRef.current = true;

        // Union: server is source of truth, but flush any local-only items
        // up (with best-effort POST) so saves made while logged out persist
        // once the user logs in.
        const serverIds = new Set(serverItems.map((i) => i.packageId));
        const localOnly = local.filter((i) => !serverIds.has(i.packageId));

        for (const i of localOnly) {
          authedFetch('/api/buyer/wishlist', {
            method: 'POST',
            body: JSON.stringify({ packageId: i.packageId }),
          }).catch(() => { /* best effort */ });
        }

        const merged = [...serverItems, ...localOnly];
        setItems(merged);
        writeLocal(merged);
      } catch {
        // Network error — keep local view as-is.
      } finally {
        setReady(true);
      }
    })();
  }, []);

  // Persist whenever items mutate after hydration.
  useEffect(() => {
    if (!ready) return;
    writeLocal(items);
  }, [items, ready]);

  // Cross-tab sync.
  useEffect(() => {
    function onStorage(e) {
      if (e.key !== STORAGE_KEY) return;
      try { setItems(e.newValue ? JSON.parse(e.newValue) : []); } catch { /* ignore */ }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const has = useCallback((packageId) => {
    return items.some((i) => i.packageId === packageId);
  }, [items]);

  const add = useCallback((product) => {
    const norm = normalize(product);
    setItems((prev) => {
      if (prev.some((i) => i.packageId === norm.packageId)) return prev;
      return [norm, ...prev];
    });
    if (authedRef.current) {
      authedFetch('/api/buyer/wishlist', {
        method: 'POST',
        body: JSON.stringify({ packageId: norm.packageId }),
      }).catch(() => { /* best effort */ });
    }
  }, []);

  const remove = useCallback((packageId) => {
    setItems((prev) => prev.filter((i) => i.packageId !== packageId));
    if (authedRef.current) {
      authedFetch(`/api/buyer/wishlist/${encodeURIComponent(packageId)}`, {
        method: 'DELETE',
      }).catch(() => { /* best effort */ });
    }
  }, []);

  const toggle = useCallback((product) => {
    const id = product.packageId || product.id;
    if (!id) return false;
    if (items.some((i) => i.packageId === id)) {
      remove(id);
      return false;
    }
    add(product);
    return true;
  }, [items, add, remove]);

  const clear = useCallback(() => {
    // Server clear isn't a single endpoint — iterate. Background only.
    if (authedRef.current) {
      items.forEach((i) => {
        authedFetch(`/api/buyer/wishlist/${encodeURIComponent(i.packageId)}`, {
          method: 'DELETE',
        }).catch(() => {});
      });
    }
    setItems([]);
  }, [items]);

  const value = useMemo(() => ({
    items, ready,
    count: items.length,
    has, add, remove, toggle, clear,
  }), [items, ready, has, add, remove, toggle, clear]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    return {
      items: [], ready: false, count: 0,
      has: () => false, add: () => {}, remove: () => {},
      toggle: () => false, clear: () => {},
    };
  }
  return ctx;
}
