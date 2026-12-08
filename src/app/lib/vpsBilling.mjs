// Manage VPS → Billing tab (2026-12-03): auto-renew switch rules + billing history rows.
// Tests: tests/vps-billing.test.mjs.

/** The switch exists only for an ACTIVE recurring subscription (the API refuses other states). */
export function canToggleAutoRenew({ sub, hourly = null, blocked = false }) {
  return !!sub && sub.status === 'ACTIVE' && !hourly && !blocked;
}

/** Turning auto-renew off also sets cancelledAt server-side, so either one means "off". */
export function autoRenewOn(sub) {
  return !!sub && sub.autoRenew !== false && !sub.cancelledAt;
}

/** Newest `limit` orders of the subscription (API sends newest first, ≤30). */
export function historyRows(orders, limit = 10) {
  const list = Array.isArray(orders) ? orders : [];
  return {
    rows: list.slice(0, limit).map((o) => ({ id: o.id, orderNumber: o.orderNumber, at: o.paidAt || o.createdAt, amount: Number(o.amount), status: o.status })),
    more: list.length > limit,
  };
}
