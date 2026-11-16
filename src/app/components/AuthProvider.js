'use client';

import { createContext, useContext, useSyncExternalStore, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/api';
import { clearPerUserClientState, forgetEmail } from '../lib/rememberedEmail';
import { dashForRole } from '../lib/portalPref';
import SessionManager from './SessionManager';
import { useTranslations } from 'next-intl';
import { subscribeSession, getSessionSnapshot, serverSessionSnapshot, refreshSession, clearSession } from '../lib/sessionSnapshot';

const AuthContext = createContext(null);

/**
 * Wildcard-aware permission match.
 *   "*"              → grants everything
 *   "namespace.*"    → grants any "namespace.x"
 *   exact match      → grants exact
 */
function matchPermission(grants, required) {
  if (!required) return true;
  if (!Array.isArray(grants) || grants.length === 0) return false;
  if (grants.includes('*')) return true;
  if (grants.includes(required)) return true;
  const ns = required.split('.')[0];
  if (ns && grants.includes(`${ns}.*`)) return true;
  return false;
}

export function AuthProvider({ children }) {
  const session = useSyncExternalStore(subscribeSession, getSessionSnapshot, () => serverSessionSnapshot);
  const { user, permissions, sessionMeta, status, csrfToken } = session;
  const [verified, setVerified] = useState(false);
  const loading = status === 'loading' || !verified;
  const fetchUser = refreshSession;
  useEffect(() => {
    let active = true;
    // Entering a protected portal validates the current cookie before the
    // guard acts. Concurrent public readers share this same request.
    Promise.resolve(refreshSession()).finally(() => { if (active) setVerified(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (csrfToken) { try { sessionStorage.setItem('_csrf', csrfToken); } catch { /* unavailable storage */ } }
  }, [csrfToken]);

  /**
   * End the session locally after the idle timeout / absolute cap was reached.
   * The server session is already gone (or will 401), so unlike logout() this
   * makes NO logout POST — it just clears local state and lands on login with a
   * flag so the page can explain WHY (inactivity), rather than a silent bounce.
   */
  const endSessionExpired = useCallback(() => {
    clearPerUserClientState();
    clearSession();
    if (typeof window !== 'undefined') window.location.href = '/auth/login?expired=1';
  }, []);

  /**
   * End the session.
   *
   * `allDevices` revokes every session row for this user, not just this browser — the thing you want
   * after using someone else's computer. `alsoForgetEmail` drops the remembered address; it is NOT
   * cleared by default, because remembering it is an explicit preference whose whole point is to
   * survive logout.
   *
   * The redirect happens even if the request failed: the local state is already gone, and leaving the
   * user staring at a dashboard they can no longer use is worse. The server reports a failed session
   * delete now (LOGOUT_INCOMPLETE) instead of swallowing it, so we surface that rather than pretend.
   */
  const logout = useCallback(async ({ allDevices = false, alsoForgetEmail = false } = {}) => {
    let incomplete = false;
    try {
      await api.post('/api/auth/logout', { allDevices });
    } catch (e) {
      incomplete = e?.code === 'LOGOUT_INCOMPLETE' || /LOGOUT_INCOMPLETE/.test(e?.message || '');
    }
    clearPerUserClientState();
    if (alsoForgetEmail) forgetEmail();
    clearSession();
    // Full reload, not a client-side route change: it discards every in-memory cache, React state tree
    // and RSC payload belonging to the previous user in one step.
    window.location.href = incomplete ? '/auth/login?logout=incomplete' : '/auth/login';
  }, []);

  // hasPermission(p) — single
  // hasAny(['a','b']) — at least one
  // hasAll(['a','b']) — all
  const helpers = useMemo(() => ({
    hasPermission: (p) => matchPermission(permissions, p),
    hasAny: (list) => Array.isArray(list) && list.some((p) => matchPermission(permissions, p)),
    hasAll: (list) => Array.isArray(list) && list.every((p) => matchPermission(permissions, p)),
  }), [permissions]);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      status,
      logout,
      refreshUser: fetchUser,
      permissions,
      adminRole: user?.adminRole || null,
      sessionMeta,
      endSessionExpired,
      ...helpers,
    }}>
      {children}
      {/* Sliding-refresh + inactivity auto-logout. Only active once signed in. */}
      {user && <SessionManager />}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * Auth guard component - redirects to login if not authenticated.
 * - `roles`: array of UserRole values that may access (e.g., ['ADMIN'])
 * - `permission`: optional permission string; redirects to /admin with toast if missing
 *
 * Behavior when permission denied (and user IS admin):
 *   → redirect to /admin (their landing page) and surface a sessionStorage
 *     flash "Akses ditolak". The dashboard layout displays it as a toast.
 */
export function AuthGuard({ children, roles, permission, deniedRedirect }) {
  const { user, loading, status, refreshUser, hasPermission } = useAuth();
  const t = useTranslations('mobileNavigation');
  const router = useRouter();

  useEffect(() => {
    if (loading || status === 'error') return;

    if (!user) {
      router.push('/auth/login');
      return;
    }

    if (roles && !roles.includes(user.role)) {
      // Caller-supplied landing for a denied role (e.g. a pure BUYER hitting
      // /seller/* → the "become a seller" onboarding instead of a silent bounce).
      if (deniedRedirect) { router.push(deniedRedirect); return; }
      // Otherwise send them to their own default portal, honoring the last-used
      // context (a seller who last used the Seller Centre lands there; else the
      // Client Area — "everyone is a buyer first"). Admin → console.
      router.push(dashForRole(user.role));
      return;
    }

    // Walled garden: a non-admin must have a verified email AND a completed
    // profile before any dashboard access. The /onboarding pages live OUTSIDE
    // this guard, so there is no redirect loop. Mirrors the backend
    // EnsureProfileCompleted gate (403 EMAIL_VERIFY_REQUIRED / PROFILE_INCOMPLETE).
    if (user.onboardingEnforced && user.role !== 'ADMIN') {
      const here = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/buyer';
      if (!user.isVerified) {
        router.push(`/onboarding/verify-email?next=${encodeURIComponent(here)}`);
        return;
      }
      if (!user.profileCompletedAt) {
        router.push(`/onboarding/complete-profile?next=${encodeURIComponent(here)}`);
        return;
      }
    }

    if (permission && !hasPermission(permission)) {
      // Has admin role but lacks the specific permission
      try {
        sessionStorage.setItem('_accessFlash', JSON.stringify({
          message: 'Akses ditolak',
          detail: `Sub-role kamu tidak punya izin untuk halaman ini (butuh: ${permission}).`,
          at: Date.now(),
        }));
      } catch { /* ignore */ }
      router.push('/admin');
    }
  }, [user, loading, status, router, roles, permission, hasPermission, deniedRedirect]);

  if (status === 'error') return <div role="alert" style={{ padding: 24 }}><p>{t('sessionError')}</p><button onClick={refreshUser} style={{ minHeight: 44 }}>{t('retry')}</button></div>;
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <div className="spinner" />
      </div>
    );
  }
  if (!user) return null;
  if (roles && !roles.includes(user.role)) return null;
  if (permission && !hasPermission(permission)) return null;

  return children;
}
