
import { previewFetch } from '@/preview/api.mjs';
import './globals.css';
import './ui-system.css';
import PreviewToolbar from '@/preview/PreviewToolbar';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { BrandingProvider } from './components/BrandingContext';
import { SiteDesignProvider } from './components/design/SiteDesignContext';
import { CartProvider } from './lib/cart';
import { CompareProvider } from './lib/compare';
import { WishlistProvider } from './lib/wishlist';
import { ToastProvider } from './components/Toast';
import CompareBar from './components/CompareBar';
import MobileBottomBar from './components/MobileBottomBar';
import JsonLd from './components/JsonLd';
import Analytics from './components/Analytics';
import AffiliateTracker from './components/AffiliateTracker';
import ThemeManager from './components/ThemeManager';
import ClientErrorReporter from './components/ClientErrorReporter';
import { SITE_URL, SITE_NAME, SITE_DEFAULT_DESCRIPTION, organizationJsonLd, websiteJsonLd, absoluteUrl } from './lib/seo';
import { ADMIN_ONLY_NAMESPACES, ROUTE_ONLY_NAMESPACES } from './lib/clientNamespaces';

const API_BASE = '';

async function fetchBranding() {
  try {
    const res = await previewFetch(`${API_BASE}/api/public/branding`, {
      next: { revalidate: 30 }, // cache 30s — admin changes propagate quickly
    });
    if (!res.ok) return {};
    const data = await res.json();
    return data.branding || {};
  } catch {
    return {};
  }
}

async function fetchSiteDesign() {
  try {
    const res = await previewFetch(`${API_BASE}/api/public/site-design`, { cache: 'no-store' });
    return res.ok ? (await res.json()).config : null;
  } catch { return null; }
}

// Map a next-intl locale code to the underscore form Open Graph expects.
const OG_LOCALE = { en: 'en_US', id: 'id_ID' };

// Next 16 reads theme-color from the viewport export (not metadata). Teal to
// match the brand — colours the mobile browser chrome on the PWA/landing.
export const viewport = {
  themeColor: '#0d9488',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata() {
  const b = await fetchBranding();
  const siteName = b?.['branding.siteName'] || SITE_NAME;
  const tagline  = b?.['branding.tagline']  || 'Cloud, Bare Metal & Proxy Marketplace';
  const titleBase = `${siteName} — ${tagline}`;

  // og:locale follows the active locale (resolved from the NEXT_LOCALE cookie)
  // so it stays consistent with <html lang>. The other supported locale is
  // declared as an alternate.
  const locale = await getLocale();
  const ogLocale = OG_LOCALE[locale] || OG_LOCALE.en;

  // Admin-editable meta description (/admin/seo). Falls back to the built-in
  // copy so an empty setting can never blank out the site's description.
  const description = (locale === 'en'
    ? (b?.['seo.defaultDescription.en'] || b?.['seo.defaultDescription'])
    : b?.['seo.defaultDescription']) || SITE_DEFAULT_DESCRIPTION;
  // Normalise to a single leading @ — admins paste it both ways.
  const twRaw = String(b?.['seo.twitterHandle'] || '').trim().replace(/^@+/, '');
  const twitterHandle = twRaw ? `@${twRaw}` : null;
  const googleVerification = String(b?.['seo.verification.google'] || '').trim() || null;
  const bingVerification = String(b?.['seo.verification.bing'] || '').trim() || null;
  const fbVerification = String(b?.['seo.verification.facebook'] || '').trim() || null;
  // Kill-switch: noindex the whole site (migration / private beta). robots.js
  // mirrors this with Disallow: /.
  const siteNoindex = !!b?.['seo.noindexSite'];
  const ogAlternate = Object.values(OG_LOCALE).filter((l) => l !== ogLocale);
  // Bing + Facebook go through Next's `other` verification slot as raw meta names.
  const verificationOther = {
    ...(bingVerification ? { 'msvalidate.01': bingVerification } : {}),
    ...(fbVerification ? { 'facebook-domain-verification': fbVerification } : {}),
  };

  // Point to stable /favicon.ico — backend serves live from current settings.
  // The ?v= hash busts browser/CF cache when admin changes favicon.
  const faviconFile = b?.['branding.faviconUrl'] || b?.['branding.logoUrl'] || '';
  const v = faviconFile ? faviconFile.split('/').pop()?.split('.')[0]?.slice(0, 12) : '';
  const iconUrl = v ? `/favicon.ico?v=${v}` : '/favicon.ico';

  // Default OG image — pages with their own cover can override per-route via
  // generateMetadata. Falls back to the site logo so social shares always show
  // something on-brand instead of a generic placeholder.
  const ogImage = b?.['branding.ogImageUrl'] || b?.['branding.logoUrl'] || '/og-default.png';

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: titleBase,
      // Per-page metadata can set title:'X' → renders as "X · NodeKPT — …" so
      // every browser tab still shows the brand without each page repeating it.
      template: `%s · ${siteName}`,
    },
    description,
    keywords: ['VPS Indonesia', 'marketplace VPS', 'cloud server', 'VPS murah', 'beli VPS', 'jual VPS', 'Proxmox', 'KVM', 'NodeKPT', 'proxy residential'],
    applicationName: siteName,
    authors: [{ name: siteName, url: SITE_URL }],
    creator: siteName,
    publisher: siteName,
    formatDetection: { telephone: false, address: false, email: false },
    icons: { icon: iconUrl, shortcut: iconUrl, apple: iconUrl },
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      siteName,
      title: titleBase,
      description,
      url: SITE_URL,
      locale: ogLocale,
      alternateLocale: ogAlternate,
      images: [{ url: absoluteUrl(ogImage), width: 1200, height: 630, alt: titleBase }],
    },
    twitter: {
      card: 'summary_large_image',
      title: titleBase,
      description,
      images: [absoluteUrl(ogImage)],
      // Omit entirely when unset — an empty string renders a broken tag.
      ...(twitterHandle ? { site: twitterHandle, creator: twitterHandle } : {}),
    },
    robots: siteNoindex
      ? { index: false, follow: false, googleBot: { index: false, follow: false } }
      : {
        index: true,
        follow: true,
        googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
      },
    // Next's own slot — emits <meta name="google-site-verification"> and, via
    // `other`, msvalidate.01 / facebook-domain-verification. Skipped when blank
    // so we never ship an empty verification tag.
    ...(googleVerification || Object.keys(verificationOther).length ? {
      verification: {
        ...(googleVerification ? { google: googleVerification } : {}),
        ...(Object.keys(verificationOther).length ? { other: verificationOther } : {}),
      },
    } : {}),
  };
}

