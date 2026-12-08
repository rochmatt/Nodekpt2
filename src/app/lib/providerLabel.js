/**
 * Maps a package's `fulfillmentType` to a human PROVIDER tag (label + colours).
 *
 * Every product is white-labeled "KPT Cloud …", so the name alone never reveals
 * the real source. This tag makes it obvious — for order/complaint triage —
 * whether a package is the seller's own (node/manual/bare-metal) or resold from
 * an upstream provider (Hetzner, Kimsufi, WebHorizon, HostHatch, …).
 *
 * Reusable anywhere a package/order carries a fulfillmentType (chat attach
 * picker today; orders/packages/disputes lists later).
 */
// `short` = 2-3 letter code for the compact badge shown on marketplace cards and
// the product detail page. Only RESOLD products get one: every "KPT Cloud …" is
// white-labeled, so several suppliers can sit side by side in the same location
// (e.g. Singapore has both a HostHatch "NVMe" line and a WebHorizon "EPYC" line)
// and the name alone can't tell them apart. The seller's OWN products (AUTO /
// MANUAL / BAREMETAL) get `short: null` — no supplier to disambiguate, so no badge.
const MAP = {
  AUTO: { label: 'Node VPS', short: null, bg: 'var(--tw-blue-50)', fg: 'var(--tw-blue-700)' },        // seller's own Proxmox/hypervisor
  MANUAL: { label: 'Manual', short: null, bg: 'var(--tw-slate-100)', fg: 'var(--tw-slate-600)' },        // seller delivers by hand
  BAREMETAL: { label: 'Bare Metal', short: null, bg: 'var(--tw-indigo-50)', fg: 'var(--tw-indigo-700)' }, // seller's own hardware
  // `publicLabel`: what buyers / sellers / guests see — every supplier name is admin-only
  // (owner 2026-11-21: buyers never read the supplier). Proxies keep their brand: the buyer
  // redeems the code / links the account at that brand.
  HETZNER_ROBOT: { label: 'Hetzner', publicLabel: 'Dedicated Server', short: 'HZ', bg: 'var(--tw-red-50)', fg: 'var(--tw-red-700)' },
  HETZNER_CLOUD: { label: 'Hetzner Cloud', publicLabel: 'Cloud VPS', short: 'HZC', bg: 'var(--tw-red-50)', fg: 'var(--tw-red-700)' },
  KIMSUFI_OVH: { label: 'Kimsufi', publicLabel: 'Dedicated Server', short: 'KS', bg: 'var(--tw-blue-50)', fg: 'var(--tw-blue-800)' },
  QDE_MONTHLY: { label: 'QDE', publicLabel: 'Cloud VPS', short: 'QDE', bg: 'var(--bg-primary)', fg: '#64748b' },
  WEBHORIZON_MONTHLY: { label: 'WebHorizon', publicLabel: 'Cloud VPS', short: 'WH', bg: 'var(--tw-sky-50)', fg: 'var(--tw-sky-700)' },
  HOSTHATCH_MONTHLY: { label: 'HostHatch', publicLabel: 'Cloud VPS', short: 'HH', bg: 'var(--tw-green-50)', fg: 'var(--tw-green-700)' },
  VULTR_MONTHLY: { label: 'Vultr', publicLabel: 'Cloud Server', short: 'VLT', bg: 'var(--tw-blue-50)', fg: 'var(--tw-blue-700)' },
  VPSTTT_MONTHLY: { label: 'VPSTTT', publicLabel: 'Cloud VPS', short: 'VT', bg: 'var(--tw-orange-50)', fg: 'var(--tw-orange-700)' },
  DATALIX_MONTHLY: { label: 'Datalix', publicLabel: 'Cloud VPS', short: 'DLX', bg: 'var(--tw-amber-50)', fg: 'var(--tw-amber-700)' },
  PROXY_9PROXY: { label: '9Proxy', short: '9P', bg: 'var(--tw-purple-50)', fg: 'var(--tw-purple-700)' },
  PROXY_711: { label: '711Proxy', short: '711', bg: 'var(--tw-violet-50)', fg: 'var(--tw-violet-700)' },
};

export function providerTag(fulfillmentType) {
  return MAP[fulfillmentType] || { label: 'Lainnya', bg: 'var(--tw-slate-100)', fg: '#64748b' };
}

/** providerTag for non-admin surfaces (chat pickers): the label never names a supplier.
 *  Admin pages keep providerTag for triage. */
export function providerTagPublic(fulfillmentType) {
  const t = providerTag(fulfillmentType);
  return t.publicLabel ? { ...t, label: t.publicLabel } : t;
}

/**
 * Compact supplier badge, or null when the product is the seller's own (nothing
 * to disambiguate) or the type is unknown. Callers render nothing on null.
 * Returns { short, label, bg, fg } — `label` is the full name, for the tooltip.
 */
export function providerShort(fulfillmentType) {
  const t = MAP[fulfillmentType];
  return t && t.short ? { short: t.short, label: t.publicLabel || t.label, bg: t.bg, fg: t.fg } : null;
}
