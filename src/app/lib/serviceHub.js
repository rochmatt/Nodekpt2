import { countryCodeFromLocation } from './countryFlag';
import { productHref } from './marketplacePreview';
import { isProxyItem, proxyStorefrontPath } from './proxyLines';
import { dealPriceAfter } from './promo';

export const SERVICE_HUB_MODELS = ['cyber_tiger_speed_25d', 'cyber_cheetah_speed_25d', 'classic_nodekpt_upgraded', 'interactive_simulator', 'live_notification_feed', 'spec_list_ledger', 'visual_image_cards', 'bento_marketplace', 'hourly_cloud_console'];

const CATEGORIES = ['vps', 'baremetal', 'dedicated', 'proxy'];
const DESTINATIONS = { vps: '/marketplace?cat=vps', baremetal: '/marketplace/bare-metal', dedicated: '/marketplace/dedicated', proxy: '/marketplace/proxy' };
const FALLBACK_IMAGES = { vps: '/design/datacenter.webp', baremetal: '/design/baremetal.webp', dedicated: '/design/baremetal.webp', proxy: '/design/proxy.webp' };
const DESCRIPTIONS = { vps: 'Pilih paket server virtual yang tersedia di katalog.', baremetal: 'Bandingkan konfigurasi server fisik di katalog Bare Metal.', dedicated: 'Lihat penawaran dedicated server dari toko di marketplace.', proxy: 'Lihat pilihan paket proxy dan ketentuan setiap produk.' };
const positive = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null;
const amount = value => `Rp ${Math.round(value).toLocaleString('id-ID')}`;
const categoryOf = p => p.kind === 'bare' || p.kind === 'baremetal' ? 'baremetal'
  : p.kind === 'dedicated' || p.fulfillmentType === 'BAREMETAL' || p.bareMetalServerId ? 'dedicated'
    : p.kind === 'proxy' || p.kind === 'proxy711' || isProxyItem(p) ? 'proxy' : 'vps';
const available = p => p.orderable !== false && p.inStock !== false && !(typeof p.stock === 'number' && p.stock <= 0);
const monthlyPrice = p => positive(p.priceMonthly ?? p.priceMonthlyIdr ?? p.monthlyIdr);
const hourlyPrice = p => positive(p.hourlyIdr);
const usesHourly = (p, category) => category !== 'proxy' && (category === 'baremetal' && p.billing !== 'monthly'
  || p.billing === 'hourly');
const priceAfterDeal = (p, base, now) => {
  if (base == null) return null;
  const after = dealPriceAfter(p.deal, now);
  return after != null && Number.isFinite(Number(after)) && Number(after) >= 0 && Number(after) < base ? Number(after) : base;
};

