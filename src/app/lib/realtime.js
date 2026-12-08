'use client';

/**
 * Shared Server-Sent Events client — ONE EventSource for the whole app.
 *
 * Components (ChatBell, NotificationBell) subscribe by event kind and get a
 * nudge ({ kind: 'chat'|'notification', … }) the instant the backend pushes;
 * they then refetch through the normal endpoints. The connection opens on the
 * first subscribe and closes when the last subscriber leaves.
 *
 * Auth is the HttpOnly session cookie, sent automatically (same-origin). If the
 * user isn't authenticated the stream returns 401 → EventSource goes CLOSED and
 * we drop the handle (no retry storm); components keep their poll intervals as a
 * fallback, so realtime is a pure accelerator, never a dependency.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

let es = null;
const handlers = new Set(); // { kind, fn }

function dispatch(payload) {
  for (const h of handlers) {
    if (!h.kind || h.kind === payload?.kind) {
      try { h.fn(payload); } catch { /* one subscriber's error must not break the others */ }
    }
  }
}

function open() {
  if (es || typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  try {
    es = new EventSource(`${API_BASE}/api/realtime/stream`, { withCredentials: true });
    es.onmessage = (e) => {
      if (!e.data) return; // heartbeat comments have no data
      let payload;
      try { payload = JSON.parse(e.data); } catch { return; }
      dispatch(payload);
    };
    es.onerror = () => {
      // Transient drop → readyState CONNECTING, EventSource auto-reconnects
      // (do nothing). Fatal (401 / wrong content-type) → CLOSED and it will
      // NOT reconnect, so release the handle for a future subscribe to retry.
      if (es && es.readyState === EventSource.CLOSED) es = null;
    };
  } catch { es = null; }
}

function close() {
  if (es) { try { es.close(); } catch { /* noop */ } es = null; }
}

/**
 * Subscribe to realtime nudges. `kind` filters by event kind ('chat',
 * 'notification', or null/undefined for all). Returns an unsubscribe fn.
 */
export function subscribeRealtime(kind, fn) {
  const h = { kind, fn };
  handlers.add(h);
  open();
  return function unsubscribe() {
    handlers.delete(h);
    if (handlers.size === 0) close();
  };
}
