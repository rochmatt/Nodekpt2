
import { previewFetch } from '@/preview/api.mjs';
/**
 * Server layout for a single product page. Fetches the package by slug from
 * the public marketplace API and emits:
 *
 *   - Page-specific <title> + meta description + canonical
 *   - Open Graph + Twitter card with the actual cover image so social shares
 *     show the product instead of the default site preview
 *   - Product / Offer / AggregateRating + BreadcrumbList JSON-LD so Google can
 *     render rich results (price, rating, stock badge)
 *
 * The actual interactive product page (page.js) stays a client component —
 * this layout just wraps it server-side for SEO.
 */
import { notFound } from 'next/navigation';
import JsonLd from '../../components/JsonLd';
import {
  SITE_URL,
  SITE_NAME,
  absoluteUrl,
  productJsonLd,
  breadcrumbJsonLd,
} from '../../lib/seo';

const API_BASE = '';

/**
 * Best-effort fetch. Returns:
 *   - the package object on success
 *   - the string 'GONE' when the API says 404 (deleted / archived / never
 *     existed) → callers emit noindex + a real 404
 *   - null on a transient upstream error → callers stay resilient (no hard 404)
 */
async function fetchPackage(slug) {
  try {
    const r = await previewFetch(`${API_BASE}/api/marketplace/packages/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 }, // 5-minute cache
    });
    if (r.status === 404) return 'GONE';
    if (!r.ok) return null;
    const data = await r.json();
    return data?.package || 'GONE';
  } catch { return null; }
}

function formatRupiah(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}

/**
 * Placeholder-safe spec strings for a package's <title> / meta description.
 *
 * BAREMETAL (seller-owned dedicated) packages store PLACEHOLDER vcpu/ramMb/diskGb
 * (1 / 65536 / 1), so `${pkg.vcpu} vCPU · ${pkg.diskGb} GB SSD` renders the
 * misleading "1 vCPU · 1 GB SSD". The real hardware comes from the resolved
 * bareMetalSpec {cpu, ramGb, disks} the detail API attaches. Returns null for
 * non-baremetal / unresolved so callers keep the existing VPS wording.
 */
function bareMetalBits(pkg) {
  if (!pkg || pkg.fulfillmentType !== 'BAREMETAL' || !pkg.bareMetalSpec) return null;
  const b = pkg.bareMetalSpec;
  const ram = b.ramGb ? `${b.ramGb} GB RAM` : null;
  return {
    // CPU is usually already the package name, so the title leads with RAM · disk.
    short: [ram, b.disks].filter(Boolean).join(' · '),
    long: [b.cpu, ram, b.disks].filter(Boolean).join(', '),
    location: pkg.location || b.location || 'Indonesia',
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const pkg = await fetchPackage(slug);
  // Gone (deleted/archived) or a transient error → emit a hard noindex so search
  // engines drop the URL. noindex is the decisive deindex signal and, unlike the
  // HTTP status, renders reliably on this Next version. The layout additionally
  // renders the not-found UI for human visitors.
  if (!pkg || pkg === 'GONE') {
    return {
      title: 'Paket tidak ditemukan',
      robots: { index: false, follow: false },
    };
  }
  const bm = bareMetalBits(pkg);
  const specStr = bm ? (bm.short || pkg.name) : `${pkg.vcpu} vCPU · ${pkg.diskGb} GB SSD`;
  const title = `${pkg.name} — ${specStr} · ${formatRupiah(pkg.priceMonthly)}/bln`;
  const fallbackDesc = bm
    ? `Dedicated server ${bm.long} di ${bm.location}. Mulai dari ${formatRupiah(pkg.priceMonthly)}/bulan di NodeKPT.`
    : `VPS ${pkg.vcpu} vCPU, ${pkg.ramMb} MB RAM, ${pkg.diskGb} GB SSD di ${pkg.location || 'Indonesia'}. Mulai dari ${formatRupiah(pkg.priceMonthly)}/bulan di NodeKPT.`;
  const description = (pkg.description?.trim() || fallbackDesc).slice(0, 280);
  const url = `/marketplace/${pkg.slug || slug}`;
  const cover = pkg.images?.[0]?.url ? absoluteUrl(pkg.images[0].url) : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: pkg.name,
      description,
      url,
      type: 'website',
      siteName: SITE_NAME,
      images: cover ? [{ url: cover, width: 1200, height: 630, alt: pkg.name }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: pkg.name,
      description,
      images: cover ? [cover] : undefined,
    },
  };
}

export default async function PackageDetailLayout({ children, params }) {
  const { slug } = await params;
  const pkg = await fetchPackage(slug);
  // Confirmed-gone (deleted / archived / never existed) → return a real HTTP
  // 404 so search engines drop the URL instead of seeing a soft-404 (200 OK).
  // A transient API error returns null and still renders, keeping the page up.
  if (pkg === 'GONE') notFound();
  const ld = [];
  if (pkg) {
    // Give the Product node a placeholder-safe fallback description too, so a
    // BAREMETAL box with no seller description doesn't emit "1 vCPU · 1 GB SSD".
    const bm = bareMetalBits(pkg);
    ld.push(productJsonLd(pkg, bm ? { description: `Dedicated server ${bm.long} di ${bm.location}.` } : undefined));
    ld.push(breadcrumbJsonLd([
      { name: 'Beranda', url: '/' },
      { name: 'Marketplace', url: '/marketplace' },
      { name: pkg.name, url: `/marketplace/${pkg.slug || slug}` },
    ]));
  }
  return (
    <>
      {ld.length > 0 && <JsonLd data={ld} />}
      {children}
    </>
  );
}
