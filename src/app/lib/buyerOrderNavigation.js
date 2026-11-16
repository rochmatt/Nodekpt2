export const ORDER_STATUS_GROUP = {
  PENDING_PAYMENT: 'pending',
  PAID: 'processing', SELLER_REVIEW: 'processing', PROVISIONING: 'processing',
  ACTIVE: 'active', SUSPENDED: 'active', DISPUTE: 'active',
  COMPLETED: 'completed', CANCELLED: 'cancelled', EXPIRED: 'cancelled',
};

export function readOrderStatusFilter(value) {
  return ['pending', 'processing', 'active', 'delivered', 'completed', 'cancelled'].includes(value) ? value : 'all';
}

export function matchesOrderStatus(order, filter) {
  if (filter === 'all') return true;
  if (filter === 'delivered') {
    if (['ACTIVE', 'SUSPENDED', 'COMPLETED'].includes(order.status)) return true;
    return order.status === 'EXPIRED' && [order.paidAt, order.approvedAt].some(value => typeof value === 'string' && Number.isFinite(Date.parse(value)));
  }
  return ORDER_STATUS_GROUP[order.status] === filter;
}

// Unpaid renewal invoices must remain payable. Other subscription cycles keep
// the existing collapsed list, except when the buyer explicitly filters reviews.
export function isListedOrder(order, status, review) {
  return !order.isRenewal || status === 'pending' || review !== 'all';
}

export function buyerOrderMenuCounts(orders) {
  if (!Array.isArray(orders)) return { unpaid: null, delivered: null, completed: null, ready: null };
  const primary = orders.filter(order => !order.isRenewal);
  const unknownReviews = orders.some(order => typeof order.reviewEligibility?.eligible !== 'boolean' || order.reviewEligibility.reason === 'refresh_required');
  return {
    unpaid: orders.filter(order => matchesOrderStatus(order, 'pending')).length,
    delivered: primary.filter(order => matchesOrderStatus(order, 'delivered')).length,
    completed: primary.filter(order => matchesOrderStatus(order, 'completed')).length,
    ready: unknownReviews ? null : orders.filter(order => order.reviewEligibility.eligible).length,
  };
}
