/**
 * ONE place that knows which fulfilment types are "proxy products".
 *
 * Twin of `backend/src/services/proxyLines.js` — keep the two lists in sync.
 *
 * WHY: proxy products are ONE-TIME purchases with no VPS spec (no vCPU/RAM/disk/
 * location), so every VPS-shaped surface has to treat them differently: the
 * marketplace grid, compare, recently-viewed, wishlist, the orders list, the order
 * detail page, the provider badge. Before this module that was a literal
 * `fulfillmentType === 'PROXY_9PROXY'` repeated in 16 places across 10 files.
 * Adding a second proxy line by editing all of them guarantees one gets missed,
 * and the failure is SILENT: the product either disappears from a catalogue or
 * renders as a broken 0-vCPU VPS card with a "/bulan" price and an Add-to-Cart
 * that posts autoRenew.
 *
 * Add a future proxy line HERE and every importer follows.
 */

/** Every fulfilment type that is a one-time proxy product rather than a VPS. */
export const PROXY_FULFILLMENT_TYPES = ['PROXY_9PROXY', 'PROXY_711'];

/** True when this fulfilment type is a one-time proxy product. */
export function isProxyProduct(fulfillmentType) {
  return PROXY_FULFILLMENT_TYPES.includes(fulfillmentType);
}

/** True for a product/order object carrying `fulfillmentType`. */
export function isProxyItem(item) {
  return !!item && isProxyProduct(item.fulfillmentType);
}

/**
 * Which storefront a proxy product belongs to. The two lines have separate
 * catalogues because their units and mechanics differ (9proxy = share code for N
 * IPs; 711Proxy = GB or IP quota assigned to the buyer's own upstream account).
 */
export function proxyStorefrontPath(fulfillmentType) {
  if (fulfillmentType === 'PROXY_711') return '/marketplace/proxy711';
  if (fulfillmentType === 'PROXY_9PROXY') return '/marketplace/proxy';
  return null;
}
