/**
 * Shared, PURE helpers for the marketplace preview grid on the homepage.
 *
 * Used by BOTH the server-rendered homepage (src/app/page.js — SSR seed +
 * ItemList JSON-LD) AND the client MarketplaceSection (src/app/HomeClient.js).
 * Everything here must stay serializable-producing AND deterministic — no
 * Math.random / Date.now — so the server HTML and the client's first render
 * agree (a randomized order would trigger a React hydration mismatch).
 */

// Demo data for the marketplace preview — only used when every catalog is
// empty/unreachable, so the section never renders blank pre-launch.
export const DEMO_PACKAGES = [
  { id: '1', name: 'Starter VPS', vcpu: 1, ramMb: 1024, diskGb: 20, priceMonthly: 35000, location: 'Jakarta, Indonesia', seller: 'CloudNusa Indonesia', isFeatured: false, stock: 50 },
  { id: '2', name: 'Business VPS', vcpu: 2, ramMb: 4096, diskGb: 60, priceMonthly: 95000, location: 'Jakarta, Indonesia', seller: 'CloudNusa Indonesia', isFeatured: false, stock: 30 },
  { id: '3', name: 'Enterprise VPS', vcpu: 4, ramMb: 8192, diskGb: 120, priceMonthly: 195000, location: 'Jakarta, Indonesia', seller: 'CloudNusa Indonesia', isFeatured: true, stock: 20 },
  { id: '4', name: 'VPS Hemat', vcpu: 1, ramMb: 512, diskGb: 10, priceMonthly: 20000, location: 'Surabaya, Indonesia', seller: 'ServerID Hosting', isFeatured: false, stock: 100 },
  { id: '5', name: 'VPS Standard', vcpu: 2, ramMb: 2048, diskGb: 40, priceMonthly: 65000, location: 'Surabaya, Indonesia', seller: 'ServerID Hosting', isFeatured: false, stock: 40 },
  { id: '6', name: 'Cloud VPS SG', vcpu: 2, ramMb: 4096, diskGb: 80, priceMonthly: 120000, location: 'Singapore', seller: 'IndoCloud Solutions', isFeatured: false, stock: 35 },
  { id: '7', name: 'VPS Premium', vcpu: 4, ramMb: 8192, diskGb: 100, priceMonthly: 175000, location: 'Jakarta, Indonesia', seller: 'ServerID Hosting', isFeatured: true, stock: 25 },
  { id: '8', name: 'VPS Bandung', vcpu: 2, ramMb: 2048, diskGb: 40, priceMonthly: 55000, location: 'Bandung, Indonesia', seller: 'IndoCloud Solutions', isFeatured: false, stock: 45 },
];

// Map a proxy product row from /api/marketplace/proxy into the card shape.
// Proxy has no vCPU/RAM/disk — we surface the IP count via the spec line.
export function normalizeProxy(p) {
  const cfg = p.proxyConfig || {};
  const ips = Number(cfg.numberOfIps || cfg.amount) || 0;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    location: cfg.country || cfg.region || 'Global',
    priceMonthly: Number(p.priceMonthly) || 0,
    kind: 'proxy',
    proxyIps: ips,
    proxyType: cfg.type || 'Residential',
    image: p.image || null,
    soldTotal: Number(p.soldTotal) || 0,
  };
}

// Map a bare-metal item from the merged /api/bare-metal/inventory feed
// (Hetzner hourly + Kimsufi monthly) into the card shape.
export function normalizeBare(b) {
  return {
    id: b.id,
    name: b.name || b.cpu || 'Dedicated Server',
    vcpu: b.cpuCores || 0,
    cpuThreads: b.cpuThreads || 0,
    driveType: b.driveType || 'SSD',
    diskText: b.diskText || '',
    ramMb: (b.ramGb || 0) * 1024,
    diskGb: b.diskGb || 0,
    location: b.country || 'Germany',
    priceMonthly: Number(b.monthlyIdrCap) || 0,
    hourlyIdr: Number(b.hourlyIdr) || 0,
    billing: b.billing || 'hourly',
    kind: 'bare',
    // Per CPU model on the auction lane (each box sells once), per plan elsewhere.
    soldTotal: Number(b.soldTotal) || 0,
  };
}

// Deterministic round-robin interleave so VPS / proxy / bare-metal cards read
// as a mixed bag (not three clumped blocks) WITHOUT the non-deterministic
// Math.random shuffle that would break SSR hydration. Same input → same output
// on the server and the client.
export function interleaveProducts(...groups) {
  const lists = groups.filter((g) => Array.isArray(g) && g.length);
  if (!lists.length) return [];
  const max = Math.max(...lists.map((l) => l.length));
  const out = [];
  for (let i = 0; i < max; i++) {
    for (const l of lists) if (i < l.length) out.push(l[i]);
  }
  return out;
}

// Card destination URL. Shared so the server can build ItemList JSON-LD links
// that match the client's card hrefs exactly.
export function productHref(p, isDemo) {
  if (p.kind === 'proxy') return `/marketplace/proxy/${p.slug || p.id}`;
  if (p.kind === 'bare') return '/marketplace/bare-metal';
  return isDemo ? '/marketplace' : `/marketplace/${p.slug || p.id}`;
}
