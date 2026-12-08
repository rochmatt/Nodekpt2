import { previewFetch } from '@/preview/api.mjs';
/**
 * Homepage route — a Server Component so the hero copy, the product grid and its
 * product links are in the initial HTML for SEO (crawlable without JS). It
 * server-fetches the mixed 'all' marketplace preview, the public marketplace stats
 * and the feed facets (cheapest price per line, products per country), renders the
 * client homepage (HomeV2) with them, and emits ItemList + FAQPage JSON-LD (the FAQ
 * schema mirrors the visible FAQ section word for word).
 *
 * Metadata (canonical '/', OpenGraph, robots) + Organization/WebSite JSON-LD
 * already come from the root layout. Uses the previous-model ISR (`export const
 * revalidate`), correct while Cache Components is off in next.config.mjs.
 *
 * The previous homepage (HomeClient's default export) is kept for a quick
 * rollback: render <HomeClient initialProducts initialLocations hideLinks /> here.
 */
import { Plus_Jakarta_Sans } from 'next/font/google';
import { getLocale, getTranslations } from 'next-intl/server';
import HomeV2 from './HomeV2';
import JsonLd from './components/JsonLd';
import { itemListJsonLd } from './lib/seo';
import { countryCodeFromLocation } from './lib/countryFlag';
import { normalizeProxy, normalizeBare, interleaveProducts } from './lib/marketplacePreview';
import { loadMobileProductCatalog, MOBILE_PRODUCT_CATEGORIES } from './lib/mobileCatalogSelection';

// Display face for headings (variable font, one file); self-hosted by next/font.
const display = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-display', display: 'swap' });

// Regenerate at most every 5 minutes — aligns with the backend's
// `Cache-Control: s-maxage=300` on these marketplace endpoints.
export const revalidate = 300;

const API_BASE = '';

async function getJson(path) {
  try {
    const r = await previewFetch(`${API_BASE}${path}`, { next: { revalidate: 300 } });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

async function publishedDesign() {
  try {
    const r = await previewFetch(`${API_BASE}/api/public/site-design`, { cache: 'no-store' });
    const { config } = r.ok ? await r.json() : {};
    return config || null;
  } catch { return null; }
}

const FAQ_COUNT = 6;
// Product cards the grid renders (HomeV2 GRID_CARDS) — also how many come from each line.
const GRID_CARDS = 32;

/** Country label in the visitor's language; the short form only where the long one is a mouthful ("Hong Kong SAR China"). */
function countryLabeler(locale) {
  let long = null;
  let short = null;
  try {
    long = new Intl.DisplayNames([locale], { type: 'region' });
    short = new Intl.DisplayNames([locale], { type: 'region', style: 'short' });
  } catch { /* fall back to the raw facet names */ }
  return (name) => {
    const cc = countryCodeFromLocation(name);
    if (!cc || !long) return name;
    try {
      const code = cc.toUpperCase();
      const s = short.of(code);
      return (s && s.length > 3 && s !== code ? s : long.of(code)) || name;
    } catch {
      return name;
    }
  };
}

export default async function Page({ mobileCatalogPreview = false } = {}) {
  // getJson swallows its own errors (returns null), so Promise.all never rejects
  // and a single down catalog just drops that bucket.
  const [vpsR, proxyR, bareR, locR, blogR, statsR, feedR, locale, config] = await Promise.all([
    getJson(`/api/marketplace/packages?limit=${GRID_CARDS}&sortBy=newest`),
    getJson('/api/marketplace/proxy'),
    getJson(`/api/bare-metal/inventory?pageSize=${GRID_CARDS}`),
    getJson('/api/marketplace/locations'),
    getJson('/api/blog?limit=1'),
    getJson('/api/marketplace/stats'),
    getJson('/api/marketplace/feed?limit=1&facets=kinds'),
    getLocale(),
    publishedDesign(),
  ]);
  const showFaq = config?.template !== 'studio' || config.sections?.includes('faq');
  let mobileCatalog = null;
  if (mobileCatalogPreview || (config?.template === 'studio' && config.mobileProductSource === 'selected')) {
    const kinds = mobileCatalogPreview ? MOBILE_PRODUCT_CATEGORIES : [...new Set(config.mobileProductKeys.map(key => key.split(':')[0]))];
    try { mobileCatalog = await loadMobileProductCatalog(getJson, kinds); }
    catch { /* A missing source must not replace a curated selection with unrelated products. */ }
  }

  const vps = (vpsR?.packages || []).map((p) => ({ ...p, kind: 'vps' }));
  const proxies = (proxyR?.products || []).slice(0, GRID_CARDS).map(normalizeProxy);
  const bares = (bareR?.inventory || []).slice(0, GRID_CARDS).map(normalizeBare);
  const products = interleaveProducts(vps, proxies, bares);
  const locations = (locR?.locations || []).map((l) => l.name);

  // Real numbers only — a missing source shows no number rather than a guess.
  const st = statsR?.stats || {};
  const stats = {
    // "All products" = what the marketplace's mixed feed lists (same as its tab count).
    products: feedR?.pagination?.total ?? st.totalPackages ?? null,
    sellers: st.totalSellers ?? null,
    locations: st.totalLocations ?? (locations.length || null),
  };

  // Products per country for the hero map + location index, labels localized here so the
  // client render can't disagree with SSR.
  const label = countryLabeler(locale);
  const countries = (feedR?.facets?.locations || []).map((l) => ({ name: l.name, count: l.count, label: label(l.name) }));

  // ItemList = exactly the cards the server renders (the grid's "all" tab).
  const previewCount = config?.template === 'studio' && config.heroModel === 'classic_ryusan' ? 8 : GRID_CARDS;
  const itemList = products.length ? itemListJsonLd(products.slice(0, previewCount)) : null;

  const t = await getTranslations('homeV2');
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: Array.from({ length: FAQ_COUNT }, (_, i) => ({
      '@type': 'Question',
      name: t(`faq${i + 1}q`),
      acceptedAnswer: { '@type': 'Answer', text: t(`faq${i + 1}a`) },
    })),
  };

  // No published post yet → leave the Blog links out of the header/footer instead of sending
  // visitors to an empty /blog. Blog API unreachable (null) → keep them.
  const blogEmpty = !!blogR && (blogR.pagination?.total ?? (blogR.posts || []).length) === 0;

  return (
    <>
      {itemList && <JsonLd data={itemList} />}
      {showFaq && <JsonLd data={faq} />}
      <div className={display.variable}>
        <HomeV2
          products={products}
          mobileCatalog={mobileCatalog}
          stats={stats}
          hideLinks={blogEmpty ? ['/blog'] : []}
          kinds={feedR?.facets?.kinds || null}
          locations={countries}
        />
      </div>
    </>
  );
}
