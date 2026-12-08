'use client';

import { useState, useEffect, useRef, Fragment } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import {
  ShoppingCart, Monitor, Link2, CreditCard, Shield, BarChart2,
  Server, User, Package as PackageIcon, LogOut, ChevronDown, Plus,
  Mail, Phone, MapPin, Globe, Disc, LifeBuoy, Home as HomeIcon, Bell, X,
  Boxes, Layers,
  ArrowRight, Check, Store, MessageSquare,
} from 'lucide-react';
import styles from './page.module.css';
import { useBranding } from './components/BrandingContext';
import { getNav, toNavTree, getFooterDesc, getFooterColumns, getContact, getSocial, getCopyright, telHref } from './lib/siteContent';
import { clearPerUserClientState } from './lib/rememberedEmail';
import { api } from './lib/api';
import AnnouncementBanner from './components/AnnouncementBanner';
import PaymentMethodsBar from './components/PaymentMethodsBar';
import ProductConfirmModal from './components/ProductConfirmModal';
import { useCart, cartKey } from './lib/cart';
import { CYCLE_BY_ID } from './lib/billingCycle';
import ChatBell from './components/ChatBell';
import LanguageSwitcher from './components/LanguageSwitcher';
import ThemeToggle from './components/ThemeToggle';
import { PageScaleControls } from './components/design/HomePageScale';
import StorefrontNavigation from './components/home/StorefrontNavigation';
import TrustBadges from './components/TrustBadges';
import CompareToggle from './components/CompareToggle';
import WishlistToggle from './components/WishlistToggle';
import { ProductGridSkeleton } from './components/Skeleton';
import InfoTicker from './components/InfoTicker';
import QuickMenu from './components/QuickMenu';
import MobileHeroSlider from './components/MobileHeroSlider';
import AddOnsSection from './components/AddOnsSection';
import { countryNameFromLocation } from './lib/countryFlag';
import { DEMO_PACKAGES, normalizeProxy, normalizeBare, interleaveProducts, productHref } from './lib/marketplacePreview';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

// Short "5M / 3H / 2D / YESTERDAY" timestamp (Lovable style — uppercased at
// render time via CSS).
function timeAgoShort(date, t, locale) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return t('justNow');
  const m = Math.floor(s / 60);
  if (m < 60) return t('minutesAgo', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('hoursAgo', { n: h });
  const d = Math.floor(h / 24);
  if (d === 1) return t('yesterday');
  if (d < 7) return t('daysAgo', { n: d });
  return new Date(date).toLocaleDateString(locale === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short' });
}

// Exported (with Header + useSoftAuth) for HomeV2 — the public homepage since 2026-10-04.
export function BrandLogo() {
  const branding = useBranding();
  const logoUrl = branding?.['branding.logoUrl'];
  const siteName = branding?.['branding.siteName'] || 'NodeKPT';
  const fullLogoUrl = logoUrl
    ? (logoUrl.startsWith('http') ? logoUrl : `${API_BASE}${logoUrl}`)
    : null;

  if (fullLogoUrl) {
    return <img src={fullLogoUrl} alt={siteName} className={styles.logoImg} style={{ maxWidth: '100%', width: 'auto', objectFit: 'contain' }} />;
  }

  const m = siteName.match(/^([A-Za-z]+)(.*)$/);
  const left = m ? m[1] : siteName;
  const right = m ? m[2] : '';
  return (
    <>
      <span className={styles.logoIcon}>⬡</span>
      <span className={styles.logoText}>{left}<span className={styles.logoAccent}>{right}</span></span>
    </>
  );
}

// DEMO_PACKAGES, normalizeProxy, normalizeBare, interleaveProducts, productHref
// now live in ./lib/marketplacePreview (shared with the server homepage).

function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}

function formatRAM(mb) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

// Compact rupiah: 35000 → "35rb", 1450000 → "1,45jt". Used in the new
// marketplace card so the price reads tight under the spec line.
function formatCompactRp(n) {
  if (!n) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1).replace('.', ',') + 'jt';
  if (n >= 1000) return Math.round(n / 1000) + 'rb';
  return String(n);
}

// 3-letter airport-style city code for the eyebrow on the marketplace card.
// Falls back to the first three letters uppercased so any new city renders.
const CITY_CODES = {
  jakarta: 'JAK', singapore: 'SIN', tokyo: 'TYO', frankfurt: 'FRA',
  'new york': 'NYC', london: 'LON', surabaya: 'SUB', bandung: 'BDG',
  germany: 'GER', osaka: 'OSA', seoul: 'ICN', sydney: 'SYD', dubai: 'DXB',
};
function cityCode(city) {
  if (!city) return 'GLB';
  const k = city.trim().toLowerCase();
  return CITY_CODES[k] || city.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'GLB';
}

// Spec line for the marketplace card. For variant packages (multiple plans),
// show the TOP spec — what's the most this package can give you — so buyers
// see the full ceiling at a glance instead of the "starting from" entry-level
// numbers that live on the base package row. For single-variant packages,
// just show the base row.
function variantSpecLine(pkg) {
  const variants = Array.isArray(pkg.variants) ? pkg.variants : [];
  if (variants.length > 0) {
    const top = variants.reduce(
      (best, v) => ({
        vcpu: Math.max(best.vcpu, v.vcpu || 0),
        ramMb: Math.max(best.ramMb, v.ramMb || 0),
        diskGb: Math.max(best.diskGb, v.diskGb || 0),
      }),
      { vcpu: 0, ramMb: 0, diskGb: 0 },
    );
    return `${top.vcpu} vCPU · ${formatRAM(top.ramMb)} · ${top.diskGb} GB NVMe`;
  }
  return `${pkg.vcpu || 0} vCPU · ${formatRAM(pkg.ramMb)} · ${pkg.diskGb || 0} GB NVMe`;
}

// True when this package row carries multiple variants (multi-plan product).
// The displayed price is the cheapest variant ("starting from"), so the card
// should label it accordingly.
function hasVariants(pkg) {
  return Array.isArray(pkg.variants) && pkg.variants.length > 0;
}

// Spec values for the Lovable-style image-header overlay (eyebrow + model line
// + a 3-cell mini grid). Normalises the three product kinds into one shape so
// the card markup stays flat. For variant VPS packages we surface the TOP spec
// (the ceiling) so the overlay matches variantSpecLine() in the card body.
function cardSpec(pkg) {
  if (pkg.kind === 'proxy') {
    const type = pkg.proxyType || 'Residential';
    return {
      eyebrow: 'PROXY',
      model: `${type} Proxy`,
      cores: `${pkg.proxyIps || '—'} IP`,
      ram: type,
      storage: 'Auto-delivery',
    };
  }
  if (pkg.kind === 'bare') {
    return {
      eyebrow: 'CPU',
      model: pkg.name,
      cores: `${pkg.vcpu || '—'} Core${pkg.cpuThreads ? ` · ${pkg.cpuThreads} Thread` : ''}`,
      ram: formatRAM(pkg.ramMb),
      storage: `${pkg.diskGb || 0} GB ${pkg.driveType || 'SSD'}`,
    };
  }
  // VPS — use the top variant spec when the package carries variants.
  const variants = Array.isArray(pkg.variants) ? pkg.variants : [];
  const top = variants.length
    ? variants.reduce(
        (b, v) => ({
          vcpu: Math.max(b.vcpu, v.vcpu || 0),
          ramMb: Math.max(b.ramMb, v.ramMb || 0),
          diskGb: Math.max(b.diskGb, v.diskGb || 0),
        }),
        { vcpu: 0, ramMb: 0, diskGb: 0 },
      )
    : { vcpu: pkg.vcpu || 0, ramMb: pkg.ramMb || 0, diskGb: pkg.diskGb || 0 };
  return {
    eyebrow: 'CPU',
    model: pkg.name,
    cores: `${top.vcpu} vCPU`,
    ram: formatRAM(top.ramMb),
    storage: `${top.diskGb} GB NVMe`,
  };
}



// Tier-based accent palette for the marketplace cards. The mapping uses vCPU
// as a proxy for "size" — bigger packages get bolder / warmer colors so the
// grid reads as a ladder of options instead of one undifferentiated wall of
// teal. Featured (MOST POPULAR) cards always use the brand teal regardless,
// so the featured card still stands out visually as the headline choice.
// Single accent used by every marketplace card (icon box gradient + pills bg
// + Deploy button). Blue chosen per design pass so the grid reads as one
// consistent product family instead of a tier-coloured ladder.
const CARD_ACCENT = { name: 'card', color: '#2563eb', dark: '#1d4ed8', bg: 'rgba(37,99,235,0.08)', soft: 'rgba(37,99,235,0.22)' };

