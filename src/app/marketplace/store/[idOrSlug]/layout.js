
import { previewFetch } from '@/preview/api.mjs';
/**
 * Server layout for a public seller storefront. Mirrors the product layout:
 * fetches the seller by id-or-slug from the public marketplace API and emits
 * per-store SEO so each store ranks on its own name instead of the generic
 * site defaults.
 *
 *   - Page-specific <title> + meta description + canonical (slug form)
 *   - Open Graph + Twitter card using the store's cover/logo
 *   - Organization + BreadcrumbList JSON-LD
 *   - noindex + real 404 for stores that don't exist / aren't approved
 *
 * The interactive store page (page.js) stays a client component — this layout
 * only wraps it server-side for crawlers.
 */
import { notFound } from 'next/navigation';
import JsonLd from '../../../components/JsonLd';
import {
  SITE_URL,
  SITE_NAME,
  absoluteUrl,
  storeJsonLd,
  breadcrumbJsonLd,
} from '../../../lib/seo';

const API_BASE = '';

/**
 * Best-effort fetch. Returns the seller object on success, the string 'GONE'
 * when the API 404s (deleted / not approved / never existed) so callers emit
 * noindex + a real 404, or null on a transient upstream error so the page
 * stays resilient.
 */
async function fetchStore(idOrSlug) {
  try {
    const r = await previewFetch(`${API_BASE}/api/marketplace/sellers/${encodeURIComponent(idOrSlug)}`, {
      next: { revalidate: 300 }, // 5-minute cache
    });
    if (r.status === 404) return 'GONE';
    if (!r.ok) return null;
    const data = await r.json();
    return data?.seller || 'GONE';
  } catch { return null; }
}

export async function generateMetadata({ params }) {
  const { idOrSlug } = await params;
  const seller = await fetchStore(idOrSlug);
  if (!seller || seller === 'GONE') {
    return {
      title: 'Store not found',
      robots: { index: false, follow: false },
    };
  }
  const title = `${seller.storeName} — VPS Seller`;
  const description = (seller.description?.trim()
    || `Browse VPS plans from ${seller.storeName} on ${SITE_NAME}. Compare specs and prices, pay securely, and get your server live in minutes.`).slice(0, 280);
  const url = `/marketplace/store/${seller.slug || idOrSlug}`;
  const cover = seller.coverImageUrl ? absoluteUrl(seller.coverImageUrl)
    : (seller.logoUrl ? absoluteUrl(seller.logoUrl) : undefined);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: seller.storeName,
      description,
      url,
      type: 'website',
      siteName: SITE_NAME,
      images: cover ? [{ url: cover, width: 1200, height: 630, alt: seller.storeName }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: seller.storeName,
      description,
      images: cover ? [cover] : undefined,
    },
  };
}

export default async function StoreLayout({ children, params }) {
  const { idOrSlug } = await params;
  const seller = await fetchStore(idOrSlug);
  // Confirmed-gone → real HTTP 404 so crawlers drop the URL. A transient API
  // error returns null and still renders so the store stays reachable.
  if (seller === 'GONE') notFound();
  const ld = [];
  if (seller) {
    ld.push(storeJsonLd(seller));
    ld.push(breadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'Marketplace', url: '/marketplace' },
      { name: seller.storeName, url: `/marketplace/store/${seller.slug || idOrSlug}` },
    ]));
  }
  return (
    <>
      {ld.length > 0 && <JsonLd data={ld} />}
      {children}
    </>
  );
}
