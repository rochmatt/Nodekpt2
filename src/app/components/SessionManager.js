'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * SessionManager — sliding session refresh + inactivity auto-logout.
 *
 * WHY
 *   The session's idle window (backend `sessionIdleMs`, default 2h) is SLIDING:
 *   POST /api/auth/refresh moves `expiresAt` forward. This component drives that
 *   refresh from real user activity, so an active session never dies mid-work,
 *   while an idle one auto-expires ~idleMs after the last activity (a warning
 *   modal counts down the final seconds first, so logout is never a surprise).
 *
 * HOW
 *   - Activity (mouse/keyboard/scroll/touch/tab-focus) triggers a refresh, but
 *     THROTTLED (at most once per ~idleMs/4) so continuous work is a handful of
 *     calls, not one per event.
 *   - A 1s ticker compares now to the local `expiresAt`. Approaching it, it shows
 *     the warning; at it, it logs out — but always CONFIRMS with the server first
 *     (GET /api/auth/me is read-only and does NOT slide), so another tab that
 *     kept the session alive, or a sleeping laptop's clock jump, can't cause a
 *     false logout. The server is always the authority.
 *
 * Rendered only when signed in (see AuthProvider), so hooks here assume a user.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { ShieldAlert, LogOut } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useMobileLayer } from '../lib/mobileLayers';

const API_BASE = '';
const DEFAULT_IDLE_MS = 2 * 60 * 60 * 1000;
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'wheel'];

export default function SessionManager() {
  const { sessionMeta, endSessionExpired, logout } = useAuth();
  const t = useTranslations('sessionTimeout');

  const idleMs = sessionMeta?.idleMs || DEFAULT_IDLE_MS;
  // Refresh at most this often while active — a fraction of the idle window so
  // the sliding stays well ahead of expiry, capped at 10 min for long windows.
  const throttleMs = Math.min(10 * 60 * 1000, Math.max(30 * 1000, Math.floor(idleMs / 4)));
  // Start warning this long before expiry (cap 60s; shrink for tiny idle windows).
  const warnMs = Math.min(60 * 1000, Math.max(10 * 1000, Math.floor(idleMs / 8)));

  const expiresAtRef = useRef(0);       // ms epoch of the local view of expiry
  const lastRefreshRef = useRef(0);     // ms epoch of the last refresh attempt
  const warnSyncedRef = useRef(false);  // did we server-confirm on entering the warn zone?
  const confirmingRef = useRef(false);  // a final /me confirm is in flight
  const [warnLeft, setWarnLeft] = useState(null); // seconds left, or null when not warning

  // Seed / re-seed the local expiry whenever the server tells us a new one.
  useEffect(() => {
    if (sessionMeta?.expiresAt) {
      expiresAtRef.current = new Date(sessionMeta.expiresAt).getTime();
      warnSyncedRef.current = false;
      setWarnLeft(null);
    }
  }, [sessionMeta?.expiresAt]);

  // POST /api/auth/refresh — slides the window. 401 => really gone => log out.
  const refresh = useCallback(async () => {
    lastRefreshRef.current = Date.now();
    try {
      const res = await previewFetch(`${API_BASE}/api/auth/refresh`, { method: 'POST', credentials: 'include' });
      if (res.status === 401) { endSessionExpired(); return false; }
      if (res.ok) {
        const d = await res.json();
        if (d?.expiresAt) expiresAtRef.current = new Date(d.expiresAt).getTime();
        setWarnLeft(null);
        warnSyncedRef.current = false;
        return true;
      }
    } catch { /* transient — a later tick / activity retries */ }
    return false;
  }, [endSessionExpired]);

  // GET /api/auth/me — read-only, does NOT slide. Used to CONFIRM the authoritative
  // expiry before warning/logging out (multi-tab safety). Returns a DISCRIMINATED
  // status so callers can be fail-safe: 'gone' (401 → really over, logout fired),
  // 'ok' (fresh expiresAt applied), or 'error' (offline / frozen tab → UNKNOWN,
  // never treat as expired). Only 'gone'/'ok' are definitive server signals.
  const syncFromServer = useCallback(async () => {
    try {
      const res = await previewFetch(`${API_BASE}/api/auth/me`, { credentials: 'include' });
      if (res.status === 401) { endSessionExpired(); return 'gone'; }
      if (res.ok) {
        const d = await res.json();
        if (d?.session?.expiresAt) expiresAtRef.current = new Date(d.session.expiresAt).getTime();
        return 'ok';
      }
      return 'error'; // 5xx / non-ok — unknown, do not log out on this
    } catch { return 'error'; } // network — unknown, retry next tick
  }, [endSessionExpired]);

  // Activity → throttled refresh. The handler is cheap (a timestamp compare); only
  // once per throttle window does it actually hit the network.
  useEffect(() => {
    const onActivity = () => {
      if (Date.now() - lastRefreshRef.current >= throttleMs) refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        // Returning to the tab: get the authoritative expiry, then refresh if it's
        // time (the interval was likely throttled/paused while hidden).
        syncFromServer().then(() => {
          if (Date.now() - lastRefreshRef.current >= throttleMs) refresh();
        });
      }
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh, syncFromServer, throttleMs]);

  // 1s ticker: warn near expiry, log out at expiry (server-confirmed).
  useEffect(() => {
    const id = setInterval(() => {
      const left = expiresAtRef.current - Date.now();

      if (left <= 0) {
        if (!confirmingRef.current) {
          confirmingRef.current = true;
          // Confirm with the server before ending — another tab may have slid it,
          // and a FAILED confirm must never be read as "expired" (fail-safe).
          syncFromServer().then((status) => {
            confirmingRef.current = false;
            // 'gone' already logged out inside syncFromServer. 'ok' = the server
            // gave a fresh expiry; end only if it too is past. 'error' = unknown
            // (offline / throttled tab) → do NOT log out, retry next tick.
            if (status === 'ok' && expiresAtRef.current - Date.now() <= 0) endSessionExpired();
          });
        }
        return;
      }

      if (left <= warnMs) {
        if (!warnSyncedRef.current) {
          // One authoritative check on entering the warn zone, so a session kept
          // alive elsewhere doesn't nag here.
          warnSyncedRef.current = true;
          syncFromServer();
        }
        setWarnLeft(Math.ceil(left / 1000)); // React dedupes identical values
      } else {
        warnSyncedRef.current = false;
        setWarnLeft(null); // no-op re-render when already null
      }
    }, 1000);
    return () => clearInterval(id);
  }, [warnMs, syncFromServer, endSessionExpired]);

  const warningRef = useRef(null);
  useMobileLayer({open: warnLeft !== null, panelRef: warningRef});
  if (warnLeft === null) return null;

  return (
    <div data-shell-overlay style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 16 }}>
      <div ref={warningRef} role="alertdialog" aria-modal="true" aria-label={t('title')} tabIndex={-1} style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 22, width: '100%', maxWidth: 400, boxShadow: '0 20px 50px rgba(15,23,42,.28)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
          <ShieldAlert size={19} strokeWidth={1.9} color="#b45309" />
          <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: 'var(--tw-slate-900)' }}>{t('title')}</h3>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--tw-slate-600)', lineHeight: 1.55 }}>
          {t('body', { seconds: warnLeft })}
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => logout()}>
            <LogOut size={14} strokeWidth={1.9} /> {t('logout')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => refresh()}>
            {t('stay')}
          </button>
        </div>
      </div>
    </div>
  );
}
