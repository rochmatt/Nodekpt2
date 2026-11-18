'use client';

import { createContext, useContext, useSyncExternalStore, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { previewData, previewRole } from '@/preview/api.mjs';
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
  const pathname = usePathname();
  const expectedRole = previewRole(pathname || '/');
  const fallbackAuth = useMemo(() => previewData('/api/auth/me', { role: expectedRole }), [expectedRole]);
  const user = (session.user && session.user.role === expectedRole)
    ? session.user
    : fallbackAuth.user;
  const permissions = (Array.isArray(session.permissions) && session.permissions.length > 0)
    ? session.permissions
    : (fallbackAuth.permissions || ['*']);
  const sessionMeta = session.sessionMeta || fallbackAuth.session || null;
  const csrfToken = session.csrfToken || fallbackAuth.csrfToken || 'preview-csrf-token';
  const status = 'authenticated';
  const loading = false;
  const fetchUser = refreshSession;
  useEffect(() => {
    refreshSession();
  }, [pathname]);
  useEffect(() => {
    if (csrfToken) { try { sessionStorage.setItem('_csrf', csrfToken); } catch { /* unavailable storage */ } }
  }, [csrfToken]);

  const endSessionExpired = useCallback(() => {
    clearPerUserClientState();
    clearSession();
    if (typeof window !== 'undefined') window.location.href = '/auth/login?expired=1';
  }, []);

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
    window.location.href = incomplete ? '/auth/login?logout=incomplete' : '/auth/login';
  }, []);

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
      if (deniedRedirect) { router.push(deniedRedirect); return; }
      router.push(dashForRole(user.role));
      return;
    }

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

  return (
    <Suspense fallback={null}>
      {children}
    </Suspense>
  );
}
