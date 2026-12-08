import { absoluteUrl } from '../../lib/seo';

// Own canonical so this route isn't treated as a duplicate of /marketplace.
export async function generateMetadata() {
  const path = '/marketplace/cloudeka';
  // Never the supplier's name on a buyer page (owner 2026-11-21).
  const title = 'Cloud VPS Jakarta';
  const description = 'Sewa cloud VPS di Jakarta — tagihan bulanan dari saldo wallet.';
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
