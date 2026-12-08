'use client';

/**
 * HomeV2 — the public homepage (rendered by app/page.js since 2026-10-04; the colour
 * pass with the hexagon network map and the Canva illustrations since 2026-10-05).
 *
 * The logo's hexagon is the motif throughout: the hero map of where the products are,
 * the category and benefit plates, the how-to-order nodes and the seller honeycomb.
 * Three colour families, one meaning each: region (map + location index), category
 * (rail + marquee) and the logo's blue → cyan → teal run for brand moments.
 *
 * Every number and product shown is real (server-fetched); nothing is invented —
 * no testimonials until there are enough real reviews to show. The header is the
 * live one (auth, cart, notifications, language, theme) imported from HomeClient.
 */
import { useId, useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Cloud, Server, Network, ArrowRight, Check, Globe, ChevronDown,
  Mail, Phone, MapPin, Terminal, RotateCcw, RefreshCw,
} from 'lucide-react';
import { Header, useSoftAuth, BrandLogo } from './HomeClient';
import AnnouncementBanner from './components/AnnouncementBanner';
import QuickMenu from './components/QuickMenu';
import { useBranding } from './components/BrandingContext';
import { getFooterDesc, getFooterColumns, getContact, getSocial, getCopyright, telHref } from './lib/siteContent';
import { productHref } from './lib/marketplacePreview';
import { countryCodeFromLocation } from './lib/countryFlag';
import { buildHexNetwork, hexPoints, regionOf } from './lib/hexNetwork';
import { api } from './lib/api';
import { DealSwitch, DealBadge, useDealEndNow } from './components/promo/PromoBits';
import { dealPriceAfter } from './lib/promo';
import s from './homeV2.module.css';
import { useSiteDesign, DesignScope } from './components/design/SiteDesignContext';
import DesignedHome from './components/design/DesignedHome';
import RepositoryFooter from './components/design/RepositoryFooter';
import HomePageScale from './components/design/HomePageScale';
import RepositoryBelowCatalog from './components/design/RepositoryBelowCatalog';
import { FOOTER_STYLES } from './lib/repositoryUpdate';
import DesignCard from './components/design/DesignCard';
import MobileProductBrowser from './components/design/MobileProductBrowser';
import RepositoryCatalog from './components/design/RepositoryCatalog';
import MobileStorefront, { useMobileStorefront } from './components/design/MobileStorefront';
import { hasMobileCards, showsMobileQuickMenu, hasMobileStorefront, usesCompactMobileHeader, mobileProduct } from './lib/mobileCatalog';
import RepositoryPromo from './components/design/RepositoryPromo';
import { selectMobileProducts } from './lib/mobileCatalogSelection';
import { hasRepositoryCards } from './lib/repositoryCards';
import ds from './components/design/design.module.css';
import storefrontStyles from './components/home/storefront.module.css';

// ── Static content (labels come from the `homeV2` i18n namespace) ───────────
// `art` = the matching illustration in public/home/icons (drawn in Canva, design
// "NodeKPT homepage icons", sliced from its transparent PNG export).
const BENEFITS = [
  { key: 'b1', art: 'b1-fast' },
  { key: 'b2', art: 'b2-pay' },
  { key: 'b3', art: 'b3-control' },
  { key: 'b4', art: 'b4-locations' },
  { key: 'b5', art: 'b5-addons' },
  { key: 'b6', art: 'b6-protected' },
];

const STEPS = [
  { key: 's1', art: 's1-pick' },
  { key: 's2', art: 's2-pay' },
  { key: 's3', art: 's3-setup' },
  { key: 's4', art: 's4-manage' },
];

// "What will you run on it?" — generic things a VPS / dedicated server can host,
// not usage statistics. `tilt` = the sticker's resting angle (degrees).
const USES = [
  { key: 'u1', art: 'u1-web', tilt: -5 },
  { key: 'u2', art: 'u2-bots', tilt: 4 },
  { key: 'u3', art: 'u3-games', tilt: -3 },
  { key: 'u4', art: 'u4-rdp', tilt: 5 },
  { key: 'u5', art: 'u5-vpn', tilt: -4 },
  { key: 'u6', art: 'u6-dev', tilt: 3 },
];

// Official logos already shipped in /public/payment-logos (same set as the footer bar).
const PAY_LOGOS = [
  { src: '/payment-logos/qris.png', alt: 'QRIS', h: 26 },
  { src: '/payment-logos/bca.png', alt: 'BCA', h: 24 },
  { src: '/payment-logos/bri.png', alt: 'BRI', h: 22 },
  { src: '/payment-logos/bni.png', alt: 'BNI', h: 22 },
  { src: '/payment-logos/dana.png', alt: 'DANA', h: 22 },
  { src: '/payment-logos/shopeepay.png', alt: 'ShopeePay', h: 22 },
  { src: '/payment-logos/gopay.png', alt: 'GoPay', h: 24 },
  { src: '/payment-logos/ovo.png', alt: 'OVO', h: 22 },
];

const KIND = {
  vps: { Icon: Cloud, tone: 'teal', label: 'kindVps', art: 'cat-vps-v2' },
  bare: { Icon: Server, tone: 'sky', label: 'kindBare', art: 'cat-bare-v2' },
  proxy: { Icon: Network, tone: 'rose', label: 'kindProxy', art: 'cat-proxy-v2' },
};

/**
 * One of the Canva-drawn illustration icons (256px WebP with alpha, public/home/icons).
 * Always decorative: the text next to it names the thing, so alt is empty.
 */
