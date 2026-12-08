import { countryCodeFromLocation } from './countryFlag';
import { isProxyItem, proxyStorefrontPath } from './proxyLines';
import { dealPriceAfter } from './promo';
import { DISCOUNT_STYLES, catalogDiscount } from './repositoryUpdate';
import { cardRating } from './cardRating';

export const MOBILE_PRESENTATION_DEFAULTS = { mobileDiscountStyle: 'inherit', mobileImageSource: 'product', mobileThumbnailFit: 'contain', mobileThumbnailRatio: 'landscape' };

/** Resolve mobile presentation without changing the desktop configuration or pricing. */
export function mobileCardConfig(config) {
  const source = config.mobileImageSource || MOBILE_PRESENTATION_DEFAULTS.mobileImageSource;
  const style = config.mobileDiscountStyle || 'inherit';
  return { ...config,
    discountStyle: style === 'none' || DISCOUNT_STYLES.includes(style) ? style : config.discountStyle,
    useProductImages: source === 'inherit' ? config.useProductImages : source !== 'category',
    thumbRatio: config.mobileThumbnailRatio === 'square' ? 'square' : config.mobileThumbnailRatio === 'model' ? config.thumbRatio : 'landscape',
  };
}

export const MOBILE_CARD_STYLES = ['two_grid_ryusan', 'two_grid_nobtn', 'two_grid_cyber', 'two_grid_ecom', 'two_grid_slate', 'two_grid_scarcity', 'tap_row', 'bento', 'swipe', 'quick_add'];
// Preserve existing Classic/Studio navigation when older designs omit the choice.
export const showsMobileQuickMenu = config => config.mobileQuickMenu === 'show'
  || (config.mobileQuickMenu !== 'hide' && config.template !== 'studio');
export const hasMobileCards = config => config.template === 'studio' && MOBILE_CARD_STYLES.includes(config.mobileCardStyle);
// Missing preferences retain the header used by the saved card model.
export const usesCompactMobileHeader = config => config.template === 'studio'
  && (config.mobileHeaderStyle === 'compact' || (config.mobileHeaderStyle !== 'classic' && hasMobileCards(config)));
export const hasMobileStorefront = config => hasMobileCards(config) || usesCompactMobileHeader(config);
export const MOBILE_PRODUCT_COUNTS = [4, 6, 8, 10, 12, 16, 20, 24, 32];
export const MOBILE_MORE_STYLES = ['inherit', 'load_more', 'pagination', 'infinite', 'marketplace', 'all'];

/** Bounds for the homepage's existing product selection; never changes prices or destinations. */
export function mobileProductWindow(config, total, position = 0) {
  const count = MOBILE_PRODUCT_COUNTS.includes(config.mobileProductCount) ? config.mobileProductCount : 8;
  const mode = MOBILE_MORE_STYLES.includes(config.mobileMoreStyle) ? config.mobileMoreStyle : 'inherit';
  const pages = Math.max(1, Math.ceil(total / count));
  const step = Number.isSafeInteger(position) && position > 0 ? position : 0;
  const page = Math.min(step, pages - 1);
  const all = mode === 'all' || (mode === 'inherit' && (step > 0 || config.mobileCardStyle === 'swipe'));
  const start = mode === 'pagination' ? page * count : 0;
  const end = all ? total : Math.min(total, mode === 'load_more' || mode === 'infinite' ? count * (step + 1) : start + count);
  return { mode, count, start, end, page, pages, hasMore: end < total };
}
const number = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
const ram = mb => number(mb) ? `${+(number(mb) / 1024).toFixed(2)} GB` : '—';
const storage = gb => number(gb) ? `${gb} GB` : '—';
const amount = value => `Rp ${Math.round(number(value)).toLocaleString('id-ID')}`;

