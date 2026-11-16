
import { previewFetch } from '@/preview/api.mjs';
// Shared only in the browser. Server renders always use this anonymous snapshot.
export const serverSessionSnapshot = Object.freeze({ status: 'loading', user: null, permissions: [], sessionMeta: null, csrfToken: null, error: null });
export function createSessionStore(request) {
  let snapshot = serverSessionSnapshot;
  let generation = 0;
  let pending = null;
  const listeners = new Set();
  const publish = value => { snapshot = value; listeners.forEach(fn => fn()); };
  function clearSession() {
    generation++;
    pending = null;
    publish({ ...serverSessionSnapshot, status: 'guest' });
  }
  function refreshSession() {
    if (pending) return pending;
    const current = ++generation;
    publish({ ...serverSessionSnapshot });
    pending = (async () => {
      try {
        const res = await request();
        if (current !== generation) return;
        if (res.status === 401) { publish({ ...serverSessionSnapshot, status: 'guest' }); return; }
        if (!res.ok) throw new Error('SESSION_UNAVAILABLE');
        const data = await res.json();
        if (current !== generation) return;
        if (!data?.user?.id) throw new Error('SESSION_INVALID');
        publish({ status: 'authenticated', user: data.user, permissions: Array.isArray(data.permissions) ? data.permissions : [], sessionMeta: data.session || null, csrfToken: data.csrfToken || null, error: null });
      } catch {
        if (current === generation) publish({ ...serverSessionSnapshot, status: 'error', error: 'SESSION_UNAVAILABLE' });
      } finally { if (current === generation) pending = null; }
    })();
    return pending;
  }
  return { getSnapshot: () => snapshot, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); }, refreshSession, clearSession };
}
let browserStore;
export function getSessionStore() {
  if (typeof window === 'undefined') return null;
  browserStore ||= createSessionStore(() => previewFetch(`${''}/api/auth/me`, { credentials: 'include' }));
  return browserStore;
}
export const subscribeSession = fn => getSessionStore()?.subscribe(fn) || (() => {});
export const getSessionSnapshot = () => getSessionStore()?.getSnapshot() || serverSessionSnapshot;
export const refreshSession = () => getSessionStore()?.refreshSession();
export const clearSession = () => getSessionStore()?.clearSession();
export function ensureSession() { if (getSessionSnapshot().status === 'loading') return refreshSession(); }