function Art({ name, size, eager = false, className }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/home/icons/${name}.webp`} width={size} height={size} alt="" aria-hidden="true"
      loading={eager ? 'eager' : 'lazy'} decoding="async" className={className} />
  );
}

// ── Formatting helpers ──────────────────────────────────────────────────────
// Compact rupiah, same scale as the live cards: 35000 → "35rb", 1450000 → "1,5jt".
function compactRp(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1).replace('.', ',') + 'jt';
  if (v >= 1000) return Math.round(v / 1000) + 'rb';
  return String(v);
}
const gb = (mb) => +(mb / 1024).toFixed(mb % 1024 ? 1 : 0);
function ramRange(lo, hi) {
  if (lo >= 1024 && hi >= 1024) return lo === hi ? `${gb(hi)} GB` : `${gb(lo)}–${gb(hi)} GB`;
  const one = (mb) => (mb >= 1024 ? `${gb(mb)} GB` : `${mb} MB`);
  return lo === hi ? one(hi) : `${one(lo)}–${one(hi)}`;
}
const numRange = (lo, hi) => (lo === hi ? `${hi}` : `${lo}–${hi}`);
// Disk in GB, switching to TB from 1024 GB (a 204800 GB plan reads "200 TB").
function diskRange(lo, hi) {
  const one = (g) => (g >= 1024 ? `${+(g / 1024).toFixed(g % 1024 ? 1 : 0)} TB` : `${g} GB`);
  if (hi < 1024) return lo === hi ? `${hi} GB` : `${lo}–${hi} GB`;
  return lo === hi ? one(hi) : `${one(lo)}–${one(hi)}`;
}

/** Spec line; for multi-plan packages the full range (cheapest → biggest plan). */
function specLine(p) {
  if (p.kind === 'proxy') return `${p.proxyIps || '—'} IP · ${p.proxyType || 'Residential'}`;
  if (p.kind === 'bare') {
    return `${p.vcpu || '—'} Core${p.cpuThreads ? ` / ${p.cpuThreads} Thread` : ''} · ${ramRange(p.ramMb || 0, p.ramMb || 0)} · ${diskRange(p.diskGb || 0, p.diskGb || 0)} ${p.driveType || 'SSD'}`;
  }
  const rows = Array.isArray(p.variants) && p.variants.length ? p.variants : [p];
  const vals = (k) => rows.map((v) => Number(v[k]) || 0).filter((n) => n > 0);
  const parts = [];
  const c = vals('vcpu'); if (c.length) parts.push(`${numRange(Math.min(...c), Math.max(...c))} vCPU`);
  const r = vals('ramMb'); if (r.length) parts.push(ramRange(Math.min(...r), Math.max(...r)));
  // Packages and plans carry no disk type, so it is only named when the product's own
  // name says it — a storage plan can be HDD.
  const d = vals('diskGb'); if (d.length) parts.push(`${diskRange(Math.min(...d), Math.max(...d))}${/nvme/i.test(p.name || '') ? ' NVMe' : ''}`);
  return parts.join(' · ');
}

function priceInfo(p) {
  if (p.kind === 'bare' && p.billing !== 'monthly') {
    return { value: Number(p.hourlyIdr) || 0, unit: 'perHour', max: Number(p.priceMonthly) || 0 };
  }
  const multi = Array.isArray(p.variants) && p.variants.length > 1;
  return { value: Number(p.priceMonthly) || 0, unit: p.kind === 'proxy' ? 'oneTime' : 'perMonth', from: multi };
}

function stockInfo(p) {
  if (typeof p.stock !== 'number') return null;
  if (p.stock <= 0) return { tone: 'out', key: 'soldOut' };
  if (p.stock <= 5) return { tone: 'low', key: 'lowStock', n: p.stock };
  return { tone: 'ok', key: 'inStock' };
}

function Flag({ location, size = 18 }) {
  const cc = countryCodeFromLocation(location);
  if (!cc) return <Globe size={size - 2} strokeWidth={1.8} aria-hidden="true" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={s.flag} src={`https://flagcdn.com/w40/${cc}.png`} srcSet={`https://flagcdn.com/w80/${cc}.png 2x`}
      alt="" width={size} height={Math.round(size * 0.75)} loading="lazy" />
  );
}

function Price({ p, t, size = 'md' }) {
  const pi = priceInfo(p);
  const box = `${s.price} ${size === 'sm' ? s.priceSm : ''}`;
  const unit = <span className={s.priceUnit} data-catalog-price-unit>{pi.unit === 'oneTime' ? t('oneTime') : t(pi.unit)}</span>;
  const normal = (
    <span className={box}>
      {pi.from && <span className={s.priceFrom}>{t('priceFrom')}</span>}
      <span className={s.priceVal} data-catalog-price-value>Rp {compactRp(pi.value)}</span>
      {unit}
      {pi.max > 0 && size !== 'sm' && <span className={s.priceMax}>{t('maxMonth', { price: `Rp ${compactRp(pi.max)}` })}</span>}
    </span>
  );
  // A live seller price promotion (Pusat Promosi) shows the same numbers as the marketplace
  // cards: struck-through list price → discounted price, back to `normal` once it ends.
  // Monthly prices only, and only when it lowers the card's "from" price (a promo on a
  // pricier plan alone must not raise it).
  if (!p.deal || pi.unit === 'perHour') return normal;
  return (
    <DealSwitch deal={p.deal} render={(d) => {
      const after = dealPriceAfter(d);
      if (pi.value > 0 && !(after < pi.value)) return normal;
      return (
        <span className={box}>
          {/* the struck list price shares the "From" line, so price + unit stay on one line */}
          <span className={s.priceFrom}>
            {pi.from && `${t('priceFrom')} `}
            <s className={s.priceOld}><span className="sr-only">{t('priceWas')} </span>Rp {compactRp(d.fromPrice)}</s>
          </span>
          <span className={`${s.priceVal} ${s.priceDeal}`} data-catalog-price-value data-catalog-promo>Rp {compactRp(after)}</span>
          {unit}
        </span>
      );
    }}>
      {normal}
    </DealSwitch>
  );
}

