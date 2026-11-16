'use client';

/**
 * Third-party analytics injection (GA4, GTM, a generic Plausible/Umami script and the
 * Meta Pixel), driven entirely by the `analytics.*` settings edited at /admin/seo.
 *
 * Reads the settings synchronously from BrandingContext (already fetched
 * server-side, so no flicker / no extra request) and renders via next/script.
 *
 * Loads ONLY on the public pages listed in lib/adEvents.js TRACKED_PREFIXES — never on
 * /admin, /seller, /buyer (dashboards), /auth (reset/verify links carry tokens in the
 * URL), /winstaller (server credentials), /report or /onboarding. Until 2026-10-12 this
 * was a skip-list of the three dashboards only, which would have handed /auth token
 * URLs to any tag configured here. usePathname needs no state, so this is safe under
 * the set-state-in-effect rule.
 */
import { useEffect } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useBranding } from './BrandingContext';
import CookieNotice from './CookieNotice';
import { isTrackedPath, validPixelId, loadMetaPixel, rememberAdClick, trackPageView } from '../lib/adEvents';

/**
 * Meta Pixel: one PageView per tracked route (the pixel's own history listener is
 * off — see loadMetaPixel). Rendered on every route so an ad click id (?fbclid=)
 * is kept even when the visitor lands on an untracked page such as /auth/register.
 */
function MetaPixel({ pixelId, pathname }) {
  useEffect(() => {
    rememberAdClick();
  }, [pathname]);
  useEffect(() => {
    if (!isTrackedPath(pathname)) return;
    if (loadMetaPixel(pixelId)) trackPageView();
  }, [pixelId, pathname]);
  return null;
}

export default function Analytics() {
  const pathname = usePathname() || '/';
  const b = useBranding();
  const tracked = isTrackedPath(pathname);

  const ga4 = String(b['analytics.ga4Id'] || '').trim();
  const gtm = String(b['analytics.gtmId'] || '').trim();
  const scriptUrl = String(b['analytics.scriptUrl'] || '').trim();
  const scriptWebsiteId = String(b['analytics.scriptWebsiteId'] || '').trim();
  const metaPixelId = validPixelId(b['analytics.metaPixelId']);

  if (!ga4 && !gtm && !scriptUrl && !metaPixelId) return null;

  return (
    <>
      {metaPixelId && <MetaPixel pixelId={metaPixelId} pathname={pathname} />}
      {/* Meta's terms: a notice on every page that loads the pixel, linking to how it is used. */}
      {metaPixelId && tracked && <CookieNotice />}

      {tracked && ga4 && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}');`}
          </Script>
        </>
      )}

      {tracked && gtm && (
        <Script id="gtm-init" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}
        </Script>
      )}

      {tracked && scriptUrl && (
        <Script
          src={scriptUrl}
          strategy="afterInteractive"
          defer
          {...(scriptWebsiteId ? { 'data-website-id': scriptWebsiteId, 'data-domain': scriptWebsiteId } : {})}
        />
      )}
    </>
  );
}
