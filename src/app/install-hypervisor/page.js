
import { previewFetch } from '@/preview/api.mjs';
/**
 * /install-hypervisor — the public page for dedicated-server owners (InstallHypervisor: the
 * honeycomb carve, the start form, how an install runs, FAQ, close). Server Component: the
 * public marketplace stats are fetched here, the FAQPage JSON-LD mirrors the visible FAQ word
 * for word, and the display face (Plus Jakarta Sans, as on the homepage) is self-hosted by
 * next/font. Metadata comes from ./layout.js. Previous client page: scratchpad backup only.
 */
import { Plus_Jakarta_Sans } from 'next/font/google';
import { getTranslations } from 'next-intl/server';
import InstallHypervisor from './InstallHypervisor';
import JsonLd from '../components/JsonLd';

const display = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-display', display: 'swap' });

export const revalidate = 300;

const API_BASE = '';
const FAQ_COUNT = 6;

/** { sellers, locations } or null when the stats could not be loaded. */
async function getStats() {
  try {
    const r = await previewFetch(`${API_BASE}/api/marketplace/stats`, { next: { revalidate: 300 } });
    if (!r.ok) return null;
    const d = await r.json();
    const st = d && d.stats;
    return st ? { sellers: Number(st.totalSellers) || 0, locations: Number(st.totalLocations) || 0 } : null;
  } catch {
    return null;
  }
}

export default async function Page() {
  const [stats, t] = await Promise.all([getStats(), getTranslations('installHypervisor')]);
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: Array.from({ length: FAQ_COUNT }, (_, i) => ({
      '@type': 'Question',
      name: t(`faq${i + 1}q`),
      acceptedAnswer: { '@type': 'Answer', text: t(`faq${i + 1}a`) },
    })),
  };
  return (
    <div className={display.variable}>
      <JsonLd data={faq} />
      <InstallHypervisor stats={stats} />
    </div>
  );
}