const BRAND_TIER = { name: 'brand',   color: 'var(--accent-primary)', dark: 'var(--accent-primary-dark)', bg: 'rgba(13,148,136,0.08)', soft: 'rgba(13,148,136,0.22)' };
// Fixed accents for the non-VPS card kinds: proxy = pink ("rotating IPs"
// connotation), bare metal = slate (industrial/dedicated).
const PROXY_TIER = { name: 'proxy', color: '#db2777', dark: '#9d174d', bg: 'rgba(219,39,119,0.08)',  soft: 'rgba(219,39,119,0.22)' };
const BARE_TIER  = { name: 'bare',  color: 'var(--text-secondary)', dark: '#1e293b', bg: 'rgba(71,85,105,0.08)',   soft: 'rgba(71,85,105,0.22)' };
function tierAccent(vcpu) {
  const cpu = Number(vcpu) || 0;
  if (cpu >= 9) return { name: 'elite',   color: '#7c3aed', dark: '#6d28d9', bg: 'rgba(124,58,237,0.08)', soft: 'rgba(124,58,237,0.22)' };
  if (cpu >= 5) return { name: 'pro',     color: '#d97706', dark: '#b45309', bg: 'rgba(217,119,6,0.08)',  soft: 'rgba(217,119,6,0.22)' };
  if (cpu >= 3) return { name: 'std',     color: '#2563eb', dark: '#1d4ed8', bg: 'rgba(37,99,235,0.08)',  soft: 'rgba(37,99,235,0.22)' };
  return                      { name: 'starter', color: 'var(--accent-primary)', dark: 'var(--accent-primary-dark)', bg: 'rgba(13,148,136,0.08)', soft: 'rgba(13,148,136,0.22)' };
}

const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);

// Role → landing dashboard path.
function dashboardPath(role) {
  // Sellers land in the Client Area by default; the Seller Centre is reached
  // via the header context switch (Shopee-style "everyone is a buyer first").
  if (role === 'ADMIN') return '/admin';
  return '/buyer';
}