function catalogRows(products, config, now) {
  return products.filter(p => p && typeof p.name === 'string' && p.name.trim() && (p.id || p.slug)).map(p => {
    const category = categoryOf(p), hourly = usesHourly(p, category);
    const base = hourly ? hourlyPrice(p) : monthlyPrice(p);
    const price = hourly ? base : priceAfterDeal(p, base, now);
    const unit = category === 'proxy' ? 'sekali bayar' : hourly ? '/jam' : '/bln';
    const href = category === 'baremetal' ? DESTINATIONS.baremetal : category === 'proxy'
      ? `${p.kind === 'proxy711' ? '/marketplace/proxy711' : proxyStorefrontPath(p.fulfillmentType)}/${p.slug || p.id}`
      : productHref(p);
    const location = p.location || p.country || p.proxyConfig?.country || 'Global';
    const code = countryCodeFromLocation(location);
    const flag = code ? [...code.toUpperCase()].map(c => String.fromCodePoint(c.charCodeAt(0) + 127397)).join('') : '🌐';
    const seller = typeof p.seller === 'string' ? p.seller : p.seller?.storeName;
    const own = config?.useProductImages && (p.images?.[0]?.url || p.image);
    const fallback = config?.images?.[category === 'baremetal' || category === 'dedicated' ? 'bare' : category] || FALLBACK_IMAGES[category];
    return {
      id: `${category}-${p.id || p.slug}`, category, typeIcon: category, title: p.name.trim(), location, flag,
      prefix: Array.isArray(p.variants) && p.variants.length > 1 ? 'Mulai' : '',
      price: price == null ? 'Lihat katalog' : amount(price), unit: price == null ? '' : unit,
      seller: seller || 'NodeKPT', status: available(p) ? (typeof p.stock === 'number' || p.inStock === true ? 'Tersedia' : 'Lihat detail') : 'Habis', href,
      image: typeof own === 'string' && (own.startsWith('/') || /^https?:\/\//i.test(own)) ? own : fallback,
      rawPrice: price, source: p,
    };
  });
}

/** Read-only presentation data. Counts and prices never stand in for stock units. */
export function buildServiceHubData({ products = [], kinds, config, now = 0 } = {}) {
  const rows = catalogRows(products, config, now);
  const pillars = Object.fromEntries(CATEGORIES.map(category => {
    const matching = rows.filter(row => row.category === category);
    const eligible = matching.filter(row => available(row.source));
    const facet = kinds?.[category];
    const count = facet && Number.isFinite(Number(facet.count)) ? Math.max(0, Number(facet.count)) : null;
    const catalogPrices = eligible.map(row => priceAfterDeal(row.source, monthlyPrice(row.source), now)).filter(value => value != null);
    const floor = facet ? positive(facet.minPrice) : catalogPrices.length ? Math.min(...catalogPrices) : null;
    const hourly = eligible.filter(row => usesHourly(row.source, category)).map(row => hourlyPrice(row.source)).filter(value => value != null);
    return [category, {
      filterKey: category, href: DESTINATIONS[category], count, desc: DESCRIPTIONS[category],
      pricePrefix: floor == null ? '' : 'Mulai', priceMain: floor == null ? 'Lihat katalog' : amount(floor),
      priceUnit: floor == null ? '' : category === 'proxy' ? ' · sekali bayar' : '/bln',
      hourlyPrice: category === 'proxy' ? 'Sekali bayar' : hourly.length ? `${amount(Math.min(...hourly))}/jam` : 'Lihat pilihan paket',
      stocks: count == null ? matching.length ? `${matching.length} produk ditampilkan` : 'Lihat katalog' : `${count.toLocaleString('id-ID')} penawaran`,
      badge: count === 0 ? 'Belum tersedia' : 'Lihat katalog',
      image: matching[0]?.image || config?.images?.[category === 'baremetal' || category === 'dedicated' ? 'bare' : category] || FALLBACK_IMAGES[category],
    }];
  }));
  const deals = rows.filter(row => row.rawPrice != null).slice(0, 12).map(({ source: _source, rawPrice: _rawPrice, ...row }) => row);
  const feed = deals.slice(0, 6).map(row => ({
    id: row.id, user: row.seller, city: row.location, action: `menawarkan ${row.title}`,
    price: `${row.price}${row.unit.startsWith('/') ? '' : ' '}${row.unit}`.trim(),
    time: 'Katalog publik', badge: row.status, cat: row.category,
  }));
  return { pillars, deals, feed };
}

/** Quote only a published catalog option satisfying the requested minimums. */
export function estimateServiceHubPrice(products = [], category, cpu, ram, billing, config, now = 0) {
  if (!CATEGORIES.includes(category) || !['hourly', 'monthly'].includes(billing)) return 'Lihat katalog';
  const requestedCpu = positive(cpu), requestedRam = positive(ram);
  if (category !== 'proxy' && (requestedCpu == null || requestedRam == null)) return 'Lihat katalog';
  const options = products.filter(p => p && typeof p === 'object').flatMap(p => Array.isArray(p.variants) && p.variants.length
    ? p.variants.filter(v => v.isActive !== false).map(v => ({ ...p, ...v, id: p.id, slug: p.slug, variants: undefined })) : [p]);
  const prices = options.filter(p => p && categoryOf(p) === category && available(p)).filter(p => {
    if (category === 'proxy') return true;
    const cores = positive(p.vcpu ?? p.cpuCores ?? p.spec?.cpuCores);
    const memory = positive(p.ramMb) != null ? Number(p.ramMb) / 1024 : positive(p.ramGb ?? p.spec?.ramGb);
    return cores != null && memory != null && cores >= requestedCpu && memory >= requestedRam;
  }).map(p => {
    if (category === 'proxy') return priceAfterDeal(p, monthlyPrice(p), now);
    if (billing === 'hourly') return usesHourly(p, category) ? hourlyPrice(p) : null;
    // normalizeBare.priceMonthly is a billing cap for hourly inventory, not
    // a separate monthly offer. Only quote the item's published billing mode.
    if (usesHourly(p, category)) return null;
    return priceAfterDeal(p, monthlyPrice(p), now);
  }).filter(price => price != null);
  if (!prices.length) return 'Lihat katalog';
  return `Mulai ${amount(Math.min(...prices))} ${category === 'proxy' ? 'sekali bayar' : billing === 'hourly' ? '/ jam' : '/ bln'}`;
}
