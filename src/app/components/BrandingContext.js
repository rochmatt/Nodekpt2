'use client';

import { createContext, useContext } from 'react';

/**
 * BrandingContext — gives every descendant SYNCHRONOUS access to branding
 * settings (logoUrl, faviconUrl, siteName, tagline, supportEmail).
 *
 * The provider is set up in the root layout (server component) with data
 * already fetched server-side, so the FIRST client render already has the
 * correct branding — no useEffect, no fetch, no flicker.
 */
const BrandingContext = createContext({});

export function BrandingProvider({ value, children }) {
  return (
    <BrandingContext.Provider value={value || {}}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
