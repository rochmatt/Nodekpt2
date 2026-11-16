/**
 * Server layout for the public /status page. The page is intentionally
 * standalone — wrapped in PublicShell for guests and DashboardLayout for
 * logged-in users so the chrome matches the rest of the marketplace.
 */
import SessionChrome from '../components/SessionChrome';
import { hasSessionCookie } from '../lib/sessionCookie';

export const metadata = {
  title: 'Status Sistem — NodeKPT',
  description: 'Pantau status realtime layanan NodeKPT: marketplace, checkout, pembayaran, provisioning VPS, dan monitoring.',
  alternates: { canonical: '/status' },
  openGraph: {
    title: 'Status Sistem — NodeKPT',
    description: 'Status realtime layanan marketplace NodeKPT.',
    url: '/status',
    type: 'website',
  },
};

export default async function StatusLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
