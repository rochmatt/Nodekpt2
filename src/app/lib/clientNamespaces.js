/**
 * i18n namespaces kept OUT of the global client payload that app/layout.js hands every
 * page (each page serializes the messages it is given — view-source):
 *
 * - ADMIN_ONLY: name the upstream supplier, which only admins may see (white-label).
 *   Their admin pages re-provide the full set (admin/sales/layout.js).
 * - ROUTE_ONLY: content used by a single page. Seller pages (the VirtFusion setup guide, the
 *   VirtFusion IPv4 page) re-provide their own namespace in their route layout with
 *   sellerRouteMessages() — never the admin-only ones, since these are seller pages. aboutPage
 *   is read only on the server (/about renders with getTranslations), so no client needs it.
 */
export const ADMIN_ONLY_NAMESPACES = ['sales', 'salesBoard'];
export const ROUTE_ONLY_NAMESPACES = ['vfGuide', 'vfIpv4', 'aboutPage'];

/**
 * Messages for a seller route layout: the global set plus that route's own namespace. A
 * nested NextIntlClientProvider REPLACES its parent's messages, so the layout passes the
 * whole set — minus the admin-only namespaces and the other routes' content.
 */
export function sellerRouteMessages(messages, ownNamespace) {
  return Object.fromEntries(Object.entries(messages).filter(([ns]) =>
    !ADMIN_ONLY_NAMESPACES.includes(ns) && (ns === ownNamespace || !ROUTE_ONLY_NAMESPACES.includes(ns))));
}

/** Public pages share one stable set across client navigation. Portals re-provide their own set. */
export function publicClientMessages(messages) {
  const local = new Set([...ADMIN_ONLY_NAMESPACES, ...ROUTE_ONLY_NAMESPACES,
    'financeCenter', 'hetznerBilling', 'hetznerInvoiceMail', 'invoiceEditor']);
  return Object.fromEntries(Object.entries(messages).filter(([name]) =>
    !local.has(name) && !/^(buyer|seller|admin)/i.test(name)));
}

export function portalClientMessages(messages) {
  const local = new Set([...ADMIN_ONLY_NAMESPACES, ...ROUTE_ONLY_NAMESPACES]);
  return Object.fromEntries(Object.entries(messages).filter(([name]) => !local.has(name)));
}
