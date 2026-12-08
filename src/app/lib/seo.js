/**
 * SEO helpers — keep all URL construction + structured-data builders here so
 * every page surface the same canonical origin, OG defaults, and JSON-LD shape.
 *
 * Site URL precedence:
 *   1. NEXT_PUBLIC_SITE_URL (set in .env.production)
 *   2. NEXT_PUBLIC_API_URL  (frontend often colocated with API on same domain)
 *   3. https://nodekpt.com  (last resort so build never crashes)
 */

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL
  || process.env.NEXT_PUBLIC_API_URL
  || 'https://nodekpt.com'
).replace(/\/+$/, '');

export const SITE_NAME = 'NodeKPT';
export const SITE_DEFAULT_TITLE = 'NodeKPT — Cloud, Bare Metal & Proxy Marketplace';
export const SITE_DEFAULT_DESCRIPTION =
  'Marketplace cloud, bare metal & proxy di Indonesia: jual & beli VPS, dedicated server, dan proxy residential dengan kontrol penuh. Bandingkan harga dari banyak seller terpercaya, pembayaran aman, aktif dalam menit.';

/** Build a fully-qualified URL for any in-site path. */
export function absoluteUrl(path = '/') {
  if (!path) return SITE_URL;
  if (path.startsWith('http')) return path;
  return SITE_URL + (path.startsWith('/') ? path : `/${path}`);
}

/**
 * Image for a Product node — ALWAYS returns something.
 *
 * `image` is a REQUIRED field for Google's merchant/product rich results: omit it and the whole item
 * is dropped as invalid ("Missing field 'image'" in Search Console). Bare-metal cards render an
 * inline SVG thumbnail and carry no image URL at all, so every bare-metal item on the homepage
 * ItemList was invalid. Falling back per product kind keeps the picture meaningful rather than
 * shipping the same generic banner for everything.
 */
export function productImageUrl(p = {}) {
  const own = p.image || p.images?.[0]?.url || p.coverImage;
  if (own) return absoluteUrl(own);
  if (p.kind === 'bare' || p.bareMetalServerId || p.fulfillmentType === 'BAREMETAL') return absoluteUrl('/thumbs/baremetal.jpg');
  if (p.kind === 'proxy') return absoluteUrl('/og-default.png');
  return absoluteUrl('/thumbs/vps.jpg');
}

/** Human description for a product node, from whatever spec fields the shape actually carries. */
function specDescription(p = {}) {
  if (p.description) return p.description;
  const ramGb = p.ramGb ?? (p.ramMb ? Math.round(p.ramMb / 1024) : null);
  const where = p.location || 'Indonesia';
  if (p.kind === 'bare') {
    const bits = [p.name, p.vcpu ? `${p.vcpu} core${p.cpuThreads ? `/${p.cpuThreads} thread` : ''}` : null,
      ramGb ? `${ramGb} GB RAM` : null, p.diskText || (p.diskGb ? `${p.diskGb} GB ${p.driveType || 'SSD'}` : null)].filter(Boolean);
    return `Dedicated server ${bits.join(', ')} di ${where}.`;
  }
  if (p.kind === 'proxy') return `Proxy ${p.proxyType || 'Residential'}${p.proxyIps ? ` ${p.proxyIps} IP` : ''} di ${where}.`;
  const bits = [p.vcpu ? `${p.vcpu} vCPU` : null, ramGb ? `${ramGb} GB RAM` : null, p.diskGb ? `${p.diskGb} GB SSD` : null].filter(Boolean);
  return `VPS ${bits.join(', ')} di ${where}.`;
}

/**
 * Organization schema for the platform itself — emitted from the root layout.
 *
 * Takes the whole branding/settings map so every field comes from the DB the
 * admin already edits. Previously the name, logo, socials and contact details
 * were literals here, which meant renaming the site or adding a social profile
 * silently left the structured data wrong — and the logo fallback pointed at
 * /logo.png, a file that does not exist, so search engines fetched a 404.
 */
