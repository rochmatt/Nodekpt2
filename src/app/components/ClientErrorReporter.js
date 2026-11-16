'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * Sends uncaught browser errors (window "error" + "unhandledrejection", and render errors caught by
 * ErrorBoundary via reportClientError) to POST /api/public/client-errors, where the backend groups
 * them for Admin → AI Assistant → Rekomendasi. Production only and deliberately quiet: noise is
 * dropped (extensions, ResizeObserver, aborted/offline requests, stale-build chunk errors that
 * ErrorBoundary reloads anyway, Next.js control flow), each distinct message is sent once per page
 * load and at most 10 per page load, fire-and-forget. No cookies, no request bodies, no user data —
 * only the message, stack, page path and whether someone is logged in. Renders nothing.
 */
import { useEffect } from 'react';

const API_BASE = '';
const MAX_PER_PAGE = 10;
const NOISE = /ResizeObserver loop|^Script error\.?$|NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)|ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|AbortError|aborted|^Failed to fetch$|^Load failed$|NetworkError when attempting to fetch|^Session expired$|Network request failed/i;
const EXTENSION = /(chrome|moz|safari(-web)?|ms-browser)-extension:\/\//i;

let sent = 0;
const seen = new Set();

function messageOf(err, fallback) {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object') {
    if (typeof err.message === 'string') return err.message;
    try { return JSON.stringify(err).slice(0, 300); } catch { /* circular */ }
  }
  return fallback || '';
}

export function reportClientError(kind, err, meta = {}) {
  try {
    if (process.env.NODE_ENV !== 'production' || typeof window === 'undefined' || sent >= MAX_PER_PAGE) return;
    if (err && typeof err.digest === 'string' && err.digest.startsWith('NEXT_')) return;
    const message = String(messageOf(err, meta.message)).trim().slice(0, 500);
    if (!message || NOISE.test(message)) return;
    const stack = err instanceof Error && err.stack ? String(err.stack).slice(0, 4000) : '';
    if (EXTENSION.test(stack) || EXTENSION.test(meta.source || '')) return;
    const key = `${kind}|${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    sent += 1;
    let loggedIn = false;
    try { loggedIn = !!sessionStorage.getItem('_csrf'); } catch { /* storage blocked */ }
    previewFetch(`${API_BASE}/api/public/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      keepalive: true,
      body: JSON.stringify({
        kind, message, stack,
        source: String(meta.source || '').slice(0, 300), line: meta.line || 0, col: meta.col || 0,
        page: window.location.pathname, loggedIn,
      }),
    }).catch(() => {});
  } catch { /* the reporter must never throw */ }
}

export default function ClientErrorReporter() {
  useEffect(() => {
    const onError = (e) => reportClientError('error', e.error || e.message, { message: e.message, source: e.filename, line: e.lineno, col: e.colno });
    const onRejection = (e) => reportClientError('unhandledrejection', e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
