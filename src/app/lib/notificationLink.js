/**
 * Notification deep links are generated for the recipient's normal portal
 * (/seller/..., /buyer/...). The platform owner receives them as ADMIN, and
 * following a /seller link drops them into the Seller portal. Links whose
 * object the admin console also shows — messages, disputes, orders, including
 * a /:id or ?query suffix — go to their /admin twin instead. Store-only pages
 * (nodes, finance, wallet, …) have no admin twin and pass through unchanged.
 *
 * Keep in sync with backend/src/services/notificationLink.js (web push).
 */
const ADMIN_TWIN = /^\/(?:seller|buyer)\/(messages|disputes|orders)(?=[/?#]|$)/;

export function adminizeLink(link, role) {
  if (role !== 'ADMIN' || !link) return link;
  return link.replace(ADMIN_TWIN, '/admin/$1');
}
