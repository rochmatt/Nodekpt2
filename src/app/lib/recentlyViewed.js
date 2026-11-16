'use client';

/**
 * "Produk yang baru saja dilihat" — frontend-only, localStorage-backed.
 *
 * Recorded each time the buyer lands on a product detail page. We don't
 * sync this to the server because it's noisy (every page view), per-device
 * by nature, and not worth the privacy or DB cost.
 *
 * Capped at MAX_ITEMS — when a new view comes in, we promote it to the head
 * of the list and trim the tail. The rail surface only renders the first 8.
 */

import { useEffect, useState, useCallback } from 'react';
import { isProxyItem } from './proxyLines';

const STORAGE_KEY = 'nodekpt_recent_v1';
const MAX_ITEMS = 12;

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
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* ignore */ }
}

function snapshot(p) {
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
    productType: p.productType,
    fulfillmentType: p.fulfillmentType,
    viewedAt: new Date().toISOString(),
  };
}

/**
 * Record a product view. Idempotent within the same page session — if the
 * caller mounts twice in quick succession, the second call still just bumps
 * the head ts (no harm). Returns nothing; trigger from a useEffect on the
 * detail page.
 */
export function recordView(product) {
  if (!product) return;
  const key = product.packageId || product.id;
  if (!key) return;
  // Skip proxy products — the rail layout assumes VPS-style specs (vCPU, RAM,
  // location). A proxy product mixed in confuses the visual.
  if (isProxyItem(product)) return;
  const list = readLocal();
  const without = list.filter((i) => i.packageId !== key);
  const next = [snapshot(product), ...without].slice(0, MAX_ITEMS);
  writeLocal(next);
  // Notify other components in the same tab (storage event only fires
  // cross-tab). Listeners use the same key for cross-tab too.
  if (typeof window !== 'undefined') {
    try { window.dispatchEvent(new CustomEvent('nodekpt:recent-updated')); } catch { /* ignore */ }
  }
}

export function useRecentlyViewed({ exclude } = {}) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    setItems(readLocal());
    function refresh() { setItems(readLocal()); }
    window.addEventListener('storage', refresh);
    window.addEventListener('nodekpt:recent-updated', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('nodekpt:recent-updated', refresh);
    };
  }, []);

  const clear = useCallback(() => {
    writeLocal([]);
    setItems([]);
    if (typeof window !== 'undefined') {
      try { window.dispatchEvent(new CustomEvent('nodekpt:recent-updated')); } catch {}
    }
  }, []);

  const filtered = exclude
    ? items.filter((i) => i.packageId !== exclude)
    : items;

  return { items: filtered, count: filtered.length, clear };
}