export function organizationJsonLd(branding = {}) {
  const logo = branding.logoUrl || branding.ogImageUrl;
  // `site.social` is stored as an object/array of profile URLs by the Header &
  // Footer editor; accept either and drop anything that is not a real URL.
  const socialRaw = branding.social;
  const sameAs = (Array.isArray(socialRaw) ? socialRaw : Object.values(socialRaw || {}))
    .map((v) => (typeof v === 'string' ? v : v?.url))
    .filter((v) => typeof v === 'string' && /^https?:\/\//i.test(v));

  const email = branding.contactEmail || branding.supportEmail;
  const phone = branding.contactPhone;

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: branding.siteName || SITE_NAME,
    url: SITE_URL,
    ...(logo ? { logo: absoluteUrl(logo) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(email || phone ? {
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        ...(email ? { email } : {}),
        ...(phone ? { telephone: phone } : {}),
        areaServed: 'ID',
        availableLanguage: ['id', 'en'],
      },
    } : {}),
  };
}

/**
 * Website schema — enables the sitelinks search box in Google results.
 * `locale` is the ACTIVE site locale; the site is bilingual and this used to be
 * pinned to id-ID even when serving English.
 */
export function websiteJsonLd({ siteName, locale } = {}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: siteName || SITE_NAME,
    url: SITE_URL,
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/marketplace?search={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
    inLanguage: locale === 'id' ? 'id-ID' : 'en-US',
  };
}

/**
 * Metadata for a simple static route that would otherwise inherit the root
 * layout's `canonical: '/'` — which tells Google the page is a duplicate of the
 * homepage and should be dropped. Every route without its own metadata needs one
 * of these; verified live that /docs, /docs/api, /cart and /report were all
 * self-canonicalising to the homepage.
 */
export function pageMetadata({ path, title, description, noindex = false }) {
  return {
    title,
    ...(description ? { description } : {}),
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      url: absoluteUrl(path),
      title,
      ...(description ? { description } : {}),
    },
  };
}

/** BreadcrumbList schema for a navigation trail. items = [{ name, url }, ...]. */
export function breadcrumbJsonLd(items = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.url),
    })),
  };
}

/**
 * Product schema for a VPS package. `pkg` shape mirrors what the marketplace
 * API returns. The Offer is the cheapest active price (priceMonthly); reviews
 * are summarised by aggregateRating when reviewCount > 0.
 */
export function productJsonLd(pkg, opts = {}) {
  if (!pkg) return null;
  const slug = pkg.slug || pkg.id;
  // Default to the VPS detail path; callers for other product kinds (e.g. proxy)
  // pass opts.path so url / @id / offers.url match the page's OWN canonical, and
  // opts.description for a product-shaped fallback (a proxy has no vcpu/ramMb).
  const url = absoluteUrl(opts.path || `/marketplace/${slug}`);
  // Same rule as the ItemList: `image` is REQUIRED, so it is never left undefined. A package with no
  // uploaded cover used to emit an image-less Product, which Google drops as invalid.
  // Every uploaded image, cover first — the product page shows them all in its gallery.
  const gallery = (pkg.images || []).map((im) => im?.url).filter(Boolean).map((u) => absoluteUrl(u));
  const image = gallery.length > 1 ? gallery : productImageUrl(pkg);
  const obj = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: pkg.name,
    description: pkg.description || opts.description || `VPS ${pkg.vcpu} vCPU, ${pkg.ramMb} MB RAM, ${pkg.diskGb} GB SSD di ${pkg.location || 'Indonesia'}.`,
    url,
    image,
    sku: slug,
    // Always present: Google flags "no global identifier provided" when brand is absent too. These
    // are made-to-order services with no GTIN/MPN, so brand + sku is the honest identifier pair.
    brand: { '@type': 'Brand', name: pkg.seller?.storeName || SITE_NAME },
  };
  // Only attach an Offer when there is a real price. A Product with an Offer of
  // "0 IDR" is a Google Rich Results error and gets the whole snippet dropped —
  // better to ship the Product with no Offer than a zero-price one.
  const price = Number(pkg.priceMonthly || 0);
  if (price > 0) {
    obj.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'IDR',
      price,
      availability: (pkg.stock || 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: pkg.seller?.storeName ? { '@type': 'Organization', name: pkg.seller.storeName } : undefined,
      areaServed: pkg.location || 'Indonesia',
      priceValidUntil: nextYearISO(),
      validFrom: todayISO(),
      shippingDetails: digitalDelivery(),
      hasMerchantReturnPolicy: returnPolicy(),
    };
  }
  // Individual Review nodes, from REAL reviews only. Google flags "Missing field 'review'" on
  // product snippets, but review markup must reflect genuine, on-page content — the detail page
  // renders these same reviews (ReviewsList), and the API applies the same hiddenByAdmin filter and
  // "Budi S." masking as the public reviews endpoint. Never synthesise a review to satisfy the
  // warning: fabricated review markup is a spam violation, not an SEO win.
  const reviews = Array.isArray(pkg.reviews) ? pkg.reviews.filter((r) => r && r.rating && r.comment) : [];
  if (reviews.length) {
    obj.review = reviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      reviewRating: { '@type': 'Rating', ratingValue: Number(r.rating), bestRating: 5, worstRating: 1 },
      author: { '@type': 'Person', name: r.buyer?.name || 'Pembeli terverifikasi' },
      ...(r.createdAt ? { datePublished: String(r.createdAt).slice(0, 10) } : {}),
      reviewBody: String(r.comment).slice(0, 500),
    }));
  }
  if ((pkg.reviewCount || 0) > 0 && pkg.rating) {
    obj.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(pkg.rating),
      reviewCount: Number(pkg.reviewCount),
      bestRating: 5,
      worstRating: 1,
    };
  }
  return obj;
}

