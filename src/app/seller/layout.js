'use client';

import { usePathname } from 'next/navigation';
import { AuthProvider, AuthGuard } from '../components/AuthProvider';
import { ToastProvider } from '../components/Toast';
import DashboardLayout from '../components/DashboardLayout';
import ErrorBoundary from '../components/ErrorBoundary';

export default function SellerLayout({ children }) {
  const pathname = usePathname() || '/seller';
  const bareInvoice = /^\/seller\/invoices\/.+/.test(pathname);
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