// ── Sections ────────────────────────────────────────────────────────────────
// Hero: copy on the left; on the right the logo's hexagon network as a world map of
// where the products are, with a compact dashboard card as the product proof. Calm
// DESIGN.md world: slate neutrals, teal only for the live/primary signal, JetBrains
// Mono for machine values. No location data (feed unreachable) = nothing to map, so the
// full dashboard card takes the right column instead.
function Hero({ stats, locations = [] }) {
  const t = useTranslations('homeV2');
  const locale = useLocale();
  const fmt = (n) => new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US').format(n);
  const sub = stats.sellers && stats.locations
    ? t('heroSub', { sellers: fmt(stats.sellers), locations: fmt(stats.locations) })
    : t('heroSubPlain');
  const network = locations.length > 0;
  return (
    <section className={`${s.heroV3} ${network ? s.heroV3Net : ''}`}>
      <div className={`${s.container} ${s.heroV3Grid}`}>
        <div className={s.heroV3Copy}>
          <h1 className={s.heroV3Title}>
            {t('heroTitle1')}{' '}
            <span className={s.heroV3Accent}>{t('heroTitle2')}</span>
          </h1>
          <p className={s.heroV3Sub}>{sub}</p>
          <div className={s.heroV3Ctas}>
            <Link href="/marketplace" className={s.btnV3Primary}>{t('ctaBrowse')} <ArrowRight size={18} /></Link>
            <Link href="/auth/register?role=seller" className={s.btnV3Ghost}>{t('ctaSell')}</Link>
          </div>
          <ul className={s.heroV3Trust}>
            {['trustAuto', 'trustPay', 'trustSupport'].map((k) => (
              <li key={k}><Check size={14} strokeWidth={2.5} aria-hidden="true" />{t(k)}</li>
            ))}
          </ul>
        </div>
        {network ? (
          <div className={s.netWrap}>
            <HexNetwork locations={locations} />
            <div className={s.netPanel}><ConsolePanel compact /></div>
          </div>
        ) : <ConsolePanel />}
      </div>
    </section>
  );
}

/**
 * The logo's own geometry as a world map (lib/hexNetwork.js): land as pointy-top hex
 * cells, every country with products lit by its product count, lines branching from
 * Indonesia like the logo's centre node. The links draw in once; reduced motion shows
 * them at rest. Land runs the logo's blue → cyan → teal, each region has one hue (nodes,
 * links, label rings), the legend gives real per-region totals, and the hub pulses a few times.
 */
