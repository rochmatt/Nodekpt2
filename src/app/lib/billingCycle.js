/**
 * Billing cycle — mirror of backend services/billingCycle.js.
 *
 * Keeps the dropdown order, labels, and price math in lockstep with the
 * server so adding a new cycle requires touching exactly two files (this one
 * + the backend twin).
 */

export const CYCLES = Object.freeze([
  { id: 'MONTHLY',    months: 1,  label: '1 Month',   priceCol: 'priceMonthly' },
  { id: 'QUARTERLY',  months: 3,  label: '3 Months',  priceCol: 'priceQuarterly' },
  { id: 'SEMIANNUAL', months: 6,  label: '6 Months',  priceCol: 'priceSemiannual' },
  { id: 'YEARLY',     months: 12, label: '12 Months', priceCol: 'priceYearly' },
  { id: 'BIENNIAL',   months: 24, label: '24 Months', priceCol: 'priceBiennial' },
]);

export const CYCLE_BY_ID = Object.fromEntries(CYCLES.map((c) => [c.id, c]));

/**
 * Lines that deliver one month whatever the cycle (fulfiller, upstream and renewer are
 * monthly) — checkout refuses longer cycles there (backend MONTHLY_ONLY_FULFILLMENT,
 * KPT-1448), so the product page offers only "1 Month".
 */
const MONTHLY_ONLY_FULFILLMENT = new Set([
  'WEBHORIZON_MONTHLY', 'DATALIX_MONTHLY', 'VULTR_MONTHLY', 'CLOUDEKA',
  'KIMSUFI_OVH', 'QDE_MONTHLY', 'LUXVPS_MONTHLY', 'HETZNER_ROBOT', 'HETZNER_CLOUD',
  'PROXY_9PROXY', 'PROXY_711',
]);

/** The cycles a buyer may pick for a package of this fulfilment type. */
export function cyclesForFulfillment(fulfillmentType) {
  return MONTHLY_ONLY_FULFILLMENT.has(fulfillmentType) ? CYCLES.filter((c) => c.id === 'MONTHLY') : CYCLES;
}

export function labelForCycle(cycle) {
  return CYCLE_BY_ID[cycle]?.label || cycle;
}

/**
 * Resolve the price for a given cycle on a Package or PackageVariant row.
 * Falls back to monthly × months when the dedicated column is null/missing.
 */
export function priceForCycle(row, cycle) {
  if (!row) return 0;
  const meta = CYCLE_BY_ID[cycle] || CYCLE_BY_ID.MONTHLY;
  const raw = row[meta.priceCol];
  if (raw != null && raw !== '') return Number(raw);
  return Number(row.priceMonthly || 0) * meta.months;
}
