'use client';

/**
 * Admin messages — the platform owner signs in as ADMIN but holds the
 * SellerProfile, so their customer chat IS the seller inbox. Rendering the
 * shared SellerInbox here (inside the admin shell) lets the owner read + reply
 * WITHOUT being bounced into the /seller portal. Backed by /api/seller/*, which
 * already admits ADMIN and resolves their SellerProfile; an admin without a
 * seller profile just sees an empty inbox.
 */

import SellerInbox from '../../components/SellerInbox';

export default function AdminMessagesPage() {
  // admin: order cards deep-link to /admin/orders/<id> (admin shell), not /seller/orders.
  return <SellerInbox admin />;
}
