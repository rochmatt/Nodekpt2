'use client';

import { usePathname } from 'next/navigation';
import { AuthProvider, AuthGuard } from '../components/AuthProvider';
import { ToastProvider } from '../components/Toast';
import DashboardLayout from '../components/DashboardLayout';
import ErrorBoundary from '../components/ErrorBoundary';

export default function BuyerLayout({ children }) {
  const pathname = usePathname();
  // Any invoice detail view under /buyer/invoices/* — the MINV document
  // (/buyer/invoices/:id) and the per-order receipt (/buyer/invoices/order/:n) —
  // opens in its own tab and reads as a standalone document: render it WITHOUT the
  // dashboard chrome (sidebar, top bar, onboarding banners), keeping only auth +
  // toast + error boundary so the pay button and session guard still work. Only
  // the list itself (/buyer/invoices, no trailing segment) keeps the chrome.
  const bareInvoice = /^\/buyer\/invoices\/.+/.test(pathname || '');
  const inner = <ErrorBoundary>{children}</ErrorBoundary>;
  return (
    <AuthProvider>
      {/* SELLER included: a seller can also act as a buyer (own orders, wallet,
          bare-metal, subscriptions). Mirrors the backend's
          authorize('BUYER','SELLER','ADMIN') on /api/buyer. Without SELLER here,
          a buyer who upgrades to seller gets bounced off /buyer/* (blank page)
          and loses access to orders they already placed. */}
      <AuthGuard roles={['BUYER', 'SELLER', 'ADMIN']}>
        <ToastProvider>
          {bareInvoice ? inner : <DashboardLayout>{inner}</DashboardLayout>}
        </ToastProvider>
      </AuthGuard>
    </AuthProvider>
  );
}
