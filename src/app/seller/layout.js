'use client';

import { usePathname } from 'next/navigation';
import { AuthProvider, AuthGuard } from '../components/AuthProvider';
import { ToastProvider } from '../components/Toast';
import DashboardLayout from '../components/DashboardLayout';
import ErrorBoundary from '../components/ErrorBoundary';

export default function SellerLayout({ children }) {
  const pathname = usePathname();
  // Any invoice detail view under /seller/invoices/* opens in its own tab and
  // reads/prints as a standalone document: render it WITHOUT the dashboard chrome
  // (sidebar, top bar, onboarding banners), keeping only auth + toast + error
  // boundary so the pay button and session guard still work. Only the list itself
  // (/seller/invoices, no trailing segment) keeps the chrome.
  const bareInvoice = /^\/seller\/invoices\/.+/.test(pathname || '');
  const inner = <ErrorBoundary>{children}</ErrorBoundary>;
  return (
    <AuthProvider>
      <AuthGuard roles={['SELLER', 'ADMIN']} deniedRedirect="/buyer/become-seller?from=seller">
        <ToastProvider>
          {bareInvoice ? inner : <DashboardLayout>{inner}</DashboardLayout>}
        </ToastProvider>
      </AuthGuard>
    </AuthProvider>
  );
}
