/**
 * Seller-scoped view of the buyer marketplace catalog.
 *
 * Re-exports the SAME marketplace page so a seller can browse it from Seller
 * Centre WITHOUT leaving Seller mode: this path is /seller/* → seller/layout.js
 * wraps it in DashboardLayout with portal=SELLER (sidebar stays Seller), and the
 * layout never remounts across a /seller→/seller/marketplace nav → smooth, no
 * mode flip. Product / checkout / order links inside still point at /marketplace/*
 * (buyer) — so browsing is Seller, buying is Buyer, exactly as intended.
 * The source module's own relative imports resolve from its original location.
 */
export { default } from '../../marketplace/page';
