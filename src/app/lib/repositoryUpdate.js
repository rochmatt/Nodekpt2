import { dealPriceAfter } from './promo';

export const REPOSITORY_DIVIDERS = ['clouds_and_rain', 'colorful_waves', 'sunny_clouds_aurora', 'smooth_arch_ribbon', 'multi_wave_flow', 'storm_lightning_clouds', 'layered_valley_curves'];
export const DISCOUNT_STYLES = ['dual_pill_expiry', 'coupon_box_inline', 'neon_purple_glow', 'ribbon_corner', 'flash_countdown', 'floating_toast', 'voucher_claim', 'marquee_ticker', 'savings_badge'];
export const PROXY_CARD_STYLES = ['voucher_ticket', 'cyber_hud', 'glass_3d', 'anime_agent', 'compact_ecom', 'enterprise_ledger', 'split_dualtone', 'curve_polished'];
export const EXTENDED_STYLES = ['anime_webtoon', 'glass_3d', 'isometric_25d', 'minimal_saas'];
export const BELOW_CATALOG_STYLES = ['all_combined', 'calculator_compare', 'network_benchmark', 'os_control_panel', 'social_proof_wall', 'faq_sla_guarantee', 'promo_affiliate_cta'];
export const FOOTER_STYLES = ['enterprise_mega', 'cyber_bento_footer', 'floating_island_footer', 'anime_mascot_footer', 'minimal_trust_footer', 'classic_original'];

/** Only a current, catalog-backed price reduction may produce a discount notice. */
export function catalogDiscount(product, now = 0) {
  if (!product || product.periodLabel === '/jam') return null;
  const current = Number(product.pricing?.monthlyIdr);
  const strike = Number(product.pricing?.strikeMonthlyIdr ?? (product.deal && Number(product.deal.fromPriceAfter) === current ? product.deal.fromPrice : undefined));
  if (!Number.isFinite(current) || current < 0 || !Number.isFinite(strike) || strike <= current) return null;
  if (product.deal && dealPriceAfter(product.deal, now) == null) return null;
  const endsAt = product.deal?.endsAt;
  return { current, strike, saving: strike - current, percent: Math.round(100 * (strike - current) / strike),
    endsAt: endsAt && Number.isFinite(Date.parse(endsAt)) ? endsAt : null };
}

/** Both proxy feeds keep their original detail/checkout destinations and real stock. */
export function repositoryProxyPackages(nine, seven, now = 0) {
  return [[nine, '9proxy'], [seven, '711proxy']].flatMap(([rows, provider]) => (rows || []).map(p => {
    const cdkey = provider === '711proxy';
    const base = Number(p.priceMonthly);
    const discounted = dealPriceAfter(p.deal, now);
    const price = discounted != null ? discounted : base;
    const qty = cdkey ? Number(p.qty) : Number(p.proxyConfig?.numberOfIps);
    const unit = cdkey ? p.unit || 'IP' : 'IP';
    return {
      id: `${provider}:${p.id}`, name: p.name, provider, providerName: cdkey ? '711Proxy' : '9proxy',
      providerLogoText: cdkey ? '711Proxy' : '9proxy', providerBadgeColor: cdkey ? 'from-violet-600 to-blue-600' : 'from-orange-500 to-amber-500',
      priceIdr: price, priceUsd: 0, strikePriceIdr: price < base ? base : 0,
      pricing: { monthlyIdr: price, strikeMonthlyIdr: price < base ? base : undefined }, periodLabel: 'sekali', deal: p.deal,
      type: cdkey ? 'Residential · CDKey' : 'Residential · Share code', ipPoolSize: `${Number.isFinite(qty) ? qty.toLocaleString('id-ID') : '—'} ${unit}`,
      deliveryMethod: cdkey ? 'CDKey' : 'Share code', protocol: 'HTTP / SOCKS5',
      validity: cdkey && unit === 'IP' ? '6 jam per IP aktif' : 'Lihat ketentuan produk', locations: 'Lihat detail produk',
      stock: cdkey && Number.isFinite(p.maxOrderable) ? p.maxOrderable : null,
      inStock: !cdkey || p.inStock === true, soldCount: Number(p.soldTotal) || 0, rating: p.averageRating || '—',
      features: [cdkey ? 'Tukarkan CDKey di akun 711Proxy' : 'Tukarkan share code di aplikasi 9proxy', cdkey && unit === 'IP' ? 'Pemakaian mengikuti aturan 6 jam per IP' : 'Ketentuan mengikuti paket yang dipilih', p.description || 'Lihat detail dan harga sebelum memesan'],
      sampleCodeFormat: cdkey ? 'CDKey' : 'Share code',
      href: `/marketplace/${cdkey ? 'proxy711' : 'proxy'}/${p.slug || p.id}`,
    };
  })).filter(p => Number.isFinite(p.priceIdr) && p.priceIdr > 0);
}