function HexNetwork({ locations }) {
  const t = useTranslations('homeV2');
  const locale = useLocale();
  const net = useMemo(() => buildHexNetwork(locations, undefined, 3.6, 2), [locations]);
  const gradId = 'netg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const fmt = (n) => new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US').format(n);
  const nameOf = (cc) => locations.find((l) => (countryCodeFromLocation(l.name) || '').toUpperCase() === cc);
  const hue = (region) => `var(--reg-${region})`;
  const r = net.s * 0.86;
  return (
    <figure className={`${s.netFigure} ${s.netColor}`}>
      <svg className={s.netMap} viewBox={net.viewBox} role="img" aria-label={t('netAria', { countries: net.countries })}>
        <defs>
          <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1={net.x0} y1="0" x2={net.x1} y2="0">
            <stop offset="0" style={{ stopColor: 'var(--net-g1)' }} />
            <stop offset="0.55" style={{ stopColor: 'var(--net-g2)' }} />
            <stop offset="1" style={{ stopColor: 'var(--net-g3)' }} />
          </linearGradient>
        </defs>
        <path className={s.netLand} d={net.land} style={{ fill: `url(#${gradId})` }} />
        <g className={s.netLinks}>
          {net.links.map((l, i) => (
            <path key={l.cc} d={l.d} pathLength="1" style={{ animationDelay: `${120 + i * 45}ms`, stroke: hue(l.region) }} />
          ))}
        </g>
        {net.nodes.map((n) => {
          const loc = nameOf(n.cc);
          return (
            <g key={n.cc}>
              <title>{`${loc?.label || loc?.name || n.cc}: ${n.count}`}</title>
              <polygon className={s.netNode} points={hexPoints(n.x, n.y, r)}
                style={{ fillOpacity: Math.max(0.62, n.k), fill: hue(n.region) }} />
              <circle className={s.netNodeDot} cx={n.x} cy={n.y} r={net.s * 0.2} />
            </g>
          );
        })}
        {net.hub && <polygon className={s.netHubPulse} points={hexPoints(net.hub.x, net.hub.y, net.s * 1.3)} />}
        {net.hub && <polygon className={s.netHub} points={hexPoints(net.hub.x, net.hub.y, net.s * 1.3)} />}
        {net.edges.map((e) => <circle key={e.cc} className={s.netEdge} cx={e.x} cy={e.y} r={net.s * 0.3} style={{ fill: hue(e.region) }} />)}
        {net.labels.map((l) => (
          <g key={l.cc} className={l.hub ? s.netLabelHub : s.netLabel} style={{ '--lab': hue(l.region) }}>
            {l.lead && <line x1={l.nx} y1={l.ny} x2={l.lead.x2} y2={l.lead.y2} />}
            <rect x={l.x} y={l.y} width={l.w} height={l.h} rx={l.h / 2} />
            <text x={l.x + l.w / 2} y={l.y + l.h * 0.68} fontSize={net.fontSize} textAnchor="middle">{l.text}</text>
          </g>
        ))}
      </svg>
      <figcaption className={s.netCaption}>
        <span>{t('netCaptionShort', { countries: net.countries })}</span>
        <ul className={s.netLegend}>
          {net.regions.map((g) => (
            <li key={g.region}><i style={{ background: `var(--reg-${g.region})` }} />{t(`region_${g.region}`)} <b>{fmt(g.count)}</b></li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

/**
 * The buyer dashboard as the hero's proof: the controls and labels of the real VPS
 * page (same icons), with sample values — the IP is from the RFC 5737 documentation
 * range, so it can never be read as someone's server. The mock is decorative to
 * assistive tech; the caption says what it shows.
 */
function ConsolePanel({ compact = false }) {
  const t = useTranslations('homeV2');
  return (
    <figure className={`${s.panel} ${compact ? s.panelCompact : ''}`}>
      <div className={s.panelFrame} aria-hidden="true">
        <div className={s.panelHead}>
          <span className={s.panelHost}>web-01{compact && <em className={s.panelSample}>{t('panelSample')}</em>}</span>
          <span className={s.panelStatus}><i />{t('panelRunning')}</span>
        </div>
        <p className={s.panelSpec}>Ubuntu 24.04 LTS · 2 vCPU · 4 GB · 60 GB</p>
        <dl className={s.panelRows}>
          <div><dt>{t('panelIp')}</dt><dd>203.0.113.24</dd></div>
          {!compact && <div><dt>SSH</dt><dd>203.0.113.24:22</dd></div>}
          {!compact && <div><dt>{t('panelLocation')}</dt><dd>Indonesia</dd></div>}
        </dl>
        <div className={s.panelActions}>
          <span><Terminal size={14} />{t('panelConsole')}</span>
          <span><RotateCcw size={14} />{t('panelRestart')}</span>
          <span><RefreshCw size={14} />{t('panelReinstall')}</span>
        </div>
        {!compact && (
          <ol className={s.panelSteps}>
            <li data-state="done"><Check size={13} strokeWidth={3} />{t('panelPaid')}</li>
            <li data-state="done"><Check size={13} strokeWidth={3} />{t('panelProvisioned')}</li>
            <li data-state="live"><i />{t('panelActive')}</li>
          </ol>
        )}
      </div>
      <figcaption className={s.panelCaption}>{t('panelCaption')}</figcaption>
    </figure>
  );
}

const RAIL = [
  { key: 'vps', cat: 'vps', href: '/marketplace?cat=vps', art: 'cat-vps-v2', name: 'qVps', desc: 'railVpsDesc' },
  { key: 'baremetal', cat: 'bare', href: '/marketplace/bare-metal', art: 'cat-bare-v2', name: 'qBare', desc: 'railBareDesc' },
  { key: 'dedicated', cat: 'ded', href: '/marketplace/dedicated', art: 'cat-ded-v2', name: 'qDedicated', desc: 'railDedicatedDesc' },
  { key: 'proxy', cat: 'proxy', href: '/marketplace/proxy', art: 'cat-proxy-v2', name: 'qProxy', desc: 'railProxyDesc', oneTime: true },
];

/**
 * Category rail: what each line is and its cheapest orderable price right now (feed
 * facets.kinds). Each line has its fixed category colour (the same one its marquee tile
 * uses) and its illustration on a small hexagon from the logo.
 */
function CategoryRail({ kinds }) {
  const t = useTranslations('homeV2');
  return (
    <nav className={s.railWrap} aria-label={t('railLabel')}>
      <div className={s.container}>
        <ul className={s.rail}>
          {RAIL.map(({ key, cat, href, art, name, desc, oneTime }) => {
            const floor = Number(kinds?.[key]?.minPrice) || 0;
            return (
              <li key={key} style={{ '--cat': `var(--cat-${cat})` }}>
                <Link href={href} className={`${s.railItem} ${s.railItemColor}`}>
                  <span className={s.railHead}>
                    <span className={s.railArt}><Art name={art} size={52} eager /></span>
                    <span className={s.railName}>{t(name)}</span>
                    <ArrowRight size={16} className={s.railArrow} aria-hidden="true" />
                  </span>
                  <span className={s.railDesc}>{t(desc)}</span>
                  {floor > 0 && (
                    <span className={s.railPrice}>
                      {t('priceFrom')} <b>Rp {compactRp(floor)}</b>{oneTime ? ` · ${t('oneTime')}` : t('perMonth')}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className={s.railMore}>
          <Link href="/auth/register?role=seller">{t('qSell')} <ArrowRight size={14} aria-hidden="true" /></Link>
          <Link href="/docs">{t('qHelp')} <ArrowRight size={14} aria-hidden="true" /></Link>
        </p>
      </div>
    </nav>
  );
}

/**
 * Where the servers are: the feed's per-country facet (every line, same counts the
 * marketplace shows under ?location=). Labels arrive localized from the server so the
 * client render can't disagree with SSR.
 */
function LocationIndex({ locations, total }) {
  const t = useTranslations('homeV2');
  const locale = useLocale();
  if (!locations.length) return null;
  const fmt = (n) => new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US').format(n);
  // each row: the map legend's region colour + a bar for the country's share (log scale,
  // so 1 product still shows next to 200)
  const max = Math.max(...locations.map((l) => l.count));
  const share = (n) => Math.max(6, Math.round((100 * Math.log(1 + n)) / Math.log(1 + max)));
  return (
    <section className={s.locs}>
      <div className={s.container}>
        {/* the hexagon islands (one data centre each, joined by light) beside the heading */}
        <div className={s.locsHeadArt}>
          <div className={s.locsHead}>
            <h2 className={s.h2}>
              {total ? t('locsTitle', { products: fmt(total), countries: locations.length }) : t('locsTitlePlain', { countries: locations.length })}
            </h2>
            <p className={s.lead}>{t('locsSub')}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/illus-islands.webp" width={1040} height={671} alt="" aria-hidden="true" loading="lazy" decoding="async" className={s.locsIllus} />
        </div>
        <ul className={s.locList}>
          {locations.map((l) => (
            <li key={l.name} style={{ '--reg': `var(--reg-${regionOf(l.name) || 'af'})`, '--share': `${share(l.count)}%` }}>
              <Link href={`/marketplace?location=${encodeURIComponent(l.name)}`} className={`${s.locItem} ${s.locItemColor}`}
                >
                <i className={s.locHex} aria-hidden="true" />
                <Flag location={l.name} size={18} />
                <span className={s.locName}>{l.label || l.name}</span>
                <span className={s.locCount}>{fmt(l.count)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const KIND_CAT = { vps: 'vps', bare: 'bare', proxy: 'proxy' };

function ProductMarquee({ products }) {
  const t = useTranslations('homeV2');
  const items = products.slice(0, 12);
  if (!items.length) return null;
  // Two copies make the loop seamless; the copy is hidden from assistive tech and the tab order.
  const loop = [...items, ...items];
  return (
    <section className={s.marqueeBand} aria-label={t('marqueeLabel')}>
      <div className={s.marquee}>
        <div className={s.marqueeTrack}>
          {loop.map((p, i) => {
            const dup = i >= items.length;
            const k = KIND[p.kind] || KIND.vps;
            return (
              <Link key={`${p.id}-${i}`} href={productHref(p)} className={`${s.mini} ${s.miniCalm}`} tabIndex={dup ? -1 : undefined} aria-hidden={dup || undefined}>
                <span className={s.miniArt} style={{ '--cat': `var(--cat-${KIND_CAT[p.kind] || 'vps'})` }}>
                  <Art name={k.art} size={30} />
                </span>
                <span className={s.miniBody}>
                  <span className={s.miniName}>{p.name}</span>
                  <span className={s.miniMeta}><Flag location={p.location} size={14} /><span>{p.location}</span></span>
                </span>
                <Price p={p} t={t} size="sm" />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const TABS = [
  { key: 'all', label: 'tabAll' },
  { key: 'vps', label: 'tabVps' },
  { key: 'bare', label: 'tabBare' },
  { key: 'proxy', label: 'tabProxy' },
];

// Cards per tab. Phones fold the grid after PHONE_CARDS until "show all" — the folded
// cards stay in the HTML, so every product link is still crawlable.
const GRID_CARDS = 32;
const PHONE_CARDS = 8;

function ProductCards({ products, config, folded = false, mobile = false, dark = false, uniformCards = false }) {
  const t = useTranslations('homeV2');
  const sd = useTranslations('siteDesign');
  const now = useDealEndNow(products.map(product => product.deal));
  const studio = config.template === 'studio';
  const desktopColumns = Number.isInteger(config.desktopColumns) && config.desktopColumns >= 1 && config.desktopColumns <= 6 ? config.desktopColumns : 'auto';
  const fixedColumns = studio && desktopColumns !== 'auto';
  return (hasRepositoryCards(config) ? <RepositoryCatalog items={products.map(p => ({ kind: 'home', data: p, href: productHref(p), price: priceInfo(p) }))} config={config} folded={folded} surface={mobile ? 'mobile' : 'desktop'} uniformCards={uniformCards} /> : <div className={`${studio ? ds.cards : s.cards} ${folded ? s.cardsFolded : ''} ${hasMobileCards(config) ? 'nodekpt-desktop-catalog' : ''}`}
            data-desktop-grid={studio ? true : undefined} data-desktop-columns={studio ? desktopColumns : undefined}
            role={fixedColumns ? 'region' : undefined} tabIndex={fixedColumns ? 0 : undefined} aria-label={fixedColumns ? sd('desktopGridLabel') : undefined}>
            {products.map((p, index) => {
              const k = KIND[p.kind] || KIND.vps;
              const href = productHref(p);
              const stock = stockInfo(p);
              const plans = p._count?.variants || (Array.isArray(p.variants) ? p.variants.length : 0);
              if (studio) return <DesignCard key={`${p.kind}-${p.id}`} p={p} config={config} href={href} eager={index < 4}
                promo={mobile ? <RepositoryPromo product={mobileProduct({ kind: 'home', data: p, href, price: priceInfo(p) }, config, now)} style={config.discountStyle} compact dark={dark} /> : undefined}
                price={<Price p={p} t={t} />} spec={specLine(p)}
                location={<span><Flag location={p.location} /><span>{p.location}</span></span>}
                stock={stock && <span className={`${s.chip} ${s[`chip_${stock.tone}`]}`}>{t(stock.key, { n: stock.n })}</span>}
                extras={<>{p.deal && <DealBadge deal={p.deal} />}{plans > 1 && <span className={s.chip}>{t('plans', { n: plans })}</span>}
                  {config.showSold && p.soldTotal > 0 && <span className={s.chip}>{t('sold', { n: p.soldTotal })}</span>}</>} />;
              return (
                <article key={`${p.kind}-${p.id}`} className={s.card}>
                  <div className={s.cardTop}>
                    <span className={`${s.kindBadge} ${s[`tone_${k.tone}`]}`}><k.Icon size={14} /> {t(k.label)}</span>
                    <span className={s.cardLoc}><Flag location={p.location} /><span>{p.location}</span></span>
                  </div>
                  <h3 className={s.cardName}><Link href={href}>{p.name}</Link></h3>
                  <p className={s.cardSpec}>{specLine(p)}</p>
                  <div className={s.chips}>
                    {p.deal && <DealBadge deal={p.deal} />}
                    {stock && <span className={`${s.chip} ${s[`chip_${stock.tone}`]}`}>{t(stock.key, { n: stock.n })}</span>}
                    {plans > 1 && <span className={s.chip}>{t('plans', { n: plans })}</span>}
                    {p.soldTotal > 0 && <span className={s.chip}>{t('sold', { n: p.soldTotal })}</span>}
                  </div>
                  <div className={s.cardFoot}>
                    <Price p={p} t={t} />
                    <Link href={href} className={s.orderBtn} aria-label={`${t('order')}: ${p.name}`}>{t('order')}</Link>
                  </div>
                </article>
              );
            })}
          </div>);
}

function Products({ products, mobileCatalog, heroFilter, onHeroFilterChange, desktopPreviewCount = GRID_CARDS }) {
  const t = useTranslations('homeV2');
  const config = useSiteDesign();
  const studio = config.template === 'studio';
  const desktopColumns = Number.isInteger(config.desktopColumns) && config.desktopColumns >= 1 && config.desktopColumns <= 6 ? config.desktopColumns : 'auto';
  const fixedColumns = studio && desktopColumns !== 'auto';
  const { mobileConfig, dark, setTheme } = useMobileStorefront(config);
  const [tab, setTab] = useState('all');
  const [open, setOpen] = useState(false);
  const counts = useMemo(() => products.reduce((m, p) => ({ ...m, [p.kind]: (m[p.kind] || 0) + 1 }), {}), [products]);
  const activeTab = heroFilter?.category || tab;
  const mobileSelection = useMemo(() => selectMobileProducts(config.mobileProductSource === 'selected' ? mobileCatalog || [] : products, config), [products, mobileCatalog, config]);
  const mobileKinds = new Set(mobileSelection.map(product => product.kind));
  const mobileActiveTab = activeTab === 'all' || mobileKinds.has(activeTab) ? activeTab : 'all';
  const mobileList = useMemo(() => mobileSelection.filter(p => {
    if (mobileActiveTab !== 'all' && p.kind !== mobileActiveTab) return false;
    if (heroFilter?.location && heroFilter.location !== 'all' && countryCodeFromLocation(p.location)?.toUpperCase() !== heroFilter.location) return false;
    return !heroFilter?.search || `${p.name} ${p.location}`.toLowerCase().includes(heroFilter.search.toLowerCase());
  }).slice(0, GRID_CARDS), [mobileSelection, mobileActiveTab, heroFilter]);
  const list = useMemo(() => products.filter(p => {
    if (activeTab !== 'all' && p.kind !== activeTab) return false;
    if (heroFilter?.location && heroFilter.location !== 'all' && countryCodeFromLocation(p.location)?.toUpperCase() !== heroFilter.location) return false;
    return !heroFilter?.search || `${p.name} ${p.location}`.toLowerCase().includes(heroFilter.search.toLowerCase());
  }).slice(0, desktopPreviewCount), [products, activeTab, heroFilter, desktopPreviewCount]);
  return (
    <section className={`${s.section} ${s.productsSection} ${hasMobileStorefront(config) ? ds.mobileProducts : ''}`} data-mobile-storefront={hasMobileStorefront(config) ? (dark ? 'dark' : 'light') : undefined} id="products">
      <div className={`${s.container} ${fixedColumns ? ds.desktopProducts : ''}`} data-home-catalog-container>
        {hasMobileStorefront(config) && <MobileStorefront dark={dark} setTheme={setTheme} category={mobileActiveTab} showHeader={usesCompactMobileHeader(config)}
          categories={TABS.filter(x => x.key === 'all' || mobileKinds.has(x.key)).map(x => ({ id: x.key, label: x.key === 'vps' ? 'Cloud VPS' : x.key === 'bare' ? 'Bare Metal' : t(x.label) }))}
          onCategoryChange={key => { setTab(key); onHeroFilterChange?.({ category: null }); setOpen(false); }} />}
        {/* phones hide this header (the heading stays for screen readers) so the products come first */}
        <h2 className={s.mobileCatalogHeading}>{t('productsTitle')}</h2>
        <div className={`${s.sectionHead} ${s.productsHead}`} data-mobile-desktop-only>
          <div>
            <h2 className={s.h2}>{t('productsTitle')}</h2>
            <p className={s.lead}>{t('productsSub')}</p>
          </div>
          <Link href="/marketplace" className={s.seeAll}>{t('productsAll')} <ArrowRight size={16} /></Link>
        </div>

        <div className={s.tabs} role="tablist" data-mobile-desktop-only>
          {TABS.filter((x) => x.key === 'all' || counts[x.key]).map((x) => (
            <button key={x.key} type="button" role="tab" aria-selected={activeTab === x.key}
              className={`${s.tab} ${activeTab === x.key ? s.tabOn : ''}`} onClick={() => { setTab(x.key); onHeroFilterChange?.({ category: null }); setOpen(false); }}>
              {t(x.label)}
            </button>
          ))}
        </div>

        {studio && <MobileProductBrowser
          key={JSON.stringify([mobileActiveTab, heroFilter?.location, heroFilter?.search, config.mobileProductCount, config.mobileMoreStyle, config.mobileCardStyle, config.mobileProductSource, config.mobileProductCategories, config.mobileProductKeys])}
          products={mobileList} config={mobileConfig} catalogFailed={config.mobileProductSource === 'selected' && mobileCatalog == null}
          catalogItem={p => ({ kind: 'home', data: p, href: productHref(p), price: priceInfo(p) })}
          renderProducts={(items, presentationConfig) => <ProductCards products={items} config={presentationConfig} mobile dark={dark} />}
          moreHref={({ vps: '/marketplace?cat=vps', bare: '/marketplace/bare-metal', proxy: '/marketplace/proxy' })[mobileActiveTab] || '/marketplace'} />}
        {list.length === 0 ? (
          <div className={studio ? s.desktopProductList : undefined}>
          <p className={s.empty}>{t('empty')}</p>
          </div>
        ) : (
            <div className={studio ? s.desktopProductList : undefined}>
              <ProductCards products={list} config={config} folded={!open} uniformCards={desktopPreviewCount === 8} />
            </div>
        )}
        {!studio && !open && list.length > PHONE_CARDS && (
          <button type="button" className={s.moreBtn} onClick={() => setOpen(true)}>
            {t('showAllProducts', { n: list.length })} <ChevronDown size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * "Why NodeKPT": the six benefits as a two-column matrix (no card boxes), each
 * illustration standing on a pointy-top hexagon from the logo, tinted along the
 * logo's blue → cyan → teal → green run.
 */
function Benefits({ stats }) {
  const t = useTranslations('homeV2');
  return (
    <section className={`${s.section} ${s.sectionSoft}`}>
      <div className={`${s.container} ${s.bxGrid}`}>
        <div className={s.bxHead}>
          <h2 className={s.h2}>{t('benefitsTitle')}</h2>
          <svg className={s.bxMark} viewBox="-60 -52 120 104" aria-hidden="true">
            {[[0, 0], ...RING1].map(([q, rr], i) => {
              const x = 22 * Math.sqrt(3) * (q + rr / 2), y = 22 * 1.5 * rr;
              return <polygon key={i} points={hexPoints(x, y, 20)} style={{ fill: `var(--hexg-${(i % 6) + 1})`, opacity: i ? 0.28 + i * 0.1 : 1 }} />;
            })}
          </svg>
        </div>
        <ul className={s.bxList}>
          {BENEFITS.map(({ key, art }, i) => (
            <li key={key} style={{ '--hx': `var(--hexg-${i + 1})`, '--hx2': `var(--hexg-${((i + 1) % 6) + 1})` }}>
              <span className={s.bxArt}><Art name={art} size={76} /></span>
              <h3 className={s.h3}>{key !== 'b4' ? t(`${key}Title`) : (stats.locations ? t('b4Title', { n: stats.locations }) : t('statLocations'))}</h3>
              <p className={s.body}>{t(`${key}Desc`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * "How to order": the four steps as lit hexagon nodes joined by one
 * line — the same network language as the hero map — on a deep blue → teal band.
 * Plain ordered list, so the steps stay real text for readers and search engines.
 */
function Steps() {
  const t = useTranslations('homeV2');
  return (
    <section className={s.snet}>
      <div className={s.container}>
        <div className={s.centerHead}>
          <h2 className={`${s.h2} ${s.snetTitle}`}>{t('stepsTitle')}</h2>
          <p className={s.snetSub}>{t('stepsSub')}</p>
        </div>
        <ol className={s.snetList}>
          {STEPS.map(({ key, art }, i) => (
            <li key={key} style={{ '--sx': `var(--step-${i + 1})` }}>
              <span className={s.snetHex} aria-hidden="true"><Art name={art} size={66} /><b>{i + 1}</b></span>
              <span className={s.snetLabel}>{t(key)}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * "What will you run on it?": the use-case illustrations as die-cut
 * stickers on a laptop lid, each resting at a small tilt and straightening on hover.
 * Titles and lines are plain list text; the stickers are decoration.
 */
function UseCases() {
  const t = useTranslations('homeV2');
  return (
    <section className={s.uses}>
      <div className={s.container}>
        <div className={s.usesHead}>
          <div>
            <h2 className={s.h2}>{t('useTitle')}</h2>
            <p className={s.lead}>{t('useSub')}</p>
          </div>
          <Link href="/marketplace?cat=vps" className={s.usesCta}>{t('useCta')} <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className={s.usesLid}>
          <ul className={s.usesList}>
            {USES.map(({ key, art, tilt }) => (
              <li key={key} className={s.useItem} style={{ '--tilt': `${tilt}deg` }}>
                <Art name={art} size={104} className={s.useSticker} />
                <h3 className={s.useTitle}>{t(`${key}Title`)}</h3>
                <p className={s.useDesc}>{t(`${key}Desc`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Payments() {
  const t = useTranslations('homeV2');
  return (
    <section className={s.pay}>
      <div className={s.container}>
        <div className={s.centerHead}>
          <h2 className={s.h2}>{t('payTitle')}</h2>
          <p className={s.lead}>{t('paySub')}</p>
        </div>
        <ul className={s.payGrid}>
          {PAY_LOGOS.map((l) => (
            <li key={l.alt} className={s.payTile}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.src} alt={l.alt} style={{ height: l.h }} loading="lazy" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function SellerBand() {
  const t = useTranslations('homeV2');
  return (
    <section className={`${s.seller} ${s.sellerColor}`}>
      <div className={`${s.container} ${s.sellerGrid}`}>
        <div>
          <h2 className={s.sellerTitle}>{t('sellerTitle1')}<span>{t('sellerTitle2')}</span></h2>
          <p className={s.sellerSub}>{t('sellerSub')}</p>
          <ul className={s.sellerPoints}>
            {['sellerP1', 'sellerP2', 'sellerP3', 'sellerP4'].map((k) => (
              <li key={k}><Check size={16} strokeWidth={2.6} /> {t(k)}</li>
            ))}
          </ul>
          <div className={s.ctaRow}>
            <Link href="/auth/register?role=seller" className={s.btnMint}>{t('sellerCta')} <ArrowRight size={18} /></Link>
            <Link href="/docs/seller" className={s.btnOutlineLight}>{t('sellerMore')}</Link>
          </div>
        </div>
        <div className={s.sellerNetWrap} aria-hidden="true">
          <SellerHexCluster />
          <div className={s.rackBadge}><Server size={16} /> Proxmox · VMware</div>
        </div>
      </div>
    </section>
  );
}

// Seller band visual: the logo's hexagon grown into a honeycomb. Centre = the
// marketplace hub (logo node), first ring = seller nodes already on it (one colour
// each, a spoke to the hub), outer ring = room for more — dashed "+" slots invite
// the next seller. Pure decoration (aria-hidden on the wrapper).
const CLUSTER_R = 30;
const RING1 = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const RING2 = [[2, 0], [2, -1], [2, -2], [1, -2], [0, -2], [-1, -1], [-2, 0], [-2, 1], [-2, 2], [-1, 2], [0, 2], [1, 1]];
const OPEN_SLOTS = new Set([1, 5, 9]);
const axial = ([q, r]) => [CLUSTER_R * Math.sqrt(3) * (q + r / 2), CLUSTER_R * 1.5 * r];

function SellerHexCluster() {
  const r = CLUSTER_R * 0.92;
  return (
    <svg className={s.sellerNet} viewBox="-150 -125 300 250">
      <defs>
        <linearGradient id="sellerHubGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--net-g1)' }} />
          <stop offset="1" style={{ stopColor: 'var(--net-g3)' }} />
        </linearGradient>
      </defs>
      {RING2.map((c, i) => {
        const [x, y] = axial(c);
        return OPEN_SLOTS.has(i) ? (
          <g key={`o${i}`} className={s.sellerSlot}>
            <polygon points={hexPoints(x, y, r)} />
            <path d={`M${x - 6},${y}H${x + 6}M${x},${y - 6}V${y + 6}`} />
          </g>
        ) : <polygon key={`o${i}`} className={s.sellerFaint} points={hexPoints(x, y, r)} />;
      })}
      {RING1.map((c) => {
        const [x, y] = axial(c);
        return <line key={`l${c}`} className={s.sellerSpoke} x1="0" y1="0" x2={x} y2={y} />;
      })}
      {RING1.map((c, i) => {
        const [x, y] = axial(c);
        return (
          <g key={`n${c}`} style={{ '--sn': `var(--seller-${i + 1})` }}>
            <polygon className={s.sellerNode} points={hexPoints(x, y, r)} />
            <circle className={s.sellerNodeDot} cx={x} cy={y} r="4.5" />
          </g>
        );
      })}
      <polygon points={hexPoints(0, 0, r)} fill="url(#sellerHubGrad)" />
      <circle className={s.sellerHubRing} cx="0" cy="0" r="9" />
      <circle className={s.sellerHubDot} cx="0" cy="0" r="4" />
    </svg>
  );
}

function Faq() {
  const t = useTranslations('homeV2');
  return (
    <section className={s.section}>
      <div className={s.containerNarrow}>
        <div className={s.centerHead}>
          <h2 className={s.h2}>{t('faqTitle')}</h2>
        </div>
        <div className={s.faq}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <details key={n} className={s.faqItem}>
              <summary className={s.faqQ}>{t(`faq${n}q`)}<ChevronDown size={18} className={s.faqChevron} /></summary>
              <p className={s.faqA}>{t(`faq${n}a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Under the FAQ: where to go when the answer isn't there — the help
 * center and the contact page; signed-in customers can also open a ticket. The support
 * illustration steps out over the card's top edge.
 */
function HelpBanner() {
  const t = useTranslations('homeV2');
  return (
    <section className={s.helpWrap} aria-label={t('helpTitle')}>
      <div className={s.container}>
        <div className={s.help}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/illus-support.webp" width={640} height={552} alt="" aria-hidden="true" loading="lazy" decoding="async" className={s.helpArt} />
          <div className={s.helpBody}>
            <h2 className={s.helpTitle}>{t('helpTitle')}</h2>
            <p className={s.helpText}>{t('helpBody')}</p>
            <div className={s.helpCtas}>
              <Link href="/docs" className={s.btnV3Primary}>{t('helpDocs')} <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href="/contact" className={s.btnV3Ghost}>{t('helpContact')}</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer({ hideLinks }) {
  const config = useSiteDesign();
  const t = useTranslations('homeV2');
  const tFooter = useTranslations('footer');
  const branding = useBranding();
  const locale = useLocale();
  const columns = getFooterColumns(branding, locale, { hide: hideLinks });
  const contact = getContact(branding);
  const social = getSocial(branding);
  // CMS pages flagged "show in footer" — same source as the live footer.
  const [cmsPages, setCmsPages] = useState([]);
  useEffect(() => {
    api.get('/api/pages/footer').then((d) => setCmsPages(d.pages || [])).catch(() => {});
  }, []);
  if (config.template === 'studio' && FOOTER_STYLES.includes(config.footerStyle)) return <RepositoryFooter config={config} branding={branding} columns={columns} contact={contact} social={social} cmsPages={cmsPages} />;
  return (
    <footer className={s.footer}>
      <div className={`${s.container} ${s.footerGrid}`}>
        <div className={s.footerBrand}>
          <Link href="/" className={s.footerLogo}><BrandLogo /></Link>
          <p>{getFooterDesc(branding, locale)}</p>
          {social.length > 0 && (
            <div className={s.footerSocial}>
              {social.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer">{x.label}</a>)}
            </div>
          )}
        </div>
        {columns.map((c) => (
          <div key={c.title} className={s.footerCol}>
            <h2>{c.title}</h2>
            {c.links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
          </div>
        ))}
        {cmsPages.length > 0 && (
          <div className={s.footerCol}>
            <h2>{tFooter('pages')}</h2>
            {cmsPages.map((p) => <Link key={p.slug} href={`/p/${p.slug}`}>{p.title}</Link>)}
          </div>
        )}
        <div className={s.footerCol}>
          <h2>{t('footerContact')}</h2>
          {contact.email && <a href={`mailto:${contact.email}`}><Mail size={14} /> {contact.email}</a>}
          {contact.phone && <a href={telHref(contact.phone)}><Phone size={14} /> {contact.phone}</a>}
          {contact.address && <span className={s.footerAddr}><MapPin size={14} /> {contact.address}</span>}
        </div>
      </div>
      <div className={s.footerBottom}>
        <div className={`${s.container} ${s.footerBottomRow}`}>
          <span>{getCopyright(branding)}</span>
          <ul className={s.footerPay} aria-label={t('footerPay')}>
            {PAY_LOGOS.slice(0, 6).map((l) => (
              <li key={l.alt}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.src} alt={l.alt} style={{ height: Math.round(l.h * 0.8) }} loading="lazy" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}

/**
 * `kinds` (cheapest orderable price per line) and `locations` (products per country,
 * labels already localized) are the marketplace feed facets, fetched by app/page.js.
 */
function HomeContent({ products = [], mobileCatalog = null, stats = {}, hideLinks = [], kinds = null, locations = [] }) {
  const auth = useSoftAuth();
  const config = useSiteDesign();
  const tStorefront = useTranslations('homeStorefront');
  const [heroFilter, setHeroFilter] = useState(null);
  const filterHero = patch => setHeroFilter(previous => ({ ...previous, ...patch }));
  const storefront = config.template === 'studio' && config.heroModel === 'classic_ryusan';
  if (config.template === 'studio') return <DesignScope>
    <div className={`${s.page} ${s.pageColor} ${ds.homeRoot} ${storefront ? storefrontStyles.page : ''}`}>
      {storefront && <a href="#main-content" className={storefrontStyles.skipLink}>{tStorefront('skipToContent')}</a>}
      <div className={usesCompactMobileHeader(config) ? ds.desktopChrome : undefined} data-home-header="classic">
        <AnnouncementBanner surface="public" />
        <Header auth={auth} hideLinks={hideLinks} storefront={storefront} className={storefront ? storefrontStyles.header : ''} />
        <div className={s.headerClear} aria-hidden="true" />
      </div>
      {showsMobileQuickMenu(config) && <QuickMenu />}
      <DesignedHome config={config} stats={stats} locations={locations} kinds={kinds} products={products} onFilterChange={filterHero} sections={{
        products: <div id="katalog-produk"><Products products={products} mobileCatalog={mobileCatalog} heroFilter={heroFilter} onHeroFilterChange={filterHero} desktopPreviewCount={storefront ? 8 : GRID_CARDS} /></div>, locations: <LocationIndex locations={locations} total={stats.products} />,
        benefits: <Benefits stats={stats} />, steps: <Steps />, uses: <UseCases />, payments: <Payments />,
        sellers: <SellerBand />, faq: <Faq />,
      }} />
      <div className={ds.desktopChrome}>{!storefront && <HelpBanner />}<Footer hideLinks={hideLinks} /></div>
    </div>
  </DesignScope>;
  return (
    <div className={`${s.page} ${s.pageColor}`}>
      <AnnouncementBanner surface="public" />
      <Header auth={auth} hideLinks={hideLinks} />
      {/* The header is fixed; on the live page the InfoTicker clears it — here this spacer does. */}
      <div className={s.headerClear} aria-hidden="true" />
      {showsMobileQuickMenu(config) && <QuickMenu />}
      {/* phones show the product grid right after the hero (CSS order, see .main) */}
      <main className={s.main}>
        <Hero stats={stats} locations={locations} />
        <CategoryRail kinds={kinds} />
        <ProductMarquee products={products} />
        <LocationIndex locations={locations} total={stats.products} />
        <Products products={products} />
        <RepositoryBelowCatalog config={config} products={products} locations={locations} stats={stats} />
        <UseCases />
        <Benefits stats={stats} />
        <Steps />
        <Payments />
        <SellerBand />
        <Faq />
        <HelpBanner />
      </main>
      <Footer hideLinks={hideLinks} />
    </div>
  );
}

export default function HomeV2(props) {
  return <HomePageScale><HomeContent {...props} /></HomePageScale>;
}
