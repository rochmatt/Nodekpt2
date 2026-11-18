
import { previewData, previewFetch, previewRole } from '@/preview/api.mjs';

const defaultAuth = previewData('/api/auth/me', { role: 'BUYER' });
// Pre-authenticated snapshot so SSR and client hydration render portal screens without a blank loading gate.
export const serverSessionSnapshot = Object.freeze({
  status: 'authenticated',
  user: defaultAuth.user,
  permissions: Array.isArray(defaultAuth.permissions) ? defaultAuth.permissions : ['*'],
  sessionMeta: defaultAuth.session || null,
  csrfToken: defaultAuth.csrfToken || 'preview-csrf-token',
  error: null,
});

const roleSnapshots = new Map();
function snapshotForRole(role) {
  if (!roleSnapshots.has(role)) {
    const data = previewData('/api/auth/me', { role });
    roleSnapshots.set(role, Object.freeze({
      status: 'authenticated',
      user: data.user,
      permissions: Array.isArray(data.permissions) ? data.permissions : ['*'],
      sessionMeta: data.session || null,
      csrfToken: data.csrfToken || 'preview-csrf-token',
      error: null,
    }));
  }
  return roleSnapshots.get(role);
}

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
    const current = ++generation;
    if (typeof window !== 'undefined' && snapshot.status !== 'guest') {
      const targetRole = previewRole(window.location.pathname);
      if (snapshot.status !== 'authenticated' || snapshot.user?.role !== targetRole) {
        publish(snapshotForRole(targetRole));
      }
    }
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
        if (current === generation && typeof window !== 'undefined') {
          publish(snapshotForRole(previewRole(window.location.pathname)));
        } else if (current === generation) {
          publish({ ...serverSessionSnapshot, status: 'error', error: 'SESSION_UNAVAILABLE' });
        }
      } finally { if (current === generation) pending = null; }
    })();
    return pending;
  }
  function getSnapshot() {
    if (typeof window !== 'undefined' && snapshot.status !== 'guest') {
      const expectedRole = previewRole(window.location.pathname);
      if (snapshot.status !== 'authenticated' || snapshot.user?.role !== expectedRole) {
        snapshot = snapshotForRole(expectedRole);
      }
    }
    return snapshot;
  }
  return { getSnapshot, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); }, refreshSession, clearSession };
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

