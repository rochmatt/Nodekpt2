
import { previewFetch } from '@/preview/api.mjs';
/**
 * /marketplace/proxy — residential IP packs from both proxy lines (9proxy share codes,
 * 711Proxy CDKeys) on one price-per-IP curve (ProxyCurve). Server Component: both
 * catalogues are fetched here so the packs arrive with the page, plus ItemList + FAQPage
 * JSON-LD (the FAQ mirrors the visible questions word for word). Metadata: ./layout.js.
 */
import { getTranslations } from 'next-intl/server';
import ProxyCurve from './ProxyCurve';
import RepositoryProxy from '../../components/design/RepositoryProxy';
import JsonLd from '../../components/JsonLd';
import { absoluteUrl } from '../../lib/seo';

export const revalidate = 120;

const API_BASE = '';
const FAQ_COUNT = 4;

/** null = that catalogue could not be loaded (shown as a notice, not as "no packs"). */
async function getProducts(path) {
  try {
    const r = await previewFetch(`${API_BASE}${path}`, { next: { revalidate: 120 } });
    if (!r.ok) return null;
    const d = await r.json();
    return Array.isArray(d.products) ? d.products : [];
  } catch {
    return null;
  }
}

export default async function Page() {
  const [nine, seven] = await Promise.all([getProducts('/api/marketplace/proxy'), getProducts('/api/marketplace/proxy711')]);
  const t = await getTranslations('marketplaceProxy');

  // Same order as the lists on the page: 9proxy by size, then 711Proxy by size.
  const size = (p) => Number(p.proxyConfig?.numberOfIps ?? p.qty) || 0;
  const items = [
    ...(nine || []).slice().sort((a, b) => size(a) - size(b)).map((p) => ({ name: `${p.name} (9proxy)`, url: `/marketplace/proxy/${p.slug || p.id}` })),
    ...(seven || []).slice().sort((a, b) => size(a) - size(b)).map((p) => ({ name: `${p.name} (711Proxy)`, url: `/marketplace/proxy711/${p.slug || p.id}` })),
  ];
  const itemList = items.length ? {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t('title'),
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(it.url), name: it.name })),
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
      <RepositoryProxy nine={nine} seven={seven}><ProxyCurve nine={nine} seven={seven} /></RepositoryProxy>
    </>
  );
}
