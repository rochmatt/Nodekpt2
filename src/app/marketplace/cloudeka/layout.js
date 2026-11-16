import { absoluteUrl } from '../../lib/seo';

// Own canonical so this route isn't treated as a duplicate of /marketplace.
export async function generateMetadata() {
  const path = '/marketplace/cloudeka';
  const title = 'Deka Flexi VPS — Cloudeka Jakarta';
  const description = 'Sewa cloud VPS Cloudeka (Lintasarta) Deka Flexi di Jakarta — tagihan bulanan dari saldo wallet.';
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