// i18n namespaces kept out of the global payload (admin-only + single-route content).
const LOCAL_NAMESPACES = [...ADMIN_ONLY_NAMESPACES, ...ROUTE_ONLY_NAMESPACES];

export default async function RootLayout({ children }) {
  // Fetch branding server-side and seed it into every client component via
  // context. First render already has the correct logo → no flicker.
  const branding = await fetchBranding();
  const siteDesign = await fetchSiteDesign();
  // Locale + translations resolved server-side from the NEXT_LOCALE cookie
  // (default "en"). Whole tree gets messages via NextIntlClientProvider so any
  // client component can call useTranslations() without a per-page setup.
  const locale = await getLocale();
  const messages = await getMessages();
  // Admin-only namespaces stay out of this global payload: every page serializes the messages it
  // is given (view-source), and these name the upstream supplier, which only admins may see
  // (white-label). Their admin pages re-provide the full set — see admin/sales/layout.js.
  // Single-route content (the VirtFusion guide) is likewise left to its own route layout.
  const clientMessages = Object.fromEntries(Object.entries(messages).filter(([ns]) => !LOCAL_NAMESPACES.includes(ns)));
  // Combined JSON-LD graph — Organization + WebSite — surfaced on every page
  // so search engines have a single canonical record of who we are and how to
  // search the site. Per-page Product / BreadcrumbList JSON-LD lives in those
  // pages and stacks alongside this.
  // Feed the Organization record from the settings the admin already edits
  // (Branding + Header & Footer) instead of the literals that used to live in
  // seo.js — those went stale the moment anything was renamed, and the logo
  // fallback pointed at /logo.png, a file that does not exist.
  const siteName = branding?.['branding.siteName'] || SITE_NAME;
  const jsonLd = [
    organizationJsonLd({
      siteName,
      logoUrl: branding?.['branding.logoUrl'],
      ogImageUrl: branding?.['branding.ogImageUrl'],
      social: branding?.['site.social'],
      contactEmail: branding?.['site.contactEmail'],
      contactPhone: branding?.['site.contactPhone'],
      supportEmail: branding?.['branding.supportEmail'],
    }),
    websiteJsonLd({ siteName, locale }),
  ];
  return (
    <html lang={locale}>
      <body>
        <PreviewToolbar />
        {/* Pre-paint theme guard: stamps data-theme on <html> before first
            paint (no FOUC). Dark applies ONLY on allowlisted, tokenized routes
            and never on /admin or /seller. Keep the R=[] allowlist in sync with
            DARK_READY_PREFIXES in lib/theme.js. */}
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var p=location.pathname;if(p.indexOf('/admin')===0||p.indexOf('/seller')===0){document.documentElement.removeAttribute('data-theme');return;}var EX=['/','/winstaller','/install-hypervisor','/contact','/about','/cart'];var PR=['/auth','/marketplace','/status','/report','/docs','/blog','/p','/legal','/onboarding','/buyer'];var BL=[];var ok=!BL.some(function(b){return p===b||p.indexOf(b+'/')===0;})&&(EX.indexOf(p)>=0||PR.some(function(r){return p===r||p.indexOf(r+'/')===0;}));if(!ok){document.documentElement.removeAttribute('data-theme');return;}var v=null;try{v=localStorage.getItem('nodekpt:theme');}catch(e){}if(v!=='dark'&&v!=='light'){v='light';}if(v==='dark'){document.documentElement.setAttribute('data-theme','dark');}else{document.documentElement.removeAttribute('data-theme');}}catch(e){}})();" }} />
        <JsonLd data={jsonLd} />
        <NextIntlClientProvider locale={locale} messages={clientMessages}>
          <BrandingProvider value={branding}>
            <SiteDesignProvider config={siteDesign}>
            {/* Third-party analytics (GA4 / GTM / Plausible), driven by
                analytics.* settings and skipped on dashboard routes. */}
            <Analytics />
            {/* ?aff=CODE → first-party nk_aff cookie (store affiliate programs). */}
            <AffiliateTracker />
            <ThemeManager />
            {/* Uncaught browser errors → Admin → AI Assistant → Rekomendasi (production only). */}
            <ClientErrorReporter />
            {/* Toast at the root so components like ChatBell (rendered in the
                public landing/marketplace headers as well as in dashboards) can
                `useToast()` without crashing. Nested provider in /buyer/seller
                layouts is harmless — the closer context wins, no state leak. */}
            <ToastProvider>
              <CartProvider>
                <CompareProvider>
                  <WishlistProvider>
                    {children}
                    <CompareBar />
                    <MobileBottomBar />
                  </WishlistProvider>
                </CompareProvider>
              </CartProvider>
            </ToastProvider>
            </SiteDesignProvider>
          </BrandingProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