// Soft auth check for the public landing page. Uses a raw fetch (NOT the api
// helper) on purpose: the api helper force-redirects to /auth/login on a 401,
// which would kick guests off the public homepage. Here a 401 simply means
// "not logged in" and we render the guest header.
export function useSoftAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/auth/me`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (active) setUser(d?.user || null); })
      .catch(() => { /* network error → treat as guest */ })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return { user, loading };
}

// Role → "my orders" path. Sellers see incoming orders, buyers see purchases.
function ordersPath(role) {
  if (role === 'SELLER') return '/seller/orders';
  if (role === 'ADMIN') return '/admin';
  return '/buyer/orders';
}

async function doLogout() {
  try {
    const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: 'POST', credentials: 'include',
      headers: csrf ? { 'X-CSRF-Token': csrf } : {},
    });
  } catch { /* ignore */ }
  if (typeof window !== 'undefined') {
    // Was `sessionStorage.removeItem('_csrf')` only. The public header is where a visitor on a shared
    // machine is most likely to log out, and it was the weakest of the four logout paths — it left the
    // cart, wishlist, browsing history and dismissal flags behind for the next person.
    clearPerUserClientState();
    window.location.href = '/';
  }
}

// Header profile menu — icon + name, reveals a dropdown on hover (and on
// click, for touch). Items route by role.
function ProfileMenu({ user, openUpward = false }) {
  const tNav = useTranslations('nav');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);

  // Hover-to-open works only on devices with a real mouse — matchMedia must
  // run client-side after mount to dodge SSR/hydration mismatches AND to
  // sidestep the old "synthesized mouseenter on first tap" bug that mobile
  // browsers fire (which used to swallow the next tap on the hamburger).
  const [hoverable, setHoverable] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setHoverable(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);
  function hoverOpen() {
    if (!hoverable) return;
    clearTimeout(closeTimer.current);
    // Tiny delay so a cursor passing OVER the avatar doesn't accidentally pop
    // the menu when it was on its way somewhere else.
    openTimer.current = setTimeout(() => setOpen(true), 120);
  }
  function hoverClose() {
    if (!hoverable) return;
    clearTimeout(openTimer.current);
    // Generous close delay so the cursor can travel from the avatar INTO the
    // dropdown without it disappearing mid-traverse.
    closeTimer.current = setTimeout(() => setOpen(false), 400);
  }
  useEffect(() => () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  }, []);

  // Close on click outside (covers both the click-to-open path and any case
  // where focus moves elsewhere while the dropdown is up).
  useEffect(() => {
    if (!open) return undefined;
    function onDown(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  const firstName = user.name?.split(' ')[0] || 'Akun';
  // Initials for the avatar circle (Lovable style) when there's no photo.
  const initials = (user.name || firstName)
    .split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'A';
  // Deterministic per-user avatar colour (Lovable style — colourful circles).
  const AVATAR_PALETTE = ['var(--accent-primary)', '#ef4444', '#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ec4899', '#6366f1'];
  const seed = String(user.name || user.email || user.id || 'A');
  let hashN = 0;
  for (let i = 0; i < seed.length; i++) hashN = (hashN * 31 + seed.charCodeAt(i)) >>> 0;
  const avatarBg = AVATAR_PALETTE[hashN % AVATAR_PALETTE.length];
  const avatar = user.avatarUrl
    ? (user.avatarUrl.startsWith('http') ? user.avatarUrl : `${API_BASE}${user.avatarUrl}`)
    : null;

  const item = {
    display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
    fontSize: 14, color: 'var(--text-primary, #0f172a)', textDecoration: 'none',
    cursor: 'pointer', whiteSpace: 'nowrap', background: 'transparent', border: 'none', width: '100%', textAlign: 'left',
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}
      onMouseEnter={hoverOpen}
      onMouseLeave={hoverClose}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
          background: 'var(--bg-card)', border: '1px solid var(--text-tertiary)', borderRadius: 999,
          padding: '4px 12px 4px 4px',
          // Stronger, more defined shadow so the solid-white pill stands out
          // clearly against the translucent/blurred mobile header background.
          boxShadow: '0 2px 4px rgba(15,23,42,0.08), 0 10px 24px -10px rgba(15,23,42,0.35), inset 0 0 0 1px rgba(255,255,255,0.9)',
          touchAction: 'manipulation',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <span style={{
          width: 30, height: 30, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
          background: avatarBg, color: 'var(--text-inverse)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {avatar
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={avatar} alt={firstName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.3px' }}>{initials}</span>}
        </span>
        <span className={styles.profileName} style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {firstName}
        </span>
        <ChevronDown size={15} color="#64748b" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>

      {open && (
        <div style={{
          position: 'absolute',
          // Open upward when the trigger sits at the bottom of the viewport
          // (mobile bottom bar) so the dropdown doesn't disappear off-screen.
          ...(openUpward
            ? { bottom: 'calc(100% + 8px)', top: 'auto' }
            : { top: 'calc(100% + 8px)' }),
          right: 0, minWidth: 210,
          background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12,
          boxShadow: '0 12px 32px rgba(15,23,42,0.16)', padding: 6, zIndex: 100,
        }}>
          <div style={{ padding: '8px 14px 10px', borderBottom: '1px solid var(--bg-secondary)', marginBottom: 4 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{user.name || firstName}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
          </div>
          <Link href={dashboardPath(user.role)} style={item}><Server size={16} color="#0d9488" /> {tNav('dashboard')}</Link>
          <Link href={ordersPath(user.role)} style={item}><PackageIcon size={16} color="#0d9488" /> {tNav('myOrders')}</Link>
          <Link href={`${dashboardPath(user.role)}/profile`} style={item}><User size={16} color="#0d9488" /> {tNav('myProfile')}</Link>
          <div style={{ height: 1, background: 'var(--bg-secondary)', margin: '4px 0' }} />
          <button type="button" onClick={doLogout} style={{ ...item, color: 'var(--tw-red-600)' }}>
            <LogOut size={16} /> {tNav('logout')}
          </button>
        </div>
      )}
    </div>
  );
}

// Header cart button — shopping-cart icon with a live item-count badge.
function CartButton() {
  const { count } = useCart();
  return (
    <Link href="/cart" aria-label="Keranjang" style={{
      // Naked icon — matches the chat glyph alongside it.
      position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 40, height: 40, borderRadius: 10, border: 'none', background: 'transparent', color: 'var(--text-primary)',
    }}>
      <ShoppingCart size={19} strokeWidth={1.8} />
      {count > 0 && (
        <span style={{
          position: 'absolute', top: -6, right: -6, minWidth: 18, height: 18, padding: '0 5px',
          borderRadius: 999, background: 'var(--accent-primary)', color: 'var(--text-inverse)', fontSize: 11, fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>{count}</span>
      )}
    </Link>
  );
}

// ============================================================================
// Header Component
// ============================================================================
export function Header({ auth, hideLinks, className = '', storefront = false }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const branding = useBranding();
  const locale = useLocale();
  const navItems = getNav(branding, locale, { hide: hideLinks });
  const navTree = toNavTree(navItems);
  // Track which mobile nav parent groups are expanded. Defaults to none open —
  // tapping the parent row toggles. Items without children ignore this.
  const [mobileOpenIdx, setMobileOpenIdx] = useState(-1);
  const tH = useTranslations('header');
  const tHc = useTranslations('homeClient');

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 20);
    }
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Body scroll lock + close-on-resize behaviours. When the panel is open on
  // mobile, freezing scroll prevents the page behind from drifting; widening
  // the viewport past the breakpoint snaps the panel closed so a guest who
  // rotates from portrait to landscape doesn't see a frozen overlay.
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onResize = () => { if (window.innerWidth > 768) setMenuOpen(false); };
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  const close = () => setMenuOpen(false);

  return (
    <header className={`${styles.header} ${scrolled ? styles.headerScrolled : ''} ${className}`}>
      <div className={`container ${styles.headerInner}`}>
        <Link href="/" className={styles.logo} onClick={close}>
          <BrandLogo />
        </Link>

        {/* Primary nav — centred in the main row to match the single-row
            Lovable header (categories previously lived in a second sub-bar). */}
        <nav className={styles.headerNav} aria-label="Primary">
          {storefront ? <StorefrontNavigation items={navTree} /> : navTree.map((it) => (
            it.children && it.children.length ? (
              <div key={it.href + it.label} className="navHasSub" style={{ position: 'relative' }}>
                <Link href={it.href} className={styles.subNavLink} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {it.label}<ChevronDown size={13} />
                </Link>
                <div className="navSub">
                  {it.children.map((c) => (
                    <Link key={c.href + c.label} href={c.href} className="navSubLink">{c.label}</Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link key={it.href + it.label} href={it.href} className={styles.subNavLink}>{it.label}</Link>
            )
          ))}
        </nav>

        <div className={styles.headerActions}>
          <PageScaleControls />
          {/* Notifications bell — grouped with the message icon (Lovable header). */}
          {!auth.loading && auth.user && <NotifPopup auth={auth} variant="header" />}
          {/* Reserve space for the chat icon during auth load so the row doesn't
              reflow when the icons paint. Same 36px square as the real ChatBell. */}
          {auth.loading
            ? <div style={{ width: 36, height: 36 }} aria-hidden="true" />
            : auth.user && <ChatBell user={auth.user} />}
          <CartPopup variant="header" />
          {auth.loading
            ? (
              // Match the rendered width of the Login + Daftar buttons
              // (~190px combined). Invisible block, real elements once auth
              // resolves — no further reflow.
              <div style={{ width: 190, height: 36 }} aria-hidden="true" />
            )
            : auth.user ? (
              <ProfileMenu user={auth.user} />
            ) : (
              <>
                <Link href="/auth/login" className="btn btn-secondary btn-sm">{tH('login')}</Link>
                <Link href="/auth/register" className="btn btn-primary btn-sm">{tH('registerFree')}</Link>
              </>
            )}
          {/* Language / country switcher — far right, after the profile menu
              (Lovable-style header; search form removed). */}
          <ThemeToggle />
          <LanguageSwitcher compact />
        </div>

        {/* Mobile-only header actions — notifications + profile avatar. Cart
            lives on the floating bottom bar (Cart tile) so it's dropped here;
            primary nav lives in the Quick Menu bar below. */}
        <div className={styles.mobileQuick}>
          {!auth.loading && auth.user && <NotifPopup auth={auth} variant="header" />}
          {!auth.loading && auth.user && <ProfileMenu user={auth.user} />}
        </div>
      </div>

      {/* Category sub-bar — centred under the main row on desktop. Nav lives
          here (not in the main row) so the search bar in the row above can
          breathe. Hidden on mobile; the mobile panel still carries the links. */}
      <style>{`
        .navHasSub > .navSub {
          position: absolute; top: 100%; left: 0; min-width: 180px;
          background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 10px;
          box-shadow: 0 10px 30px rgba(15,23,42,.12); padding: 6px;
          display: none; z-index: 100;
        }
        .navHasSub:hover > .navSub { display: block; }
        .navSubLink {
          display: block; padding: 8px 12px; border-radius: 7px;
          font-size: 13.5px; color: var(--text-secondary); text-decoration: none; white-space: nowrap;
        }
        .navSubLink:hover { background: var(--tint-accent-bg); color: var(--tint-accent-fg-soft); }
      `}</style>

      {/* Mobile menu panel. Rendered outside the inline header row so the
          backdrop covers the viewport cleanly. */}
      {menuOpen && <div className={styles.mobileBackdrop} onClick={close} aria-hidden="true" />}
      <div className={`${styles.mobilePanel} ${menuOpen ? styles.mobilePanelOpen : ''}`}>
        <div className={styles.mobilePanelInner}>
          <div className={styles.mobileNavGroup}>
            {navTree.map((it, idx) => {
              const hasChildren = (it.children || []).length > 0;
              const open = mobileOpenIdx === idx;
              if (!hasChildren) {
                return (
                  <Link key={it.href + it.label} href={it.href}
                    className={styles.mobileNavLink} onClick={close}>{it.label}</Link>
                );
              }
              return (
                <Fragment key={it.href + it.label}>
                  <button type="button"
                    className={styles.mobileNavLink}
                    onClick={() => setMobileOpenIdx(open ? -1 : idx)}
                    aria-expanded={open}
                    style={{
                      width: '100%', border: 'none', background: 'transparent',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      cursor: 'pointer', textAlign: 'left', font: 'inherit',
                    }}>
                    <span>{it.label}</span>
                    <ChevronDown size={16}
                      style={{ transition: 'transform 0.2s ease', transform: open ? 'rotate(180deg)' : 'rotate(0)' }} />
                  </button>
                  {open && (
                    <>
                      {/* "All X" overview link uses the parent's own href so
                          users can still reach the category landing page. */}
                      {it.href && !it.href.startsWith('#') && (
                        <Link href={it.href} className={styles.mobileNavLink} onClick={close}
                          style={{ paddingLeft: 28, fontSize: 13.5, opacity: 0.7, fontStyle: 'italic' }}>
                          {tHc('viewAllOf', { label: it.label })}
                        </Link>
                      )}
                      {it.children.map((c) => (
                        <Link key={c.href + c.label} href={c.href}
                          className={styles.mobileNavLink} onClick={close}
                          style={{ paddingLeft: 28, fontSize: 14, opacity: 0.85 }}>
                          {c.label}
                        </Link>
                      ))}
                    </>
                  )}
                </Fragment>
              );
            })}
          </div>

          {/* Contact info — surfaced directly in the panel so a guest who
              opened the menu specifically to find support details doesn't
              need to scroll all the way to the footer. */}
          <div className={styles.mobileContact}>
            <div className={styles.mobileContactLabel}>{tH('needHelp')}</div>
            <a href="mailto:support@nodekpt.com" className={styles.mobileContactRow} onClick={close}>
              <Mail size={14} /> support@nodekpt.com
            </a>
            <a href="tel:+6287778678031" className={styles.mobileContactRow} onClick={close}>
              <Phone size={14} /> +62 877-7867-8031
            </a>
          </div>

          {/* Language switcher inside the mobile menu too. */}
          <div style={{ padding: '10px 0', borderTop: '1px solid var(--bg-secondary)', marginTop: 4 }}>
            <ThemeToggle />
            <LanguageSwitcher />
          </div>

          {!auth.loading && (
            <div className={styles.mobileAuth}>
              {auth.user ? (
                <Link href={dashboardPath(auth.user.role)} className="btn btn-primary btn-md" onClick={close}>
                  {tH('goToDashboard')}
                </Link>
              ) : (
                <>
                  <Link href="/auth/login"    className="btn btn-secondary btn-md" onClick={close}>{tH('login')}</Link>
                  <Link href="/auth/register" className="btn btn-primary btn-md"   onClick={close}>{tH('registerFree')}</Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// ============================================================================
// Hero Section — two-column layout: editorial text on the left, terminal
// mockup on the right. The old ad slider is intentionally not rendered here
// (admin CMS at /admin/hero-slides + the DB rows stay intact so we can wire it
// back into a different surface later if needed).
// ============================================================================
function HeroSection({ auth }) {
  const tHero = useTranslations('landing');

  return (
    <section className={styles.hero}>
      {/* Animated background elements */}
      <div className={styles.heroBg}>
        <div className={styles.heroOrb1}></div>
        <div className={styles.heroOrb2}></div>
        <div className={styles.heroOrb3}></div>
        <div className={styles.heroGrid}></div>
      </div>

      <div className={`container ${styles.heroContent}`}>
        <div className={styles.heroGrid2}>
          <div className={styles.heroCol}>
            {/* Phone/tablet: category image slider stands in for the headline
                and the terminal mock (both desktop-only below). */}
            <div className={styles.heroMobileSlider}>
              <MobileHeroSlider />
            </div>

            <div className={styles.heroDesktopCopy}>
              <h1 className={styles.heroTitle}>
                {tHero.rich('heroTitleRich', {
                  grad: (chunks) => <span className="gradient-text">{chunks}</span>,
                  gradAccent: (chunks) => <span className="gradient-text-accent">{chunks}</span>,
                  br: () => <br />,
                })}
              </h1>

              <p className={styles.heroSubtitle}>
                {tHero('heroSubtitleFull')}
              </p>
            </div>

            <div className={styles.heroActions}>
              {auth?.user ? (
                <Link href={dashboardPath(auth.user.role)} className="btn btn-primary btn-lg">
                  {tHero('ctaDashboard')}
                </Link>
              ) : (
                <Link href="/auth/register" className="btn btn-primary btn-lg">
                  {tHero('ctaStart')}
                </Link>
              )}
              <Link href="#marketplace" className="btn btn-secondary btn-lg">
                {tHero('ctaBrowse')}
              </Link>
            </div>

            <ul className={styles.heroBullets}>
              <li><CheckMark /> {tHero('heroBullet1')}</li>
              <li><CheckMark /> {tHero('heroBullet2')}</li>
              <li><CheckMark /> {tHero('heroBullet3')}</li>
            </ul>
          </div>

          <div className={`${styles.heroCol} ${styles.heroTermCol}`}>
            <HeroTerminalMock />
          </div>
        </div>

      </div>
    </section>
  );
}

// Tiny inline checkmark for the hero bullet list. Sized 1em so it scales with
// the surrounding text.
function CheckMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="8" cy="8" r="8" fill="var(--accent-primary)" opacity="0.12" />
      <path d="M4.5 8.2L7 10.5L11.5 5.7" stroke="var(--accent-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Centered locations strip — sits just under the hero. Hardcoded list (these
// match the publicly advertised server cities). Editorial feel: muted eyebrow
// label, names rendered in the brand sans with extra tracking for an
// "available in…" inventory vibe.
function LocationsStrip() {
  const t = useTranslations('landing');
  const cities = ['Jakarta', 'Singapore', 'Tokyo', 'Frankfurt', 'New York', 'London'];
  return (
    <section className={styles.locStrip}>
      <div className="container">
        <div className={styles.locEyebrow}>{t('locationsEyebrow')}</div>
        <ul className={styles.locList}>
          {cities.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </div>
    </section>
  );
}

// Mock deploy terminal that sits in the right column of the new hero. Visual
// only — no live data. The "latency" stat-card sits over the bottom-left
// corner to add a second focal point and break the rectangle.
function HeroTerminalMock() {
  const t = useTranslations('homeClient');
  return (
    <div className={styles.heroTerm}>
      <div className={styles.heroTermBar}>
        <span className={styles.heroTermDot} style={{ background: '#ef4444' }} />
        <span className={styles.heroTermDot} style={{ background: '#f59e0b' }} />
        <span className={styles.heroTermDot} style={{ background: '#10b981' }} />
        <span className={styles.heroTermTitle}>nodekpt — deploy.sh</span>
        <span className={styles.heroTermVersion}>v2.4</span>
      </div>
      <pre className={styles.heroTermBody}>
        <span className={styles.heroTermPrompt}>$</span> curl -s install.nodekpt.com | bash{'\n'}
        <span className={styles.heroTermArrow}>→</span> <span className={styles.heroTermMuted}>Resolving nearest node:</span> Jakarta-1{'\n'}
        <span className={styles.heroTermArrow}>→</span> <span className={styles.heroTermMuted}>Provisioning</span> 4 vCPU · 8 GB RAM · 160 GB NVMe{'\n'}
        <span className={styles.heroTermArrow}>→</span> <span className={styles.heroTermMuted}>Hardening firewall</span> · enabling SSH keys{'\n'}
        {'\n'}
        <span className={styles.heroTermOk}>[ ok ]</span> VPS ready in 42s · <span className={styles.heroTermOk}>uptime 99.97%</span>{'\n'}
        <span className={styles.heroTermOk}>[ ok ]</span> Endpoint: <span className={styles.heroTermAccent}>203.0.113.18</span>
      </pre>
      <div className={styles.heroTermLatency}>
        <div className={styles.heroTermLatencyLabel}>LATENCY</div>
        <div className={styles.heroTermLatencyValue}>12 ms</div>
        <div className={styles.heroTermLatencySub}>{t('latencyAvg')}</div>
      </div>
    </div>
  );
}

// ============================================================================
// Marketplace Preview Section
// ============================================================================
function MarketplaceSection({ auth, initialProducts, initialLocations }) {
  const [filter, setFilter] = useState('all');
  // Seeded from the SERVER (SSR) so the grid is in the initial HTML for SEO;
  // null only when the server fetch yielded nothing → client fetch fallback.
  const [packages, setPackages] = useState(initialProducts ?? null);
  const [isDemo, setIsDemo] = useState(false);
  // Confirmation modal — opens when a visitor taps a card. Lets us auth-gate
  // the order step without yanking them out of the landing page first.
  const [confirmFor, setConfirmFor] = useState(null);
  // Country tabs come from the CATALOGUE, not from the sampled cards below.
  // They used to be derived from the 16 newest packages, so most countries never
  // appeared at all — Indonesia, the biggest group, was missing entirely.
  const [countries, setCountries] = useState(initialLocations ?? []);
  // Packages for a selected country, fetched on demand. The preview feed only
  // holds a 16-card sample, so filtering it locally would show an empty grid for
  // any country that happens not to be in that sample.
  // Keyed by country so a stale result can never be shown under a new tab —
  // that also removes the need to reset it synchronously inside the effect,
  // which react-hooks/set-state-in-effect forbids.
  const [countryPkgs, setCountryPkgs] = useState({ key: null, items: null });

  useEffect(() => {
    // Server already seeded the country tabs (SSR) → skip the client refetch.
    if (initialLocations?.length) return undefined;
    let active = true;
    fetch(`${API_BASE}/api/marketplace/locations`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (active && d?.locations) setCountries(d.locations.map((l) => l.name)); })
      .catch(() => {});
    return () => { active = false; };
  }, [initialLocations]);

  // Fetch the chosen country's products. 'all' falls back to the mixed preview.
  // A country tab must show EVERY relevant product for that country, not just
  // seller VPS — pull VPS packages AND bare-metal (Hetzner/Kimsufi, which is
  // country-filterable) in parallel and combine, mirroring the mixed 'all'
  // preview. Without the bare-metal leg, VPS-thin countries look empty
  // (Germany had a single VPS package, which the row-trim below then zeroed).
  useEffect(() => {
    if (filter === 'all') return undefined;
    let active = true;
    Promise.allSettled([
      fetch(`${API_BASE}/api/marketplace/packages?limit=16&location=${encodeURIComponent(filter)}`).then((r) => (r.ok ? r.json() : null)),
      fetch(`${API_BASE}/api/bare-metal/inventory?pageSize=16&country=${encodeURIComponent(filter)}`).then((r) => (r.ok ? r.json() : null)),
    ]).then(([vpsR, bareR]) => {
      if (!active) return;
      const vps = (vpsR.value?.packages || []).map((p) => ({ ...p, kind: 'vps' }));
      const bares = (bareR.value?.inventory || []).slice(0, 16).map(normalizeBare);
      setCountryPkgs({ key: filter, items: [...vps, ...bares] });
    }).catch(() => { if (active) setCountryPkgs({ key: filter, items: [] }); });
    return () => { active = false; };
  }, [filter]);

  useEffect(() => {
    // Server-rendered path already seeded `packages` (SSR) → don't refetch.
    // This client fetch only runs as a fallback when the server got nothing.
    if (initialProducts?.length) return undefined;
    let active = true;
    // Pull from THREE catalogs in parallel — VPS, Proxy, Bare Metal — then
    // normalize each into a single card shape (kind tags the source) and
    // deterministically interleave so the preview reads as a mixed bag instead
    // of three sequential blocks. Each fetch is independent: one failure just
    // drops that bucket. If everything's empty we fall back to DEMO_PACKAGES
    // so the section never goes blank pre-launch.
    Promise.allSettled([
      fetch(`${API_BASE}/api/marketplace/packages?limit=16&sortBy=newest`).then((r) => r.ok ? r.json() : null),
      fetch(`${API_BASE}/api/marketplace/proxy`).then((r) => r.ok ? r.json() : null),
      // Merged bare-metal feed: Hetzner (hourly) + Kimsufi (monthly), one shape.
      fetch(`${API_BASE}/api/bare-metal/inventory?pageSize=16`).then((r) => r.ok ? r.json() : null),
    ]).then(([vpsR, proxyR, bareR]) => {
      if (!active) return;
      const vps = (vpsR.value?.packages || []).map((p) => ({ ...p, kind: 'vps' }));
      const proxies = (proxyR.value?.products || []).slice(0, 16).map(normalizeProxy);
      const bares = (bareR.value?.inventory || []).slice(0, 16).map(normalizeBare);
      const combined = interleaveProducts(vps, proxies, bares);
      if (combined.length > 0) {
        setPackages(combined);
        setIsDemo(false);
      } else {
        setPackages(DEMO_PACKAGES.map((p) => ({ ...p, kind: 'vps' })));
        setIsDemo(true);
      }
    }).catch(() => {
      if (active) {
        setPackages(DEMO_PACKAGES.map((p) => ({ ...p, kind: 'vps' })));
        setIsDemo(true);
      }
    });
    return () => { active = false; };
  }, [initialProducts]);

  // Normalize a card's fields across real-API and demo shapes.
  const sellerName = (p) => (typeof p.seller === 'string' ? p.seller : p.seller?.storeName || '—');
  const cardHref = (p) => productHref(p, isDemo);

  const list = packages || [];
  // Tabs: the catalogue's countries (already country-only and de-duplicated by
  // the API). Fall back to deriving them from the loaded cards only if that call
  // failed, so the strip is never empty. countryNameFromLocation collapses the
  // four location formats — "Jakarta, Indonesia" and "US Los Angeles" included.
  const countryOf = (p) => countryNameFromLocation(p.location);
  const locations = ['all', ...(countries.length ? countries : [...new Set(list.map(countryOf))])];
  // 'all' shows the mixed preview; a country shows what the API returned for it,
  // with null meaning "still fetching".
  const countryItems = countryPkgs.key === filter ? countryPkgs.items : null;
  const filtered = filter === 'all' ? list : (countryItems || []);
  const countryLoading = filter !== 'all' && countryItems === null;

  // Track viewport so we can trim the grid to a multiple of the current column
  // count — otherwise the last row has 1–3 orphan cards and looks broken.
  // Breakpoints mirror the .pkgGrid media queries below (4 / 3 / 2 / 1 cols).
  const [cols, setCols] = useState(4);
  useEffect(() => {
    const calc = () => {
      const w = window.innerWidth;
      if (w >= 1080) return 4;
      if (w >= 780) return 3;
      if (w >= 500) return 2;
      return 1;
    };
    setCols(calc());
    const onResize = () => setCols(calc());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // Trim to a full row ONLY for the large mixed 'all' preview (avoids 1–3 orphan
  // cards dangling in the last row). For a country filter, show EVERY match:
  // trimming a 1–3 item country to a multiple of the column count would zero the
  // grid and read as an empty page (bad for Search Console + the user).
  const trimmed = filter === 'all' && filtered.length >= cols
    ? filtered.slice(0, filtered.length - (filtered.length % cols))
    : filtered;

  const tMkt = useTranslations('marketplace');
  const tHc = useTranslations('homeClient');

  return (
    <section id="marketplace" className={styles.marketplace}>
      <div className="container">
        {/* Left-aligned header with a right-side "Browse all" link, matching
            the Lovable marketplace section (the shared centred .sectionHeader is
            kept for Features / How-it-works / Seller). */}
        <div className={styles.mktHead}>
          <div className={styles.mktHeadText}>
            <span className={styles.mktEyebrow}>{tMkt('sectionTag')}</span>
            <h2 className={styles.mktTitle}>
              {tMkt('sectionTitlePrefix')}{' '}
              <span className="gradient-text" style={{ whiteSpace: 'nowrap' }}>{tMkt('sectionTitleAccent')}</span>
            </h2>
            <p className={styles.mktSubtitle}>{tMkt('sectionSubtitle')}</p>
          </div>
          <Link href="/marketplace" className={styles.mktBrowse}>
            {tMkt('browseAll')} <ArrowRight size={16} />
          </Link>
        </div>

        {packages === null ? (
          <div className={styles.packagesGrid}>
            <ProductGridSkeleton count={8} />
          </div>
        ) : (
          <>
            <div className={styles.filterBar}>
              {locations.map((loc) => (
                <button
                  key={loc}
                  className={`${styles.filterBtn} ${filter === loc ? styles.filterBtnActive : ''}`}
                  onClick={() => setFilter(loc)}
                >
                  {loc === 'all' ? tMkt('all') : loc}
                </button>
              ))}
            </div>

            {/* Switching country refetches, so show the skeleton instead of an
                empty grid for the moment `countryPkgs` is still null. */}
            {countryLoading && (
              <div className={styles.packagesGrid}>
                <ProductGridSkeleton count={4} />
              </div>
            )}

            <div className={styles.pkgGrid}>
              {trimmed.map((pkg, idx) => {
                const featured = !!pkg.isFeatured;
                const premium = pkg.premiumUntil && new Date(pkg.premiumUntil) > new Date();
                // Unified accent — every card uses the same blue treatment for
                // icon + pills + Deploy button so the grid reads consistent.
                // (Tier/kind palettes left in place as helpers in case a future
                // requirement asks to differentiate again.)
                const accent = CARD_ACCENT;
                // Real product image when the seller uploaded one (VPS exposes
                // images[].url, proxy a single image); bare metal + image-less
                // products fall back to the kind icon below.
                const imgUrl = pkg.image || pkg.images?.[0]?.url || null;
                return (
                  <div
                    key={pkg.id}
                    className={`${styles.pkgCard} ${featured ? styles.pkgCardHi : ''}`}
                    style={{
                      animationDelay: `${idx * 0.08}s`,
                      color: 'inherit',
                      // CSS vars consumed by the Deploy button + hover sheen.
                      '--accent': accent.color,
                      '--accent-soft': accent.soft,
                    }}
                  >
                    {/* Image header — full-bleed dark banner with brand + type
                        badges and a CPU/spec overlay (Lovable card anatomy). Real
                        seller image when present; otherwise a faded kind icon on
                        the dark surface. */}
                    <div className={styles.pkgThumb}>
                      {/* Real seller image when present; otherwise a generic
                          category photo fills the thumbnail (Lovable). */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className={styles.pkgThumbImg}
                        src={imgUrl ? absUrl(imgUrl)
                          : pkg.kind === 'proxy' ? '/hero/proxy.jpg'
                          : pkg.kind === 'bare' ? '/thumbs/baremetal.jpg'
                          : '/thumbs/vps.jpg'}
                        alt={pkg.name}
                        loading="lazy"
                      />
                      <div className={styles.pkgThumbTop}>
                        <div className={styles.pkgThumbFlags}>
                          <span className={styles.pkgThumbBrand}>NODEKPT</span>
                          {featured && <span className={styles.pkgThumbFlag}>{tMkt('mostPopular')}</span>}
                          {premium && <span className={`${styles.pkgThumbFlag} ${styles.pkgThumbFlagPrem}`}>★ Premium</span>}
                        </div>
                        <span
                          className={styles.pkgThumbType}
                          style={{
                            background: pkg.kind === 'proxy'
                              ? 'rgba(219, 39, 119, 0.3)'
                              : pkg.kind === 'bare'
                                ? 'rgba(14, 165, 233, 0.3)'
                                : 'rgba(13, 148, 136, 0.25)',
                          }}
                        >
                          {pkg.kind === 'proxy' ? 'Proxy' : pkg.kind === 'bare' ? 'Bare Metal' : 'VPS'}
                        </span>
                      </div>

                    </div>

                    <div className={styles.pkgBody}>
                      <h3 className={styles.pkgName}>{pkg.name}</h3>

                      <div className={styles.pkgSpecs}>
                        {pkg.kind === 'proxy'
                          ? `${pkg.proxyIps || '—'} IP · ${pkg.proxyType || 'Residential'} · Auto-delivery`
                          : pkg.kind === 'bare'
                            ? `${pkg.vcpu || '—'} Core${pkg.cpuThreads ? ` · ${pkg.cpuThreads} Thread` : ''} · ${formatRAM(pkg.ramMb)} · ${pkg.diskGb || 0} GB ${pkg.driveType || 'SSD'}`
                            : variantSpecLine(pkg)}
                      </div>

                      {/* Stock + variant info row — quick attributes the buyer
                          wants to scan. Hidden when neither applies. */}
                      {(typeof pkg.stock === 'number' || (pkg._count?.variants || 0) > 0) && (
                        <div className={styles.pkgInfo}>
                          {typeof pkg.stock === 'number' && (
                            <span className={`${styles.pkgInfoChip} ${
                              pkg.stock === 0 ? styles.pkgInfoChipOut :
                              pkg.stock <= 5 ? styles.pkgInfoChipLow :
                              styles.pkgInfoChipOk
                            }`}>
                              <Boxes size={12} strokeWidth={2} />
                              {pkg.stock === 0 ? tHc('stockOut') :
                               pkg.stock <= 5 ? tHc('stockLeft', { n: pkg.stock }) :
                               // 999999 is a seller's "unlimited" — show 999+ rather than six digits.
                               tHc('stockN', { n: pkg.stock > 999 ? '999+' : pkg.stock })}
                            </span>
                          )}
                          {(pkg._count?.variants || 0) > 0 && (
                            <span className={`${styles.pkgInfoChip} ${styles.pkgInfoChipVar}`}>
                              <Layers size={12} strokeWidth={2} />
                              {tHc('variants', { n: pkg._count.variants })}
                            </span>
                          )}
                        </div>
                      )}

                    <div className={styles.pkgFoot}>
                      <div className={styles.pkgPrice}>
                        {hasVariants(pkg) && (
                          <span className={styles.pkgPriceFrom}>{tHc('priceFrom')}</span>
                        )}
                        {pkg.kind === 'bare' && pkg.billing !== 'monthly' ? (
                          <>
                            <span className={styles.pkgPriceVal}>Rp {formatCompactRp(Number(pkg.hourlyIdr) || 0)}</span>
                            <span className={styles.pkgPriceSub}>{tMkt('perHour')}</span>
                            {Number(pkg.priceMonthly) > 0 && (
                              <span className={styles.pkgPriceSub} style={{ flexBasis: '100%' }}>
                                {tMkt('maxPerMonth', { price: `Rp ${formatCompactRp(Number(pkg.priceMonthly))}` })}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className={styles.pkgPriceVal}>Rp {formatCompactRp(Number(pkg.priceMonthly) || 0)}</span>
                            <span className={styles.pkgPriceSub}>{pkg.kind === 'proxy' ? tMkt('oneTime') : tMkt('perMonth')}</span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmFor(pkg)}
                        className={styles.pkgCta}
                        style={{
                          background: accent.color,
                          color: 'var(--text-inverse)',
                          borderColor: accent.color,
                        }}>
                        {tMkt('deploy')} <span aria-hidden="true">→</span>
                      </button>
                    </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Safety net: a country tab that genuinely resolves to zero
                products (e.g. a cloud-only region) shows a real message + the
                browse-all link below, never a blank grid. */}
            {filter !== 'all' && !countryLoading && trimmed.length === 0 && (
              <p className={styles.mktEmpty}>{tMkt('emptyCountry')}</p>
            )}
          </>
        )}

        <div className={styles.viewAll}>
          <Link href="/marketplace" className="btn btn-outline btn-lg">
            {tMkt('viewAllPackages')}
          </Link>
        </div>
      </div>

      {confirmFor && (
        <ProductConfirmModal
          product={confirmFor}
          kind={confirmFor.kind || 'vps'}
          destUrl={cardHref(confirmFor)}
          isAuthed={!!auth?.user}
          onClose={() => setConfirmFor(null)}
        />
      )}
    </section>
  );
}

// ============================================================================
// Features Section
// ============================================================================
function FeaturesSection() {
  const tL = useTranslations('landing');
  const features = [
    { icon: ShoppingCart, title: tL('featMultiVendorTitle'), desc: tL('featMultiVendorDesc') },
    { icon: Monitor,      title: tL('featPanelTitle'),       desc: tL('featPanelDesc') },
    { icon: Link2,        title: tL('featIntegrateTitle'),   desc: tL('featIntegrateDesc') },
    { icon: CreditCard,   title: tL('featPayTitle'),         desc: tL('featPayDesc') },
    { icon: Shield,       title: tL('featSecTitle'),         desc: tL('featSecDesc') },
    { icon: BarChart2,    title: tL('featMonTitle'),         desc: tL('featMonDesc') },
  ];

  return (
    <section id="features" className={styles.features}>
      <div className="container">
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>{tL('featuresTag')}</span>
          <h2 className={styles.sectionTitle}>{tL('featuresTitlePrefix')} <span className="gradient-text">{tL('featuresTitleAccent')}</span></h2>
          <p className={styles.sectionSubtitle}>
            {tL('featuresSubtitle')}
          </p>
        </div>

        <div className={styles.featuresGrid}>
          {features.map((feat, idx) => (
            <div
              key={idx}
              className={styles.featureCard}
              style={{ animationDelay: `${idx * 0.1}s` }}
            >
              <div className={styles.featureIcon}><feat.icon size={22} strokeWidth={1.5} /></div>
              <h3 className={styles.featureTitle}>{feat.title}</h3>
              <p className={styles.featureDesc}>{feat.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// How It Works Section
// ============================================================================
function HowItWorksSection() {
  const tL = useTranslations('landing');
  const buyerSteps = [
    { step: '01', title: tL('howBuyer1Title'), desc: tL('howBuyer1Desc') },
    { step: '02', title: tL('howBuyer2Title'), desc: tL('howBuyer2Desc') },
    { step: '03', title: tL('howBuyer3Title'), desc: tL('howBuyer3Desc') },
    { step: '04', title: tL('howBuyer4Title'), desc: tL('howBuyer4Desc') },
  ];

  const sellerSteps = [
    { step: '01', title: tL('howSeller1Title'), desc: tL('howSeller1Desc') },
    { step: '02', title: tL('howSeller2Title'), desc: tL('howSeller2Desc') },
    { step: '03', title: tL('howSeller3Title'), desc: tL('howSeller3Desc') },
    { step: '04', title: tL('howSeller4Title'), desc: tL('howSeller4Desc') },
  ];

  return (
    <section className={styles.howItWorks}>
      <div className="container">
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>{tL('howTag')}</span>
          <h2 className={styles.sectionTitle}>{tL('howTitlePrefix')} <span className="gradient-text">{tL('howTitleAccent')}</span></h2>
        </div>

        <div className={styles.howItWorksGrid}>
          <div className={styles.howItWorksColumn}>
            <h3 className={styles.howItWorksLabel}>
              <ShoppingCart size={18} strokeWidth={1.5} color="var(--accent-primary)" /> {tL('howBuyerLabel')}
            </h3>
            <div className={styles.stepsContainer}>
              {buyerSteps.map((s, idx) => (
                <div key={idx} className={styles.stepCard}>
                  <div className={styles.stepNumber}>{s.step}</div>
                  <div className={styles.stepContent}>
                    <h4 className={styles.stepTitle}>{s.title}</h4>
                    <p className={styles.stepDesc}>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.howItWorksDivider}></div>

          <div className={styles.howItWorksColumn}>
            <h3 className={styles.howItWorksLabel}>
              <Server size={18} strokeWidth={1.5} color="var(--accent-secondary)" /> {tL('howSellerLabel')}
            </h3>
            <div className={styles.stepsContainer}>
              {sellerSteps.map((s, idx) => (
                <div key={idx} className={styles.stepCard}>
                  <div className={`${styles.stepNumber} ${styles.stepNumberSeller}`}>{s.step}</div>
                  <div className={styles.stepContent}>
                    <h4 className={styles.stepTitle}>{s.title}</h4>
                    <p className={styles.stepDesc}>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Seller Onboarding Section — promotes Install Hypervisor for visitors who
// already own a dedicated server and could become a seller. Distinct from the
// generic "Jadi Seller" footer link: this is a value-prop CTA that previews
// the auto-install flow without making them log in first.
// ============================================================================
function JadiSellerSection({ auth }) {
  const tL = useTranslations('landing');
  // Both states land on the same public preview — guests can poke at the form
  // there, sellers see the same page wrapped in dashboard chrome (so the form
  // they fill carries over to the gated wizard on submit).
  const ctaHref = '/install-hypervisor';

  const benefits = [
    { icon: <Server size={20} />,      title: tL('sellerBenefit1Title'), desc: tL('sellerBenefit1Desc') },
    { icon: <PackageIcon size={20} />, title: tL('sellerBenefit2Title'), desc: tL('sellerBenefit2Desc') },
    { icon: <CreditCard size={20} />,  title: tL('sellerBenefit3Title'), desc: tL('sellerBenefit3Desc') },
    { icon: <Disc size={20} />,        title: tL('sellerBenefit4Title'), desc: tL('sellerBenefit4Desc') },
    { icon: <LifeBuoy size={20} />,    title: tL('sellerBenefit5Title'), desc: tL('sellerBenefit5Desc') },
    { icon: <Shield size={20} />,      title: tL('sellerBenefit6Title'), desc: tL('sellerBenefit6Desc') },
  ];

  return (
    <section className={styles.features} style={{ background: 'var(--bg-secondary, #f8fafc)' }}>
      <div className="container">
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>{tL('sellerTag')}</span>
          <h2 className={styles.sectionTitle}>
            {tL('sellerTitle1')} <span className="gradient-text">{tL('sellerTitleAccent')}</span> {tL('sellerTitleSuffix')}
          </h2>
          <p className={styles.sectionSubtitle}>
            {tL('sellerSubtitle')}
          </p>
        </div>

        <div className={styles.featuresGrid}>
          {benefits.map((b) => (
            <div key={b.title} className={styles.featureCard}>
              <div className={styles.featureIcon}>{b.icon}</div>
              <h3 className={styles.featureTitle}>{b.title}</h3>
              <p className={styles.featureDesc}>{b.desc}</p>
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', marginTop: '2.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <Link href={ctaHref} className="btn btn-primary btn-lg" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Server size={18} /> {tL('sellerInstallCta')}
          </Link>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>
            {tL('sellerAlreadyHave')} <Link href="/seller/nodes/install" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{tL('sellerWizardLink')}</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// CTA Section
// ============================================================================
function CTASection() {
  const tL = useTranslations('landing');
  return (
    <section id="sellers" className={styles.cta}>
      <div className="container">
        <div className={styles.ctaCard}>
          <div className={styles.ctaContent}>
            <h2 className={styles.ctaTitle}>
              {tL('ctaTitleTop')}
              <br />
              <span className="gradient-text-accent">{tL('ctaTitleAccent')}</span>
            </h2>
            <p className={styles.ctaDesc}>
              {tL('ctaDesc')}
            </p>
            <ul className={styles.ctaBenefits}>
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <li key={i}>
                  <span className={styles.ctaBenefitCheck}><Check size={12} strokeWidth={3} /></span>
                  {tL(`ctaBenefit${i}`)}
                </li>
              ))}
            </ul>
            <div className={styles.ctaActions}>
              <Link href="/auth/register?role=seller" className="btn btn-accent btn-lg">
                {tL('ctaRegisterSeller')}
              </Link>
              <Link href="#features" className="btn btn-secondary btn-lg">
                {tL('ctaLearnMore')}
              </Link>
            </div>
          </div>
          <div className={styles.ctaVisual}>
            <div className={styles.ctaTerminal}>
              <div className={styles.terminalHeader}>
                <span className={styles.terminalDot} style={{background: '#ff5f57'}}></span>
                <span className={styles.terminalDot} style={{background: '#febc2e'}}></span>
                <span className={styles.terminalDot} style={{background: '#28c840'}}></span>
                <span className={styles.terminalTitle}>seller@nodekpt ~ </span>
              </div>
              <div className={styles.terminalBody}>
                <p><span className={styles.terminalPrompt}>$</span> nodekpt node add --type proxmox</p>
                <p className={styles.terminalSuccess}>✓ Node JKT-01 connected successfully</p>
                <p><span className={styles.terminalPrompt}>$</span> nodekpt package create --vcpu 4 --ram 8G</p>
                <p className={styles.terminalSuccess}>✓ Package &ldquo;Enterprise VPS&rdquo; created</p>
                <p><span className={styles.terminalPrompt}>$</span> nodekpt orders list</p>
                <p className={styles.terminalInfo}>3 new orders pending approval</p>
                <p><span className={styles.terminalPrompt}>$</span> <span className={styles.terminalCursor}>_</span></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Footer
// ============================================================================
function Footer({ hideLinks }) {
  const branding = useBranding();
  const locale = useLocale();
  const desc = getFooterDesc(branding, locale);
  const columns = getFooterColumns(branding, locale, { hide: hideLinks });
  const contact = getContact(branding);
  const social = getSocial(branding);
  const copyright = getCopyright(branding);
  const tFooter = useTranslations('footer');

  // CMS pages flagged "show in footer" get their own column, fetched client-side.
  const [cmsPages, setCmsPages] = useState([]);
  useEffect(() => {
    api.get('/api/pages/footer').then((d) => setCmsPages(d.pages || [])).catch(() => {});
  }, []);

  return (
    <footer id="contact" className={styles.footer}>
      <div className="container">
        <div className={styles.footerGrid}>
          <div className={styles.footerBrand}>
            <div className={styles.logo}>
              <BrandLogo />
            </div>
            <p className={styles.footerDesc}>{desc}</p>
            {social.length > 0 && (
              <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                {social.map((s) => (
                  <a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener"
                    style={{ color: 'var(--accent-primary)', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
                    {s.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          {columns.map((col) => (
            <div key={col.title} className={styles.footerLinks}>
              <h4>{col.title}</h4>
              {col.links.map((l) => (
                <Link key={l.href + l.label} href={l.href}>{l.label}</Link>
              ))}
            </div>
          ))}

          {/* CMS-managed pages flagged for the footer. */}
          {cmsPages.length > 0 && (
            <div className={styles.footerLinks}>
              <h4>{tFooter('pages')}</h4>
              {cmsPages.map((p) => (
                <Link key={p.slug} href={`/p/${p.slug}`}>{p.title}</Link>
              ))}
            </div>
          )}

          <div className={styles.footerLinks}>
            <h4>{tFooter('contact')}</h4>
            {contact.email && (
              <a href={`mailto:${contact.email}`} className={styles.footerContactRow}>
                <Mail size={14} /> {contact.email}
              </a>
            )}
            {contact.phone && (
              <a href={telHref(contact.phone)} className={styles.footerContactRow}>
                <Phone size={14} /> {contact.phone}
              </a>
            )}
            {contact.address && (
              <div className={styles.footerContactRow} style={{ alignItems: 'flex-start' }}>
                <MapPin size={14} style={{ flexShrink: 0, marginTop: 3 }} />
                <span>{contact.address}</span>
              </div>
            )}
            <Link href="/contact" style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              marginTop: 6, color: 'var(--accent-primary)', fontSize: 13, fontWeight: 600, textDecoration: 'none',
            }}>
              {tFooter('sendForm')}
            </Link>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <p>{copyright}</p>
          <PaymentMethodsBar />
        </div>
      </div>
    </footer>
  );
}

// ============================================================================
// Main Page
// ============================================================================
/**
 * Floating action bar — mobile only. 5 thumb-reach shortcuts:
 *   Home · Notifikasi · Chat · Cart · Profile (direct link)
 *
 * The full profile dropdown stays at the top of the header — this bottom
 * button is just a quick deep-link to the user's profile page so they don't
 * have to fish through the dropdown for the most common action.
 *
 * Sticks to the bottom of the viewport with safe-area-inset-bottom padding
 * so it never overlaps the iOS home indicator gesture area.
 */
function MobileBottomBar({ auth }) {
  const pathname = usePathname();
  const { count: cartCount } = useCart();
  const loggedIn = !!auth?.user;
  const role = auth?.user?.role;
  const [chatUnread, setChatUnread] = useState(0);

  // Poll distinct-people-with-unread for the Chat badge (role-based endpoint,
  // same source as ChatBell). Only when logged in.
  useEffect(() => {
    if (!loggedIn) { setChatUnread(0); return undefined; }
    let cancelled = false;
    const apiPath = role === 'SELLER' ? '/api/seller/conversations' : '/api/buyer/conversations';
    async function poll() {
      try {
        const r = await fetch(`${API_BASE}${apiPath}`, { credentials: 'include' });
        if (!r.ok) return;
        const d = await r.json();
        const convos = Array.isArray(d?.conversations) ? d.conversations : (Array.isArray(d) ? d : []);
        const n = convos.filter((c) => (c.buyerUnread || c.sellerUnread || 0) > 0).length;
        if (!cancelled) setChatUnread(n);
      } catch { /* best effort */ }
    }
    poll();
    const t = setInterval(poll, 60_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [loggedIn, role]);

  if (auth?.loading) return null;

  const dash = loggedIn ? dashboardPath(role) : null;
  const items = [
    { label: 'Home', href: '/', icon: HomeIcon, active: pathname === '/' },
    { label: 'Market', href: '/marketplace', icon: Store, active: pathname.startsWith('/marketplace') },
    { label: 'Chat', href: loggedIn ? `${dash}/messages` : '/auth/login', icon: MessageSquare, active: pathname.includes('/messages'), badge: chatUnread },
    { label: 'Cart', href: '/cart', icon: ShoppingCart, active: pathname === '/cart', badge: cartCount },
    { label: 'Me', href: loggedIn ? `${dash}/profile` : '/auth/login', icon: User, active: pathname.includes('/profile') },
  ];

  return (
    <nav className={styles.mobileBottomBar} aria-label="Primary mobile navigation">
      {items.map((it) => (
        <Link
          key={it.label}
          href={it.href}
          aria-label={it.label}
          aria-current={it.active ? 'page' : undefined}
          className={`${styles.mbbTile} ${it.active ? styles.mbbTileActive : ''}`}
        >
          <span className={styles.mbbTileIcon}>
            <it.icon size={19} strokeWidth={2} />
            {it.badge > 0 && <span className={styles.mbbTileBadge}>{it.badge > 9 ? '9+' : it.badge}</span>}
          </span>
          <span className={styles.mbbTileLabel}>{it.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/* ----------------------------- CartPopup ------------------------------- */
/* Replaces the cart Link with a bottom-sheet popup so a buyer can preview
   what's in their cart without leaving the page. Anchors below the bottom
   bar (slides up from the row above) and falls back to a plain link to /cart
   from the footer. */
function CartPopup({ variant = 'mobile' }) {
  const t = useTranslations('miniCart');
  const tm = useTranslations('marketplace');
  const { items, count, subtotal, removeItem, updateQty } = useCart();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  // Hover-to-open (desktop) — mirrors ChatBell / NotifPopup so the header cart
  // pops on cursor-near. Touch devices fall back to click.
  const openTimer = useRef(null);
  const closeTimer = useRef(null);
  const [hoverable, setHoverable] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setHoverable(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);
  const hoverOpen = () => {
    if (!hoverable) return;
    clearTimeout(closeTimer.current);
    openTimer.current = setTimeout(() => setOpen(true), 120);
  };
  const hoverClose = () => {
    if (!hoverable) return;
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 400);
  };

  useEffect(() => {
    if (!open) return undefined;
    function onDown(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}
      onMouseEnter={variant === 'header' ? hoverOpen : undefined}
      onMouseLeave={variant === 'header' ? hoverClose : undefined}
    >
      <button
        type="button"
        aria-label={t('title')}
        onClick={() => setOpen((v) => !v)}
        className={variant === 'header' ? 'hdr-icon-btn' : undefined}
        style={{
          position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
        }}
      >
        <ShoppingCart size={variant === 'header' ? 19 : 24} color={variant === 'header' ? undefined : '#ec4899'} strokeWidth={variant === 'header' ? 1.8 : 2} />
        {count > 0 && (
          <span className={variant === 'header' ? 'hdr-icon-badge' : styles.mbbBadge}>
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className={variant === 'header' ? styles.hdrPopup : styles.mbbPopupSheet}>
          <div className={styles.mbbPopupHeader}>
            <strong style={{ fontSize: 15 }}>{t('title')} {count > 0 && `(${count})`}</strong>
            <button type="button" onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
              <X size={18} />
            </button>
          </div>

          {items.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
              <ShoppingCart size={32} color="#cbd5e1" style={{ marginBottom: 10 }} />
              <div style={{ fontSize: 14, color: 'var(--text-tertiary)', marginBottom: 14 }}>{t('empty')}</div>
              <Link href="/marketplace" onClick={() => setOpen(false)} className="btn btn-primary btn-sm">
                {t('startShopping')}
              </Link>
            </div>
          ) : (
            <>
              <div className={styles.mbbPopupBody}>
                {items.slice(0, 5).map((it) => {
                  const key = cartKey(it);
                  const qty = it.qty || 1;
                  const price = (Number(it.unitPrice) || 0) * qty;
                  return (
                    <div key={key} className={styles.mbbCartRow}>
                      {it.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={absUrl(it.image)} alt={it.name} className={styles.mbbCartImg} />
                      ) : (
                        <div className={styles.mbbCartImg} style={{ background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Server size={20} color="#94a3b8" />
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                          {it.variantName ? `${it.variantName} · ` : ''}{tm(`cycle${CYCLE_BY_ID[it.billingCycle] ? it.billingCycle : 'MONTHLY'}`)}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                          <button type="button" onClick={() => updateQty(key, qty - 1)} disabled={qty <= 1}
                            className={styles.mbbQtyBtn}>−</button>
                          <span style={{ fontSize: 12, fontWeight: 600, minWidth: 20, textAlign: 'center' }}>{qty}</span>
                          <button type="button" onClick={() => updateQty(key, qty + 1)} className={styles.mbbQtyBtn}>+</button>
                          <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 700, color: 'var(--accent-primary)' }}>{formatPrice(price)}</span>
                          <button type="button" onClick={() => removeItem(key)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tw-red-600)', padding: 2 }} aria-label={t('remove')}>
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {items.length > 5 && (
                  <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)', padding: '8px 0' }}>
                    {t('moreInCart', { n: items.length - 5 })}
                  </div>
                )}
              </div>
              <div className={styles.mbbPopupFooter}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{t('subtotal')}</span>
                  <strong style={{ fontSize: 16, color: 'var(--accent-primary)' }}>{formatPrice(subtotal)}</strong>
                </div>
                <Link href="/cart" onClick={() => setOpen(false)} className="btn btn-primary btn-sm" style={{ width: '100%', justifyContent: 'center' }}>
                  {t('viewCartCheckout')}
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* --------------------------- NotifPopup -------------------------------- */
/* Fetches the bell badge count + the latest notifications on-demand. Guests
   see a CTA to log in rather than an empty popup. Tapping a notification's
   "lihat" link navigates and closes the popup — marking-as-read is the job of
   the notifications detail page on the other side. */
function NotifPopup({ auth, variant = 'mobile' }) {
  const t = useTranslations('homeClient');
  const locale = useLocale();
  const loggedIn = !!auth?.user;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [unread, setUnread] = useState(0);
  const wrapperRef = useRef(null);

  // Hover-to-open (desktop only) — mirrors ChatBell so the notification bell
  // pops on cursor-near just like the message icon. Touch devices (no hover)
  // fall back to click.
  const openTimer = useRef(null);
  const closeTimer = useRef(null);
  const [hoverable, setHoverable] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setHoverable(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);
  const hoverOpen = () => {
    if (!hoverable) return;
    clearTimeout(closeTimer.current);
    openTimer.current = setTimeout(() => setOpen(true), 120);
  };
  const hoverClose = () => {
    if (!hoverable) return;
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 400);
  };

  // Cheap unread count poll — only when logged in. 60s is plenty since chat
  // already polls separately for its own badge.
  useEffect(() => {
    if (!loggedIn) { setUnread(0); return undefined; }
    let cancelled = false;
    async function poll() {
      try {
        const r = await fetch(`${API_BASE}/api/notifications/unread-count`, { credentials: 'include' });
        if (!r.ok) return;
        const d = await r.json();
        if (!cancelled) setUnread(d.count || 0);
      } catch { /* ignore — best effort */ }
    }
    poll();
    const t = setInterval(poll, 60_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [loggedIn]);

  // Fetch the latest list when the user opens the popup.
  useEffect(() => {
    if (!open || !loggedIn) return;
    let cancelled = false;
    fetch(`${API_BASE}/api/notifications?limit=10`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled) setItems(Array.isArray(d?.items) ? d.items : []); })
      .catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, [open, loggedIn]);

  useEffect(() => {
    if (!open) return undefined;
    function onDown(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  const seeAllHref = loggedIn ? `${dashboardPath(auth.user.role)}/notifications` : '/auth/login';

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}
      onMouseEnter={variant === 'header' ? hoverOpen : undefined}
      onMouseLeave={variant === 'header' ? hoverClose : undefined}
    >
      <button
        type="button"
        aria-label={t('notifications')}
        onClick={() => setOpen((v) => !v)}
        className={variant === 'header' ? 'hdr-icon-btn' : undefined}
        style={{
          position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
        }}
      >
        <Bell size={variant === 'header' ? 19 : 24} color={variant === 'header' ? undefined : '#f59e0b'} />
        {unread > 0 && (
          <span className={variant === 'header' ? 'hdr-icon-badge' : styles.mbbBadge}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className={variant === 'header' ? styles.hdrPopup : styles.mbbPopupSheet}>
          <div className={styles.mbbPopupHeader}>
            <strong style={{ fontSize: 15, color: 'var(--text-primary)', letterSpacing: '-0.005em' }}>{t('notifications')}</strong>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Link href={seeAllHref} onClick={() => setOpen(false)} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--tint-accent-fg)', fontSize: 12, fontWeight: 600, textDecoration: 'none',
              }}>{t('viewAll')}</Link>
              <button type="button" onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 0 }}>
                <X size={18} />
              </button>
            </div>
          </div>

          {!loggedIn ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
              <Bell size={32} color="#cbd5e1" style={{ marginBottom: 10 }} />
              <div style={{ fontSize: 14, color: 'var(--text-tertiary)', marginBottom: 14 }}>{t('notifLogin')}</div>
              <Link href="/auth/login" onClick={() => setOpen(false)} className="btn btn-primary btn-sm">
                {t('login')}
              </Link>
            </div>
          ) : items === null ? (
            <div style={{ padding: 32, textAlign: 'center' }}>
              <div className="spinner" />
            </div>
          ) : items.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
              <Bell size={32} color="#cbd5e1" style={{ marginBottom: 10 }} />
              <div style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>{t('notifEmpty')}</div>
            </div>
          ) : (
            <>
              <div className={styles.mbbPopupBody}>
                {items.map((n) => {
                  const unreadItem = !n.readAt;
                  return (
                    <Link
                      key={n.id}
                      href={n.link || seeAllHref}
                      onClick={() => setOpen(false)}
                      className={styles.mbbNotifRow}
                      data-unread={unreadItem || undefined}
                      style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}
                    >
                      <span style={{
                        marginTop: 6, height: 8, width: 8, borderRadius: 999, flexShrink: 0,
                        background: unreadItem ? 'var(--accent-primary)' : 'transparent',
                      }} aria-hidden="true" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontSize: 14, fontWeight: unreadItem ? 700 : 600, color: 'var(--text-primary)',
                          lineHeight: 1.35,
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{n.title}</div>
                        {n.body && (
                          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.4 }}>
                            {n.body}
                          </div>
                        )}
                        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 3, letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 500 }}>
                          {n.createdAt ? timeAgoShort(n.createdAt, t, locale) : ''}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Previous homepage (until 2026-10-04) — no longer rendered; kept for a quick rollback
// (see app/page.js). Its named exports above are what HomeV2 uses.
export default function HomeClient({ initialProducts, initialLocations, hideLinks = [] }) {
  const auth = useSoftAuth();
  return (
    <>
      <AnnouncementBanner surface="public" />
      <Header auth={auth} hideLinks={hideLinks} />
      <InfoTicker />
      <QuickMenu />
      <main>
        <HeroSection auth={auth} />
        <LocationsStrip />
        <MarketplaceSection auth={auth} initialProducts={initialProducts} initialLocations={initialLocations} />
        <AddOnsSection />
        <FeaturesSection />
        <HowItWorksSection />
        <JadiSellerSection auth={auth} />
        <CTASection />
      </main>
      <Footer auth={auth} hideLinks={hideLinks} />
    </>
  );
}
