
import { previewFetch } from '@/preview/api.mjs';
/**
 * /marketplace/dedicated — seller-owned dedicated servers as a price ladder
 * (DedicatedLadder). Server Component: the catalog is fetched here so the list arrives
 * with the page instead of a client round-trip, plus ItemList + FAQPage JSON-LD (the
 * FAQ mirrors the visible questions word for word). Metadata comes from ./layout.js.
 * Distinct from /marketplace/bare-metal (the line NodeKPT supplies itself).
 */
import { getTranslations } from 'next-intl/server';
import DedicatedLadder from './DedicatedLadder';
import JsonLd from '../../components/JsonLd';
import { absoluteUrl } from '../../lib/seo';
import { dealPriceAfter } from '../../lib/promo';

export const revalidate = 120;

const API_BASE = '';
const FAQ_COUNT = 4;

/** null = the catalog could not be loaded (shown as an error, not as "no servers"). */
async function getServers() {
  try {
    const r = await previewFetch(`${API_BASE}/api/marketplace/dedicated`, { next: { revalidate: 120 } });
    if (!r.ok) return null;
    const d = await r.json();
    return Array.isArray(d.servers) ? d.servers : [];
  } catch {
    return null;
  }
}

export default async function Page() {
  const servers = await getServers();
  const t = await getTranslations('marketplaceDedicated');

  // Same order as the ladder's default view (monthly price a buyer pays now, cheapest first).
  const monthly = (sv) => dealPriceAfter(sv.deal) ?? Number(sv.priceMonthly);
  const ladder = (servers || []).slice().sort((a, b) => monthly(a) - monthly(b));
  const itemList = ladder.length ? {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t('title'),
    numberOfItems: ladder.length,
    itemListElement: ladder.map((sv, i) => ({
      '@type': 'ListItem', position: i + 1, url: absoluteUrl(`/marketplace/${sv.slug}`), name: sv.name,
    })),
  } : null;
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
    <>
      {itemList && <JsonLd data={itemList} />}
      <JsonLd data={faq} />
      <DedicatedLadder servers={servers} />
    </>
  );
}
