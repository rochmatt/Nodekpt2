'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * Affiliate link capture. On any page opened with ?aff=CODE it stores the first-party cookie
 * `nk_aff = CODE.<click time ms>` (last click wins) and reports the visit once per code per
 * browser session (stats only). The order API reads the cookie at checkout and decides whether
 * the order earns a commission (store program on, click inside the store's window, not the
 * buyer's or seller's own link).
 *
 * The cookie lives as long as the platform's longest allowed window (affiliate.maxCookieDays,
 * public setting); each store's own window is enforced on the server. No setState anywhere, so
 * this is safe under the set-state-in-effect rule.
 */
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useBranding } from './BrandingContext';

const CODE_RE = /^[A-Za-z0-9]{8}$/;
const API_BASE = '';

export default function AffiliateTracker() {
  const pathname = usePathname() || '/';
  const b = useBranding();
  const enabled = b['affiliate.enabled'] !== false;
  const maxDays = Math.min(365, Math.max(1, Number(b['affiliate.maxCookieDays']) || 90));

  useEffect(() => {
    if (!enabled) return;
    try {
      const raw = new URLSearchParams(window.location.search).get('aff');
      if (!raw || !CODE_RE.test(raw)) return;
      const code = raw.toUpperCase();
      const host = window.location.hostname;
      const isIp = /^[\d.]+$/.test(host) || host.includes(':');
      const domain = !isIp && host.includes('.') ? `; Domain=.${host.split('.').slice(-2).join('.')}` : '';
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `nk_aff=${code}.${Date.now()}; Max-Age=${maxDays * 86400}; Path=/${domain}; SameSite=Lax${secure}`;
      const key = `nk:aff-click:${code}`;
      let seen = false;
      try { seen = sessionStorage.getItem(key) === '1'; sessionStorage.setItem(key, '1'); } catch { /* storage blocked */ }
      if (seen) return;
      previewFetch(`${API_BASE}/api/affiliate/click`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, path: window.location.pathname }),
        keepalive: true,
      }).catch(() => {});
    } catch { /* cookies blocked — nothing to keep */ }
  }, [pathname, enabled, maxDays]);

  return null;
}
