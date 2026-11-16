import { dealPriceAfter } from './promo';

export const BELOW_CONCEPTS = ['all_combined', 'calculator_compare', 'network_benchmark', 'os_control_panel', 'social_proof_wall', 'faq_sla_guarantee', 'promo_affiliate_cta'];
export const WORKLOADS = {
  desktop: { cpu: 2, ramGb: 4 }, trading: { cpu: 2, ramGb: 4 },
  website: { cpu: 2, ramGb: 2 }, game: { cpu: 4, ramGb: 8 }, proxy: { cpu: 0, ramGb: 0 },
};

/** Keep currencies, billing periods, live stock, and variant prices intact. */
export function catalogOffers(products = [], now = 0) {
  return products.flatMap(p => {
    if (!p || p.orderable === false || p.inStock === false || p.isActive === false || !p.name || !(p.slug || p.id)) return [];
    const variants = p.productType === 'VARIANT' || p.variants?.length
      ? (p.variants || []).filter(v => v.isActive !== false && v.priceMonthly != null && v.stock != null).map((v, i) => ({ ...p, ...v, key: `${p.id || p.slug}:${v.id || i}`, slug: p.slug, id: p.id, name: v.name ? `${p.name} · ${v.name}` : p.name }))
      : [{ ...p, key: String(p.id || p.slug) }];
    return variants.filter(v => v.orderable !== false && v.inStock !== false && !(typeof v.stock === 'number' && v.stock <= 0)).flatMap(v => {
      const proxy = /^proxy/.test(v.kind || '') || /^PROXY_/.test(v.fulfillmentType || '');
      const bare = ['bare', 'baremetal', 'dedicated'].includes(v.kind) || ['BAREMETAL', 'HETZNER_ROBOT', 'KIMSUFI_OVH'].includes(v.fulfillmentType);
      const hourly = !proxy && (v.billing === 'hourly' || (v.kind === 'bare' && v.billing !== 'monthly'));
      const base = Number(hourly ? v.hourlyIdr : v.priceMonthly ?? v.priceMonthlyIdr);
      if (!Number.isFinite(base) || base <= 0) return [];
      const deal = hourly ? null : dealPriceAfter(v.deal, now);
      const amount = deal != null && Number(v.deal?.fromPrice) === base && Number(deal) >= 0 && Number(deal) < base ? Number(deal) : base;
      const href = proxy ? `/marketplace/${v.kind === 'proxy711' || v.fulfillmentType === 'PROXY_711' ? 'proxy711' : 'proxy'}/${encodeURIComponent(v.slug || v.id)}`
        : v.kind === 'bare' || v.kind === 'baremetal' ? '/marketplace/bare-metal' : `/marketplace/${encodeURIComponent(v.slug || v.id)}`;
      return [{ key: v.key, name: v.name, category: proxy ? 'proxy' : bare ? 'bare' : 'vps', billing: proxy ? 'once' : hourly ? 'hourly' : 'monthly', amount,
        cpu: Number(v.vcpu ?? v.cpuCores) || null, ramGb: Number(v.ramMb) > 0 ? Number(v.ramMb) / 1024 : Number(v.ramGb) || null,
        diskGb: Number(v.diskGb) || null, location: v.location || v.country || null,
        seller: typeof p.seller === 'string' ? p.seller : p.seller?.storeName || 'NodeKPT', href }];
    });
  });
}

export function recommendOffer(offers, { workload = 'website', scale = 1, billing = 'monthly', budget = Infinity } = {}) {
  const spec = WORKLOADS[workload];
  if (!spec || ![1, 2, 4].includes(Number(scale))) return null;
  return offers.filter(o => workload === 'proxy' ? o.category === 'proxy' : o.category !== 'proxy' && o.billing === billing && o.cpu >= spec.cpu * scale && o.ramGb >= spec.ramGb * scale)
    .filter(o => o.amount <= budget).sort((a, b) => a.amount - b.amount || a.key.localeCompare(b.key))[0] || null;
}

export function estimateCommission(value, percent, count) {
  const numbers = [value, percent, count].map(Number);
  if (numbers.some(n => !Number.isFinite(n) || n < 0) || numbers[0] > 1e9 || numbers[1] > 100 || numbers[2] > 10000) return null;
  return Math.round(numbers[0] * numbers[1] * Math.floor(numbers[2])) / 100;
}
