
import { previewFetch } from '@/preview/api.mjs';
/**
 * Per-product proxy detail layout. Overrides the parent catalog layout's static
 * metadata with product-specific title/description/canonical, and emits a hard
 * noindex when the product is gone (deleted / archived / never existed) so
 * search engines drop the URL.
 */
import JsonLd from '../../../components/JsonLd';
import { productJsonLd } from '../../../lib/seo';

const API_BASE = '';

async function fetchProduct(slug) {
  try {
    const r = await previewFetch(`${API_BASE}/api/marketplace/packages/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 },
    });
    if (r.status === 404) return 'GONE';
    if (!r.ok) return null;
    const data = await r.json();
    return data?.package || 'GONE';
  } catch { return null; }
}

function rupiah(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}

// Proxy-shaped description shared by the page meta AND the Product JSON-LD, so
// the structured data never falls back to the VPS-shaped "vcpu/ramMb" string.
function proxyDescription(pkg) {
  const ips = pkg.proxyConfig?.numberOfIps;
  return (pkg.description?.trim()
    || `Proxy residential 9proxy${ips ? ` ${ips} IP` : ''}. Auto-delivery share code setelah pembayaran — tinggal redeem di 9proxy. Mulai ${rupiah(pkg.priceMonthly)}/bulan di NodeKPT.`).slice(0, 280);
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const pkg = await fetchProduct(slug);
  if (!pkg || pkg === 'GONE') {
    return { title: 'Produk proxy tidak ditemukan', robots: { index: false, follow: false } };
  }
  const ips = pkg.proxyConfig?.numberOfIps;
  const title = `${pkg.name} — ${ips ? `${ips} IP Residential · ` : ''}${rupiah(pkg.priceMonthly)}/bln`;
  const description = proxyDescription(pkg);
  const url = `/marketplace/proxy/${pkg.slug || slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title: pkg.name, description, url, type: 'website' },
  };
}

export default async function ProxyDetailLayout({ children, params }) {
  // Proxy detail pages had metadata but zero structured data. Emit a Product
  // JSON-LD so they can win rich results like the VPS pages do. The fetch is
  // deduped by Next within the request (same URL + revalidate as generateMetadata).
  const { slug } = await params;
  const pkg = await fetchProduct(slug);
  const jsonLd = pkg && pkg !== 'GONE'
    ? productJsonLd(pkg, { path: `/marketplace/proxy/${pkg.slug || slug}`, description: proxyDescription(pkg) })
    : null;
  return (
    <>
      {jsonLd && <JsonLd data={jsonLd} />}
      {children}
    </>
  );
}
