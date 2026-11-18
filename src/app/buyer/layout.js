'use client';

import { usePathname } from 'next/navigation';
import { AuthProvider, AuthGuard } from '../components/AuthProvider';
import { ToastProvider } from '../components/Toast';
import DashboardLayout from '../components/DashboardLayout';
import ErrorBoundary from '../components/ErrorBoundary';

export default function BuyerLayout({ children }) {
  const pathname = usePathname() || '/buyer';
  const bareInvoice = /^\/buyer\/invoices\/.+/.test(pathname);
  const inner = <ErrorBoundary>{children}</ErrorBoundary>;

  return (
    <AuthProvider>
      <AuthGuard roles={['BUYER', 'SELLER', 'ADMIN']}>
        <ToastProvider>
          {bareInvoice ? inner : <DashboardLayout>{inner}</DashboardLayout>}
        </ToastProvider>
      </AuthGuard>
    </AuthProvider>
  );
}
