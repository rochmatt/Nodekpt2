import { absoluteUrl } from '../../../lib/seo';

// Per-location canonical. Without its own metadata this route inherited
// `canonical: '/marketplace'` from the parent layout, so every cloud location
// page declared itself a duplicate of the marketplace index.
export async function generateMetadata({ params }) {
  // Next 16: params is a Promise and must be awaited.
  const { location } = await params;
  const pretty = decodeURIComponent(String(location || ''))
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const path = `/marketplace/cloud/${location}`;
  const title = `Cloud VPS ${pretty}`;
  const description = `Sewa cloud VPS di ${pretty} — bandingkan harga dan spesifikasi dari berbagai penyedia.`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', url: absoluteUrl(path), title, description },
  };
}

export default function Layout({ children }) {
  return children;
}