function nextYearISO() {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Delivery terms for a service that is provisioned online. Nothing physical ships, so the honest
 * statement is a zero-cost, zero-transit delivery covering everywhere we sell — not a fabricated
 * courier rate. Google reads the absence of shippingDetails as an incomplete merchant listing.
 */
function digitalDelivery() {
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'IDR' },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'ID' },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
      transitTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
    },
  };
}

/**
 * Cancellation window in DAYS, mirroring the published Kebijakan Refund (/legal/refund-policy §4):
 * 24 hours from activation. NOT 7 — the 7-day figures in that document are the appeal window and
 * the post-cycle request cut-off, neither of which is a refund window.
 */
export const RETURN_WINDOW_DAYS = 1;
/** Worst-case gateway deduction on a cancellation refund (§4 says "kira-kira 2–4%"). */
export const RETURN_FEE_PERCENT = 4;

/**
 * Return policy — MUST mirror the published Kebijakan Refund, never be more generous than it.
 *
 * Mapping from /legal/refund-policy v1.0:
 *   §4  cancellation window ....... 24 h  → merchantReturnDays: 1
 *   §4  "dipotong biaya gateway" .. 2–4%  → RestockingFees, stated at the 4% worst case
 *
 * Deliberately states the LEAST generous reading. Search results are a public promise: a buyer who
 * qualifies can only ever be treated better than advertised, never worse. An earlier version of this
 * claimed "7 days, free" — which contradicted §2 (prorate, not full), §4 (24 h, fee deducted) and the
 * exclusion "VPS berjalan lebih dari 24 jam → tidak ada refund". Structured data that over-promises
 * against your own terms is a liability, not an SEO win.
 *
 * `returnMethod` is OMITTED on purpose: schema.org offers only ReturnByMail / ReturnInStore /
 * ReturnAtKiosk, none of which describe cancelling a server. Omitting a recommended field beats
 * asserting a false one.
 *
 * ⚠️ If /legal/refund-policy changes, change this too — the two must never disagree.
 */
function returnPolicy() {
  return {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'ID',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: RETURN_WINDOW_DAYS,
    returnFees: 'https://schema.org/RestockingFees',
    restockingFee: RETURN_FEE_PERCENT,
  };
}

/**
 * ItemList schema for the homepage marketplace preview grid. Each entry is a
 * ListItem → Product (with an Offer when the price is real). Accepts the mixed
 * preview shape (VPS / proxy / bare-metal, tagged by `kind`) and points each
 * item at the same URL its card links to. Server-only (rendered by the SSR
 * homepage), so it never affects client hydration.
 */
