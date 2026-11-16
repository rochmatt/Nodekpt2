'use client';

/**
 * Chrome for public pages that also serve signed-in users (marketplace, blog, CMS pages,
 * contact, legal, status and the two installer tools): DashboardLayout for a signed-in
 * user, PublicShell for everyone else, inside the auth + toast providers.
 *
 * While the session check runs, a request that carried a session cookie (`hasSession`,
 * read on the server by lib/sessionCookie) shows a spinner — it is about to become the
 * dashboard — and every other request renders the page in PublicShell straight away.
 * That puts the page itself (headings, products, JSON-LD) in the server HTML for guests
 * and crawlers, where a spinner used to be.
 */
import { AuthProvider, useAuth } from './AuthProvider';
import { ToastProvider } from './Toast';
import DashboardLayout from './DashboardLayout';
import PublicShell from './PublicShell';
import ErrorBoundary from './ErrorBoundary';

function Chrome({ hasSession, children }) {
  const { user, loading } = useAuth();
  if (loading && hasSession) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'var(--bg-primary, #f8fafc)' }}>
        <div className="spinner" />
      </div>
    );
  }
  const inner = <ErrorBoundary>{children}</ErrorBoundary>;
  return user ? <DashboardLayout>{inner}</DashboardLayout> : <PublicShell>{inner}</PublicShell>;
}

export default function SessionChrome({ hasSession = false, children }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <Chrome hasSession={hasSession}>{children}</Chrome>
      </ToastProvider>
    </AuthProvider>
  );
}
