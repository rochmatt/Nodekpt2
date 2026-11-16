/**
 * Server layout for the marketplace surface. Provides:
 *   - Listing-level SEO metadata (title + canonical + OG)
 *   - The chrome (PublicShell for guests, DashboardLayout for logged-in users)
 *     via SessionChrome; a request without a session cookie is server-rendered
 *     in full, so the listings are in the HTML.
 *
 * Per-route layouts (e.g. marketplace/[slug]/layout.js) override the metadata
 * with product-specific data — Next.js merges shallow-most-recent wins.
 */
import SessionChrome from '../components/SessionChrome';
import { DesignScope } from '../components/design/SiteDesignContext';
import { hasSessionCookie } from '../lib/sessionCookie';

export const metadata = {
  title: 'Marketplace VPS — Bandingkan Harga dari Banyak Seller Terpercaya',
  description: 'Browse koleksi VPS dari banyak seller marketplace NodeKPT. Filter lokasi, spec, harga. VPS aktif dalam menit setelah pembayaran.',
  alternates: { canonical: '/marketplace' },
  openGraph: {
    title: 'Marketplace VPS — NodeKPT',
    description: 'Bandingkan harga VPS dari banyak seller terpercaya. Pembayaran aman, kontrol penuh via panel.',
    url: '/marketplace',
    type: 'website',
  },
};

export default async function MarketplaceLayout({ children }) {
  return <DesignScope><SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome></DesignScope>;
}
