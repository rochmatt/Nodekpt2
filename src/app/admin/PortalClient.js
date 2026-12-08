'use client';

import { usePathname } from 'next/navigation';
import { AuthProvider, AuthGuard } from '../components/AuthProvider';
import { ToastProvider } from '../components/Toast';
import DashboardLayout from '../components/DashboardLayout';
import ErrorBoundary from '../components/ErrorBoundary';

/**
 * Map admin route prefix → required permission.
 * Matched by longest prefix that matches the current pathname.
 * Routes not listed have no extra permission check (only `role=ADMIN`).
 */
const ROUTE_PERMISSIONS = [
  ['/admin/settings',   'settings.read'],
  ['/admin/site-design', 'settings.read'],
  ['/admin/site-content', 'settings.read'],
  ['/admin/ai',         'settings.read'],
  ['/admin/users',      'users.read'],
  ['/admin/orders/invoice', 'tax.read'],  // invoice doc carries buyer tax PII (NPWP/address) — matches the backend gate; longer prefix wins over /admin/orders
  ['/admin/orders',     'orders.read'],
  ['/admin/finance',    'finance.read'],
  // Must be listed explicitly: matching is `pathname === prefix || pathname.startsWith(prefix + '/')`, so
  // '/admin/finance-center' is NOT covered by '/admin/finance' and would otherwise only need role=ADMIN.
  // (The page itself also asks the server whether the Finance Center is switched on; see FinanceCenterHome.)
  ['/admin/finance-center', 'finance.read'],
  ['/admin/sales',      'finance.read'],
  ['/admin/qris-payments', 'finance.read'],
  ['/admin/marketplace-ranking', 'packages.read'],
  ['/admin/promotions', 'promotions.read'],
  ['/admin/drivers',    'os.write'],
  ['/admin/tickets',    'tickets.read'],
  ['/admin/queue',      'stats.read'],
  ['/admin/moderation', 'moderation.read'],
  ['/admin/proxy',      'proxy.manage'],
  ['/admin/proxy711',   'proxy.manage'],
  ['/admin/hetzner',    'hetzner.manage'],
  ['/admin/kimsufi',    'kimsufi.manage'],
  ['/admin/webhorizon', 'webhorizon.manage'],
  ['/admin/hosthatch',  'hosthatch.manage'],
  ['/admin/vpsttt',     'vpsttt.manage'],
  ['/admin/vultr',      'vultr.manage'],
  ['/admin/datalix',    'datalix.manage'],
  ['/admin/seo',        'settings.read'],
];

function requiredPermissionFor(pathname) {
  if (!pathname) return null;
  // Sort by longest prefix first so that nested routes match correctly.
  const sorted = [...ROUTE_PERMISSIONS].sort((a, b) => b[0].length - a[0].length);
  const match = sorted.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix + '/'));
  return match ? match[1] : null;
}

function AdminGuard({ children }) {
  const pathname = usePathname();
  const permission = requiredPermissionFor(pathname);
  return (
    <AuthGuard roles={['ADMIN']} permission={permission}>
      {children}
    </AuthGuard>
  );
}

export default function AdminLayout({ children }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <AdminGuard>
          <DashboardLayout>
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </DashboardLayout>
        </AdminGuard>
      </ToastProvider>
    </AuthProvider>
  );
}
