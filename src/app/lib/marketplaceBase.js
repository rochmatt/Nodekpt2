'use client';

import { usePathname } from 'next/navigation';

/**
 * Returns the marketplace URL prefix for the surface the user is CURRENTLY on:
 *   - '/seller/marketplace'  when browsing the seller-scoped mirror (path under /seller/marketplace)
 *   - '/marketplace'         everywhere else — the buyer marketplace, unchanged
 *
 * Shared catalog navigation (the filter/search URL-sync and the CategoryTabs)
 * builds its hrefs from this base, so a seller browsing the mirror stays in
 * Seller Centre when filtering, searching, paging, or switching category tabs —
 * no auto-flip to Buyer mode. Product-detail, checkout, and post-purchase links
 * keep their explicit '/marketplace/*' and '/buyer/*' paths on purpose: opening
 * or buying a specific product is always a Buyer action. See
 * frontend/src/app/seller/marketplace/* and feature_buyer_seller_context_split.
 *
 * Buyer behaviour is byte-identical: for any non-/seller/marketplace path this
 * returns '/marketplace', exactly the literal these call sites used before.
 */
export function useMarketplaceBase() {
  const pathname = usePathname();
  return pathname && pathname.startsWith('/seller/marketplace')
    ? '/seller/marketplace'
    : '/marketplace';
}
