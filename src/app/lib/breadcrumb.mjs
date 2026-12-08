// Client-area breadcrumb (2026-12-04, spec docs/superpowers/specs/2026-12-04-breadcrumb-design.md).
// Pure: pathname + sidebar items + names supplied by pages -> crumbs. Unit-tested in tests/breadcrumb.test.mjs.
const ROOTS = new Set(['/buyer', '/seller']);

/** URL words with a translated label (messages: breadcrumb.segments.<key>). */
export const SEGMENT_KEYS = {
  console: 'console', upgrade: 'upgrade', vms: 'vms', ipam: 'ipam', ipv4: 'ipv4', 'os-images': 'osImages', create: 'create',
  'virtfusion-guide': 'virtfusionGuide', affiliate: 'affiliate', bonus: 'bonus', discount: 'discount', 'flash-sale': 'flashSale', vouchers: 'vouchers',
};
// Cumulative paths that are not pages (':x' = any one segment): they get no crumb.
const SKIP = ['/buyer/invoices/order', '/buyer/vps/provider', '/buyer/vps/provider/:x', '/seller/packages/editor'];
// Paths without a page of their own that still mean something: a node is managed in the /seller/nodes workspace.
const ALIAS = [['/seller/nodes/:x', (x) => `/seller/nodes?node=${encodeURIComponent(x)}`]];

const matches = (pattern, path) => {
  const a = pattern.split('/'), b = path.split('/');
  return a.length === b.length && a.every((s, i) => s === ':x' || s === b[i]);
};
// cuid, uuid or long hex: an id nobody can read, shown as the generic "Detail" until the page names it.
const ID_LIKE = /^(c[a-z0-9]{20,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24,})$/i;
const humanize = (s) => { const t = s.replace(/[-_]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

/**
 * @param {{ pathname: string, nav: {href: string, label: string}[], names?: Record<string, string | {label?: string, href?: string}>,
 *   segmentLabel?: (segment: string) => string | null, detailLabel?: string }} input
 * @returns {{ href: string, label: string, current: boolean }[]} [] when no breadcrumb should show
 */
export function buildTrail({ pathname, nav, names = {}, segmentLabel = () => null, detailLabel = 'Detail' }) {
  const path = String(pathname || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  // Public marketplace pages own their breadcrumb, including inside the signed-in shell.
  if (path === '/marketplace' || path.startsWith('/marketplace/')) return [];
  if (nav.some((n) => n.href === path)) return [];
  const parent = nav
    .filter((n) => !ROOTS.has(n.href) && path.startsWith(`${n.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (!parent) return [];
  const crumbs = [{ href: parent.href, label: parent.label }];
  let at = parent.href;
  for (const raw of path.slice(parent.href.length + 1).split('/')) {
    at += `/${raw}`;
    if (SKIP.some((p) => matches(p, at))) continue;
    const seg = decode(raw), given = names[at];
    const alias = ALIAS.find(([p]) => matches(p, at));
    const href = (typeof given === 'object' && given?.href) || (alias ? alias[1](seg) : at);
    const named = typeof given === 'string' ? given : given?.label;
    const label = named || segmentLabel(seg) || (ID_LIKE.test(seg) ? detailLabel : /\d/.test(seg) ? seg : humanize(seg));
    crumbs.push({ href, label });
  }
  if (crumbs.length < 2) return [];
  return crumbs.map((c, i) => ({ ...c, current: i === crumbs.length - 1 }));
}