/** Presentation adapter only. Destinations and billing modes mirror existing catalog cards. */
export function mobileProduct(item, config, now = 0) {
  let p = item.data || item.pkg || item.region || item.card || item.plan || {};
  let kind = 'vps', href, price = number(p.priceMonthly), period = '/bln', from = false;
  let name = p.name || '', location = p.location || p.country || 'Global';
  let cpu = p.spec?.cpu || p.cpu || (p.vcpu ? `${p.vcpu} vCPU` : '—');
  let memory = p.spec?.ramGb ? `${p.spec.ramGb} GB` : ram(p.ramMb);
  let disk = p.spec?.disks || p.diskText || storage(p.diskGb);
  let stock = p.orderable === false ? 0 : (typeof p.stock === 'number' ? p.stock : null);
  let disabled = false;
  switch (item.kind) {
    case 'home':
      kind = p.kind || 'vps'; href = item.href; price = number(item.price.value);
      period = item.price.unit === 'perHour' ? '/jam' : item.price.unit === 'oneTime' ? 'sekali' : '/bln';
      from = !!item.price.from;
      break;
    case 'cloud':
      href = `/marketplace/cloud/${p.location}`; price = number(p.fromHourlyIdr); period = '/jam'; from = true;
      name = `Cloud VPS · ${p.city || p.location}`; location = p.country || p.city;
      cpu = p.minCores ? `${p.minCores} vCPU` : '—'; memory = p.minRamGb ? `${p.minRamGb} GB` : '—';
      break;
    case 'cloudeka':
      href = '/marketplace/cloudeka'; name = `Cloud VPS · ${p.city || 'Jakarta'}`; // never the supplier's name (owner 2026-11-21) location = 'Indonesia';
      price = number(p.fromMonthlyIdr); from = true; cpu = `${p.minCores} vCPU`; memory = `${p.minRamGb} GB`;
      break;
    case 'hostkey':
      href = null; disabled = true; price = number(p.priceMonthlyIdr); location = p.country || 'Global';
      break;
    case 'proxy': case 'proxy711':
      kind = 'proxy'; period = 'sekali'; href = `/marketplace/${item.kind === 'proxy711' ? 'proxy711' : 'proxy'}/${p.slug || p.id}`;
      location = p.proxyConfig?.country || 'Global';
      if (item.kind === 'proxy711' && p.inStock === false) stock = 0;
      break;
    case 'dedicated':
      kind = 'bare'; href = `/marketplace/${p.slug || p.packageId}`; stock = p.inStock ? (p.isPool ? number(p.poolFree) : 1) : 0;
      break;
    case 'baremetal': {
      kind = 'bare'; name = p.cpu || p.name; memory = p.ramGb ? `${p.ramGb} GB` : '—';
      const params = new URLSearchParams();
      if (p.cpu) params.set('q', p.cpu);
      if (p.country) params.set('country', p.country);
      if (p.ramGb) { params.set('minRam', p.ramGb); params.set('maxRam', p.ramGb); }
      if (p.diskGb) { params.set('minDisk', p.diskGb); params.set('maxDisk', p.diskGb); }
      href = `/marketplace/bare-metal?${params}`;
      price = number(p.billing === 'hourly' ? p.hourlyIdr : p.monthlyIdr); period = p.billing === 'hourly' ? '/jam' : '/bln';
      break;
    }
    default: {
      const proxy = isProxyItem(p); kind = proxy ? 'proxy' : 'vps';
      href = proxy ? `${proxyStorefrontPath(p.fulfillmentType)}/${p.slug || p.id}` : `/marketplace/${p.slug || p.id}`;
      if (proxy) { period = 'sekali'; location = p.proxyConfig?.country || 'Global'; }
      from = p.productType === 'VARIANT';
    }
  }
  const basePrice = price;
  // Match the existing catalogue: a running seller deal wins over code discounts.
  const after = period === '/jam' ? null : dealPriceAfter(p.deal, now);
  if (after != null && (item.kind !== 'home' || after < price)) price = after;
  else if (p.promo && item.kind !== 'home' && ['pkg', 'package'].includes(item.kind)) {
    price = p.promo.type === 'PERCENT' ? Math.round(price * (1 - number(p.promo.value) / 100)) : Math.max(0, price - number(p.promo.value));
  }
  const cc = countryCodeFromLocation(location);
  const flag = cc ? [...cc.toUpperCase()].map(c => String.fromCodePoint(c.charCodeAt(0) + 127397)).join('') : '🌐';
  if (kind === 'proxy') { cpu = `${p.proxyIps || p.proxyConfig?.numberOfIps || '—'} IP`; memory = p.proxyType || p.proxyConfig?.type || 'Proxy'; }
  const own = config.useProductImages && (p.images?.[0]?.url || p.image);
  const fallbackImage = config.images[kind === 'bare' ? 'bare' : kind === 'proxy' ? 'proxy' : 'vps'];
  const discounted = price < basePrice;
  const availability = disabled ? 'Segera hadir' : stock === 0 ? 'Habis' : stock > 0 || p.inStock === true ? 'Tersedia' : 'Lihat detail';
  const { rating, reviewCount, ratingSource } = cardRating(p);
  const seller = typeof p.seller === 'string' ? p.seller : p.seller?.storeName;
  // Only a real seller record links to a store page; feeds without one (proxy, bare metal) stay NodeKPT.
  const storeKey = seller && typeof p.seller === 'object' ? p.seller.slug || p.sellerId : null;
  const product = {
    id: `${item.kind}-${p.id || p.packageId || p.slug || p.location || 'jakarta'}`, name, href, disabled, category: kind === 'bare' ? 'baremetal' : kind,
    categoryLabel: kind === 'bare' ? 'Bare Metal' : kind === 'proxy' ? 'Proxy' : 'Cloud VPS',
    description: p.description || name, image: own && (/^https?:\/\//i.test(own) || own.startsWith('/')) ? own : fallbackImage, fallbackImage,
    location: { country: location, city: location || 'Global', flag, code: cc?.toUpperCase() || 'GLOBAL', pingMs: p.pingMs ?? '—' },
    specs: { cpu, ram: memory, storage: disk, bandwidth: p.spec?.bandwidth || (p.bandwidthGb ? `${p.bandwidthGb} GB` : '—'), portSpeed: p.networkSpeed || p.portSpeed || '—' },
    pricing: { monthlyIdr: price, yearlyIdr: price * 12, isOneTime: period === 'sekali', strikeMonthlyIdr: discounted ? basePrice : undefined },
    displayPrice: `${from ? 'Mulai ' : ''}${amount(price)}`, periodLabel: period,
    rawPrice: price, stock: stock == null ? '—' : stock > 999 ? '999+' : stock, soldCount: number(p.soldTotal), popular: discounted,
    ratingLabel: rating > 0 ? rating.toFixed(1) : '—',
    rating, reviewCount, ratingSource,
    sellerLabel: seller || 'NodeKPT', verified: !seller && !['AUTO', 'MANUAL', 'BAREMETAL'].includes(p.fulfillmentType),
    sellerHref: storeKey ? `/marketplace/store/${encodeURIComponent(storeKey)}` : null,
    countryLabel: String(location || '').split(',').pop().trim() || 'Global',
    deliveryLabel: p.spec?.mgmtMode === 'FULL_AUTO' || p.fulfillmentType === 'AUTO' ? 'Otomatis' : 'Info layanan',
    protectionLabel: p.spec?.ddosProtection || p.ddosProtection || '—',
    discountLabel: discounted && basePrice > 0 ? `${Math.round(100 * (basePrice - price) / basePrice)}%` : '', statusLabel: availability,
    deal: p.deal,
  };
  // Same rule as the catalogue's promo notice; the "none" discount style hides it.
  product.saving = DISCOUNT_STYLES.includes(config.discountStyle) ? catalogDiscount(product, now) : null;
  return product;
}
/** Mobile overrides never mutate desktop settings; older designs inherit them. */
export function mobileAppearance(config, visitorDark = false) {
  const theme = !config.mobileTheme || config.mobileTheme === 'inherit' ? config.theme : config.mobileTheme;
  return {
    dark: theme === 'dark' || (theme === 'visitor' && visitorDark),
    showOrderButton: config.mobileCardStyle !== 'two_grid_nobtn'
      && (config.mobileOrderButton === 'show' || (config.mobileOrderButton !== 'hide' && config.showOrderButton)),
  };
}

