/**
 * Frontend fallback defaults for the editable header/footer (site.* settings).
 * These mirror the backend schema defaults so the landing renders correctly
 * even before /api/public/branding resolves (or if a key is unset).
 * Explicitly cleared contact fields stay empty instead of using defaults.
 *
 * Helpers read from the branding map (all public settings) and coerce to a
 * usable shape, falling back to these defaults.
 */

export const DEFAULT_NAV = [
  { label: 'Marketplace', href: '#marketplace' },
  { label: 'Fitur', href: '#features' },
  { label: 'Harga', href: '#pricing' },
  { label: 'Jadi Seller', href: '#sellers' },
  { label: 'Winstaller', href: '/winstaller' },
  { label: 'Install Hypervisor', href: '/install-hypervisor' },
  { label: 'Contact', href: '/contact' },
];

// English default nav — mirrors DEFAULT_NAV labels. Used when locale==='en' and
// the admin hasn't set the site.nav.en variant.
export const DEFAULT_NAV_EN = [
  { label: 'Marketplace', href: '#marketplace' },
  { label: 'Features', href: '#features' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Become a Seller', href: '#sellers' },
  { label: 'Winstaller', href: '/winstaller' },
  { label: 'Install Hypervisor', href: '/install-hypervisor' },
  { label: 'Contact', href: '/contact' },
];

export const DEFAULT_FOOTER_DESC = 'Marketplace VPS, bare metal, dedicated server, dan proxy di Indonesia. Jual beli server dengan aman dan kontrol penuh.';
export const DEFAULT_FOOTER_DESC_EN = 'A marketplace for VPS, bare metal, dedicated servers and proxies in Indonesia. Buy and sell servers securely with full control.';

export const DEFAULT_FOOTER_COLUMNS = [
  { title: 'Platform', links: [
    { label: 'Marketplace', href: '/marketplace' },
    { label: 'Panduan Buyer', href: '/docs/buyer' },
    { label: 'Blog', href: '/blog' },
    { label: 'Contact', href: '/contact' },
    { label: 'Tentang Kami', href: '/about' },
  ] },
  { title: 'Seller', links: [
    { label: 'Jadi Seller', href: '/auth/register?role=seller' },
    { label: 'Install Hypervisor', href: '/install-hypervisor' },
    { label: 'Panduan Seller', href: '/docs/seller' },
    { label: 'Status Sistem', href: '/status' },
  ] },
  { title: 'Legal', links: [
    { label: 'FAQ', href: '/legal/faq' },
    { label: 'Syarat & Ketentuan', href: '/legal/tos' },
    { label: 'Kebijakan Privasi', href: '/legal/privacy' },
    { label: 'Kebijakan Refund', href: '/legal/refund-policy' },
    { label: 'Laporkan Penyalahgunaan', href: '/report' },
  ] },
];

// English default footer columns — same hrefs, translated labels. Used when the
// locale is 'en' AND the admin hasn't overridden site.footerColumns.
export const DEFAULT_FOOTER_COLUMNS_EN = [
  { title: 'Platform', links: [
    { label: 'Marketplace', href: '/marketplace' },
    { label: 'Buyer Guide', href: '/docs/buyer' },
    { label: 'Blog', href: '/blog' },
    { label: 'Contact', href: '/contact' },
    { label: 'About Us', href: '/about' },
  ] },
  { title: 'Seller', links: [
    { label: 'Become a Seller', href: '/auth/register?role=seller' },
    { label: 'Install Hypervisor', href: '/install-hypervisor' },
    { label: 'Seller Guide', href: '/docs/seller' },
    { label: 'System Status', href: '/status' },
  ] },
  { title: 'Legal', links: [
    { label: 'FAQ', href: '/legal/faq' },
    { label: 'Terms & Conditions', href: '/legal/tos' },
    { label: 'Privacy Policy', href: '/legal/privacy' },
    { label: 'Refund Policy', href: '/legal/refund-policy' },
    { label: 'Report Abuse', href: '/report' },
  ] },
];

export const DEFAULT_CONTACT = {
  email: 'support@nodekpt.com',
  phone: '+62 877-7867-8031',
  address: 'Desa Lahar RT 03 / RW 01, Kec. Tlogowungu, Kab. Pati, Jawa Tengah 59161',
};

// Company identity shown on /about — mirrors the backend defaults of site.companyName /
// site.companyNib / site.founderName (keep identical to the NIB).
export const DEFAULT_COMPANY = {
  name: 'PT. RAFAZA FOODIE JAYA',
  nib: '1507240055039',
  founder: 'Noor Rohmat',
};

export const DEFAULT_COPYRIGHT = '© 2026 NodeKPT. All rights reserved.';

// A list/value is "usable" only when it's a non-empty array / non-blank string.
const arr = (v, fallback) => (Array.isArray(v) && v.length ? v : fallback);
const str = (v, fallback) => (typeof v === 'string' && v.trim() ? v : fallback);
// The settings API returns null when an admin clears a field. Only a missing
// contact setting uses its default; null, empty and whitespace hide the row.
const contactStr = (v, fallback) => (v === undefined ? fallback : typeof v === 'string' ? v.trim() : '');
// `hide`: sections that currently have nothing to show (e.g. ['/blog'] while no post is published) —
// their links are left out instead of leading visitors to an empty page.
const hidden = (href, hide) => hide.some((h) => href === h || href.startsWith(`${h}/`) || href.startsWith(`${h}?`));

export function getNav(branding, locale = 'id', { hide = [] } = {}) {
  // Locale-aware: for 'en' prefer the admin's English nav override
  // (site.nav.en) and fall back to the built-in English default — NEVER to the
  // Indonesian base, so EN mode never leaks Indonesian labels. For 'id' use the
  // admin's base override or the Indonesian default.
  const source = locale === 'en'
    ? arr(branding?.['site.nav.en'], DEFAULT_NAV_EN)
    : arr(branding?.['site.nav'], DEFAULT_NAV);
  return source.filter((i) => i && i.label && i.href && !hidden(i.href, hide));
}

/**
 * Group a flat nav (items optionally carrying depth 0|1) into a 1-level tree:
 *   [{ label, href, children: [{label, href}] }]
 * Depth-1 items attach to the most recent depth-0 item. Orphan depth-1 items
 * (no preceding parent) are promoted to top level so nothing disappears.
 */
export function toNavTree(flat) {
  const items = Array.isArray(flat) ? flat : [];
  const tree = [];
  for (const it of items) {
    if (!it || !it.label || !it.href) continue;
    const depth = Number(it.depth) === 1 ? 1 : 0;
    if (depth === 1 && tree.length) {
      tree[tree.length - 1].children.push({ label: it.label, href: it.href });
    } else {
      tree.push({ label: it.label, href: it.href, children: [] });
    }
  }
  return tree;
}

export function getFooterColumns(branding, locale = 'id', { hide = [] } = {}) {
  // Bilingual: for 'en' prefer the admin's English override (site.footerColumns.en),
  // fall back to the built-in English default — never the Indonesian base.
  const source = locale === 'en'
    ? arr(branding?.['site.footerColumns.en'], DEFAULT_FOOTER_COLUMNS_EN)
    : arr(branding?.['site.footerColumns'], DEFAULT_FOOTER_COLUMNS);
  return source
    .map((c) => ({ title: c.title || '', links: (Array.isArray(c.links) ? c.links : []).filter((l) => l && l.label && l.href && !hidden(l.href, hide)) }))
    .filter((c) => c.title || c.links.length);
}

export function getFooterDesc(branding, locale = 'id') {
  return locale === 'en'
    ? str(branding?.['site.footerDesc.en'], DEFAULT_FOOTER_DESC_EN)
    : str(branding?.['site.footerDesc'], DEFAULT_FOOTER_DESC);
}

export function getContact(branding) {
  return {
    email: contactStr(branding?.['site.contactEmail'], DEFAULT_CONTACT.email),
    phone: contactStr(branding?.['site.contactPhone'], DEFAULT_CONTACT.phone),
    address: contactStr(branding?.['site.contactAddress'], DEFAULT_CONTACT.address),
  };
}

// Only a linkedin.com profile URL is ever rendered (the setting is free text).
const LINKEDIN_RE = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/[^\s"'<>]+$/i;

export function getCompany(branding) {
  const linkedin = str(branding?.['site.founderLinkedin'], '').trim();
  return {
    name: str(branding?.['site.companyName'], DEFAULT_COMPANY.name),
    nib: str(branding?.['site.companyNib'], DEFAULT_COMPANY.nib),
    founder: str(branding?.['site.founderName'], DEFAULT_COMPANY.founder),
    founderLinkedin: LINKEDIN_RE.test(linkedin) ? linkedin : null,
  };
}

export function getSocial(branding) {
  return arr(branding?.['site.social'], []).filter((s) => s && s.label && s.url);
}

export function getCopyright(branding) {
  return str(branding?.['site.copyright'], DEFAULT_COPYRIGHT);
}

/** tel: href — strip spaces/dashes/parens. */
export function telHref(phone) {
  return 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
}