export function itemListJsonLd(items = [], { name } = {}) {
  const list = (Array.isArray(items) ? items : []).filter(Boolean);
  if (!list.length) return null;
  const hrefOf = (p) =>
    p.kind === 'proxy' ? `/marketplace/proxy/${p.slug || p.id}`
      : p.kind === 'bare' ? '/marketplace/bare-metal'
        : `/marketplace/${p.slug || p.id}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: name || `${SITE_NAME} — Marketplace`,
    numberOfItems: list.length,
    itemListElement: list.map((p, i) => {
      const url = absoluteUrl(hrefOf(p));
      const product = {
        '@type': 'Product',
        name: p.name,
        url,
        // REQUIRED by Google — never conditional. See productImageUrl().
        image: productImageUrl(p),
        description: specDescription(p),
        // A global identifier is expected; these are made-to-order services with no GTIN/MPN, so the
        // stable listing id is the honest one, paired with the store as the brand.
        sku: String(p.slug || p.id || ''),
        brand: { '@type': 'Brand', name: p.seller?.storeName || SITE_NAME },
      };
      const price = Number(p.priceMonthly || 0);
      if (price > 0) {
        product.offers = {
          '@type': 'Offer',
          url,
          priceCurrency: 'IDR',
          price,
          availability: (p.stock ?? 1) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          priceValidUntil: nextYearISO(),
          validFrom: todayISO(),
          // Provisioned online, nothing is physically shipped — declaring that explicitly is both
          // truthful and what Google looks for instead of leaving the field absent.
          shippingDetails: digitalDelivery(),
          hasMerchantReturnPolicy: returnPolicy(),
        };
      }
      return { '@type': 'ListItem', position: i + 1, item: product };
    }),
  };
}

/**
 * Article (BlogPosting) schema for a published blog post. Emitted from the
 * blog post layout so Google can render article rich results (headline,
 * author, dates, cover image). `post` mirrors the public blog API shape.
 */
export function articleJsonLd(post) {
  if (!post) return null;
  const url = absoluteUrl(`/blog/${post.slug}`);
  const image = post.coverImage
    ? (post.coverImage.startsWith('http') ? post.coverImage : absoluteUrl(post.coverImage))
    : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    headline: (post.seoTitle || post.title || '').slice(0, 110),
    description: post.seoDescription || post.excerpt || undefined,
    image,
    url,
    datePublished: post.publishedAt || undefined,
    dateModified: post.updatedAt || post.publishedAt || undefined,
    author: post.authorName
      ? { '@type': 'Person', name: post.authorName }
      : { '@type': 'Organization', name: SITE_NAME, '@id': `${SITE_URL}/#organization` },
    publisher: { '@id': `${SITE_URL}/#organization` },
    ...(Array.isArray(post.tags) && post.tags.length ? { keywords: post.tags.join(', ') } : {}),
  };
}

/**
 * Organization schema for a public seller storefront. Emitted from the store
 * layout so each `/marketplace/store/<slug>` has its own identity entity
 * (separate @id from the platform's #organization). aggregateRating is only
 * attached when the store actually has public reviews — Google rejects a
 * rating with a zero/absent count.
 */
export function storeJsonLd(seller) {
  if (!seller) return null;
  const slug = seller.slug || seller.id;
  const url = absoluteUrl(`/marketplace/store/${slug}`);
  const logo = seller.logoUrl || seller.user?.avatarUrl;
  const obj = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${url}#store`,
    name: seller.storeName,
    url,
    description: seller.description || `${seller.storeName} — VPS seller on ${SITE_NAME}.`,
    logo: logo ? absoluteUrl(logo) : undefined,
    image: seller.coverImageUrl ? absoluteUrl(seller.coverImageUrl) : undefined,
    parentOrganization: { '@id': `${SITE_URL}/#organization` },
  };
  if ((seller.reviewCount || 0) > 0 && seller.rating) {
    obj.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(seller.rating),
      reviewCount: Number(seller.reviewCount),
      bestRating: 5,
      worstRating: 1,
    };
  }
  return obj;
}
