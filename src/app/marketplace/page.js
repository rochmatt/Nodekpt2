'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { Search, Server, Layers, ShoppingCart, Globe, X, Clock, Cloud, Sparkles, Heart, History, HardDrive, MapPin, ChevronLeft, ChevronRight, Cpu, MemoryStick, Star, BadgeCheck, Wifi, TrendingUp, LayoutGrid, List } from 'lucide-react';
import { api } from '../lib/api';
import { useCart } from '../lib/cart';
import { useWishlist } from '../lib/wishlist';
import { countryCodeFromLocation } from '../lib/countryFlag';
import { providerShort } from '../lib/providerLabel';
import { useToast } from '../components/Toast';
import CompareToggle from '../components/CompareToggle';
import WishlistToggle from '../components/WishlistToggle';
import PromoBadge from '../components/PromoBadge';
import { DealBadge, DealSwitch } from '../components/promo/PromoBits';
import MarketplaceFilters, { hasActiveFilters, countActive } from '../components/MarketplaceFilters';
import { ProductGridSkeleton } from '../components/Skeleton';
import CategoryTabs from '../components/CategoryTabs';
import { ProxyFeedCard, Proxy711FeedCard, DedicatedFeedCard, BareMetalFeedCard } from '../components/MarketplaceFeedCards';
import { useMarketplaceBase } from '../lib/marketplaceBase';
import styles from '../components/dashboard.module.css';
import g from './marketplaceGrid.module.css';
import { isProxyItem, proxyStorefrontPath } from '../lib/proxyLines';
import { trackSearch } from '../lib/adEvents';
import { useSiteDesign, SiteDesignProvider, designAttributes } from '../components/design/SiteDesignContext';
import { marketplaceDesign } from '../lib/marketplaceDesign';
import MobileCatalog from '../components/design/MobileCatalog';
import RepositoryCatalog from '../components/design/RepositoryCatalog';
import MobileStorefront, { useMobileStorefront } from '../components/design/MobileStorefront';
import ms from '../components/design/mobile-marketplace.module.css';
import { hasMobileCards, hasMobileStorefront, usesCompactMobileHeader } from '../lib/mobileCatalog';
import { hasRepositoryCards } from '../lib/repositoryCards';
import { cardRating } from '../lib/cardRating';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);
const TEAL = '#0d9488';
// Fulfilment types a third-party seller can list (backend SELLER_FULFILLMENT_TYPES + seller bare metal);
// every other type is a NodeKPT platform line.
const SELLER_FULFILLMENT = new Set(['AUTO', 'MANUAL', 'BAREMETAL']);

function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}

function formatRAM(mb) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

/** 1–2 letter uppercase initials from a store/seller name for the avatar chip. */
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// Location → ISO-3166 alpha-2 lives in lib/countryFlag.js, shared with the
// detail page + filter sidebar. The local table this replaced was missing
// Norway, South Korea, Switzerland, Sweden, Austria and Hong Kong.

/** Keep only the country from a free-text location — the LAST comma segment.
 *  "Hillsboro, OR, United States" → "United States"; "Germany" → "Germany". */
function countryOnly(loc) {
  const s = String(loc || '').trim();
  if (!s) return s;
  return s.split(',').pop().trim();
}

/** "ubuntu-22.04" → "Ubuntu 22.04"; "win-server-2022" → "Windows Server 2022". */
function prettyOs(list) {
  const raw = Array.isArray(list) ? list[0] : list;
  if (!raw) return null;
  const words = String(raw).replace(/[_-]+/g, ' ').split(' ').filter(Boolean).map((w) => {
    if (w === 'win') return 'Windows';
    if (/^\d/.test(w)) return w; // version numbers stay as-is
    return w.charAt(0).toUpperCase() + w.slice(1);
  });
  return words.join(' ');
}

// Banner gradient by product kind — gives the grid the reference's colorful
// variety while staying on-brand (teal leads). Cover image overrides this.
function bannerGradient(kind) {
  switch (kind) {
    case 'cloud': return 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)';
    case 'cloudeka': return 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)';
    case 'hostkey': return 'linear-gradient(135deg, #22d3ee 0%, #0891b2 100%)';
    case 'proxy': return 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)';
    case 'variant': return 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)';
    default: return 'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)';
  }
}

/** Page buttons to show: first, last and the current ±1, '…' for skipped runs (1 … 4 5 6 … 34). */
function pageWindow(current, total) {
  const pages = [...new Set([1, total, current - 1, current, current + 1])].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out = [];
  pages.forEach((p, i) => {
    const gap = i ? p - pages[i - 1] : 1;
    if (gap === 2) out.push(p - 1);
    else if (gap > 2) out.push('…');
    out.push(p);
  });
  return out;
}

/** Encode the filter object as URLSearchParams. Skips falsy/undefined keys. */
function buildParams(f) {
  const params = new URLSearchParams();
  if (f.search) params.set('search', f.search);
  if (f.location) params.set('location', f.location);
  if (f.sortBy) params.set('sortBy', f.sortBy);
  if (f.page) params.set('page', String(f.page));
  if (f.minPrice) params.set('minPrice', String(f.minPrice));
  if (f.maxPrice) params.set('maxPrice', String(f.maxPrice));
  if (f.minCpu) params.set('minCpu', String(f.minCpu));
  if (f.maxCpu) params.set('maxCpu', String(f.maxCpu));
  if (f.minRam) params.set('minRam', String(f.minRam));
  if (f.maxRam) params.set('maxRam', String(f.maxRam));
  if (f.minDisk) params.set('minDisk', String(f.minDisk));
  if (f.maxDisk) params.set('maxDisk', String(f.maxDisk));
  if (f.inStock) params.set('inStock', '1');
  if (f.featured) params.set('featured', '1');
  return params;
}

// "All products" (/marketplace) shows every line from GET /api/marketplace/feed; "Cloud VPS"
// (/marketplace?cat=vps) is the VPS grid. Switching remounts the grid so filters, page and data start
// fresh for the other catalogue.
export default function MarketplacePage() {
  const design = useSiteDesign();
  const resolvedDesign = useMemo(() => marketplaceDesign(design), [design]);
  const sp = useSearchParams();
  const cat = sp?.get('cat') === 'vps' ? 'vps' : 'all';
  return <SiteDesignProvider config={resolvedDesign}><MarketplaceGrid key={cat} catVps={cat === 'vps'} /></SiteDesignProvider>;
}

function MarketplaceGrid({ catVps }) {
  const design = useSiteDesign();
  const { mobileConfig, dark, setTheme } = useMobileStorefront(design);
  const sp = useSearchParams();
  const router = useRouter();
  const marketBase = useMarketplaceBase();
  const t = useTranslations('marketplace');
  const sd = useTranslations('siteDesign');
  const locale = useLocale();
  const [packages, setPackages] = useState([]);
  // "Recommended" sort only: where each cloud region card ranks among the packages (page 1).
  const [cloudRanks, setCloudRanks] = useState(null);
  // "All products" only: the ranked mixed page + location facets over every line.
  const [feed, setFeed] = useState([]);
  const [feedLocations, setFeedLocations] = useState(null);
  const [hostkey, setHostkey] = useState([]); // HostKey cloud VPS (display-only)
  const [cloudRegions, setCloudRegions] = useState([]); // Hetzner Cloud VPS — one card per region
  const [cloudekaItems, setCloudekaItems] = useState([]); // Cloudeka Deka Flexi flavors — one aggregate card
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  // Grid vs list view — Lovable's marketplace has a toggle. List mode flattens
  // the grid to one card per row so specs breathe. Persisted in localStorage
  // so returning visitors keep their preference.
  const [viewMode, setViewMode] = useState('grid');
  const desktopColumns = design.template === 'studio' && viewMode === 'grid' && Number.isInteger(design.desktopColumns) && design.desktopColumns >= 1 && design.desktopColumns <= 6 ? design.desktopColumns : 'auto';
  const fixedColumns = desktopColumns !== 'auto';
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nodekpt:mktView');
      if (saved === 'list' || saved === 'grid') setViewMode(saved);
    } catch { /* private mode */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem('nodekpt:mktView', viewMode); } catch { /* ignore */ }
  }, [viewMode]);
  // Seed from URL so query params are deep-linkable / shareable. The header
  // search bar deep-links into `?search=…`; sidebar filters fill in the rest.
  const [filters, setFilters] = useState({
    search: sp?.get('search') || '',
    location: sp?.get('location') || '',
    sortBy: sp?.get('sortBy') || 'recommended',
    page: parseInt(sp?.get('page') || '1', 10) || 1,
    minPrice: sp?.get('minPrice') || undefined,
    maxPrice: sp?.get('maxPrice') || undefined,
    minCpu: sp?.get('minCpu') ? Number(sp.get('minCpu')) : undefined,
    maxCpu: sp?.get('maxCpu') ? Number(sp.get('maxCpu')) : undefined,
    minRam: sp?.get('minRam') ? Number(sp.get('minRam')) : undefined,
    maxRam: sp?.get('maxRam') ? Number(sp.get('maxRam')) : undefined,
    minDisk: sp?.get('minDisk') ? Number(sp.get('minDisk')) : undefined,
    maxDisk: sp?.get('maxDisk') ? Number(sp.get('maxDisk')) : undefined,
    inStock: sp?.get('inStock') === '1',
    featured: sp?.get('featured') === '1',
  });
  const { addItem, count } = useCart();
  const { count: wishCount } = useWishlist();
  const { addToast } = useToast();

  // Quick-add for SINGLE products (monthly, base price). VARIANT products need
  // a plan chosen first, so their cards link to the detail page instead.
  function quickAdd(pkg) {
    addItem({
      packageId: pkg.id,
      slug: pkg.slug || pkg.id,
      name: pkg.name,
      image: pkg.images?.[0]?.url || null,
      sellerName: pkg.seller?.storeName || '',
      productType: 'SINGLE',
      fulfillmentType: pkg.fulfillmentType,
      variantId: null,
      variantName: null,
      billingCycle: 'MONTHLY',
      unitPrice: Number(pkg.priceMonthly),
    });
    addToast(t('addedToCart', { name: pkg.name }), 'success');
  }

  async function loadPackages() {
    setLoading(true);
    try {
      const params = buildParams(filters);
      params.set('limit', '12');

      if (catVps) {
        const data = await api.get(`/api/marketplace/packages?${params.toString()}`);
        setPackages(data.packages || []);
        setCloudRanks(data.cloudRanks || null);
        setPagination(data.pagination || { page: 1, totalPages: 1 });
      } else {
        const data = await api.get(`/api/marketplace/feed?${params.toString()}`);
        setFeed(data.items || []);
        setFeedLocations(data.facets?.locations || []);
        setPagination(data.pagination || { page: 1, totalPages: 1 });
      }
    } catch {
      // empty
    } finally {
      setLoading(false);
    }
  }

  // Reflect the current filter set into the URL so refreshes and shares keep
  // the same view. Excludes the default sort + page=1 to keep URLs tidy.
  function syncUrl(f) {
    const params = buildParams(f);
    if (params.get('sortBy') === 'recommended') params.delete('sortBy');
    if (params.get('page') === '1') params.delete('page');
    if (catVps) params.set('cat', 'vps');
    const q = params.toString();
    router.replace(`${marketBase}${q ? `?${q}` : ''}`, { scroll: false });
  }

  function applyFilters(next) {
    setFilters(next);
    syncUrl(next);
  }

  function resetFilters() {
    const cleared = { search: filters.search, sortBy: filters.sortBy, page: 1 };
    applyFilters(cleared);
  }

  function clearFilterKey(k) {
    const next = { ...filters, [k]: undefined, page: 1 };
    if (k === 'price') { next.minPrice = undefined; next.maxPrice = undefined; }
    if (k === 'cpu')   { next.minCpu = undefined;   next.maxCpu = undefined; }
    if (k === 'ram')   { next.minRam = undefined;   next.maxRam = undefined; }
    if (k === 'disk')  { next.minDisk = undefined;  next.maxDisk = undefined; }
    applyFilters(next);
  }

  useEffect(() => {
    // The feed brings its own cards and location facets; the side catalogues are the VPS grid's.
    if (!catVps) return;
    api.get('/api/marketplace/locations')
      .then((data) => setLocations(data.locations || []))
      .catch(() => {});
    api.get('/api/hostkey/inventory')
      .then((data) => setHostkey(data.enabled ? (data.inventory || []) : []))
      .catch(() => {});
    api.get('/api/cloud/regions')
      .then((data) => setCloudRegions(data.enabled ? (data.regions || []) : []))
      .catch(() => {});
    api.get('/api/cloudeka/inventory')
      .then((data) => setCloudekaItems(data.enabled ? (data.items || []) : []))
      .catch(() => {});
  }, [catVps]);

  // HostKey cloud VPS join the main grid (page 1 only) and honour the active
  // VPS filters client-side. Sorted cheapest first by the endpoint.
  const hkVisible = (Number(pagination.page) === 1 ? hostkey : []).filter((h) => {
    const f = filters;
    if (f.search) { const q = f.search.toLowerCase(); if (!`${h.name} ${h.planCode}`.toLowerCase().includes(q)) return false; }
    if (f.minPrice && h.priceMonthlyIdr < Number(f.minPrice)) return false;
    if (f.maxPrice && h.priceMonthlyIdr > Number(f.maxPrice)) return false;
    if (f.minCpu && h.vcpu < f.minCpu) return false;
    if (f.maxCpu && h.vcpu > f.maxCpu) return false;
    if (f.minRam && h.ramMb < f.minRam) return false;
    if (f.maxRam && h.ramMb > f.maxRam) return false;
    if (f.minDisk && h.diskGb < f.minDisk) return false;
    if (f.maxDisk && h.diskGb > f.maxDisk) return false;
    if (f.featured) return false; // HostKey plans aren't "featured" seller items
    return true;
  });

  // Hetzner Cloud region cards join the main grid (page 1 only). A region card
  // is an aggregate ("from Rp X"), so it honours search + price filters but
  // hides when hardware-spec filters are active (those are per-plan concerns —
  // the region page has the full list).
  const specFilterActive = !!(filters.minCpu || filters.maxCpu || filters.minRam || filters.maxRam || filters.minDisk || filters.maxDisk);
  const cloudVisible = (Number(pagination.page) === 1 && !specFilterActive ? cloudRegions : []).filter((r) => {
    const f = filters;
    if (f.featured) return false;
    // Location filter sends one or more English country names (comma-separated
    // multi-select from /locations). Keep a region's cloud cards if its country
    // matches ANY selected country (so "Germany" keeps Falkenstein/Nuremberg).
    if (f.location) {
      const wanted = String(f.location).toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
      if (wanted.length && !wanted.includes(countryNameEn(r.country).toLowerCase())) return false;
    }
    if (f.search) {
      const q = f.search.toLowerCase();
      const name = countryName(r.country) || '';
      if (!`cloud vps ${r.city || ''} ${name} ${r.location}`.toLowerCase().includes(q)) return false;
    }
    if (f.minPrice && r.fromMonthlyIdr < Number(f.minPrice)) return false;
    if (f.maxPrice && r.fromMonthlyIdr > Number(f.maxPrice)) return false;
    return true;
  });

  // Cloudeka Deka Flexi is a single-region line (Jakarta). Like the Hetzner
  // Cloud region cards it collapses to ONE aggregate card ("from Rp X", N plans),
  // shown on page 1 only, hidden when hardware-spec filters are active. Respects
  // search + price filters. null when the line is empty/disabled.
  const cloudekaCard = (() => {
    if (Number(pagination.page) !== 1 || specFilterActive) return null;
    const f = filters;
    if (f.featured) return null;
    let items = cloudekaItems;
    if (f.location) {
      const wanted = String(f.location).toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
      if (wanted.length && !wanted.includes('indonesia')) items = [];
    }
    if (f.minPrice) items = items.filter((i) => i.monthlyIdr >= Number(f.minPrice));
    if (f.maxPrice) items = items.filter((i) => i.monthlyIdr <= Number(f.maxPrice));
    if (f.search) {
      const q = f.search.toLowerCase();
      if (!`cloudeka deka flexi vps jakarta indonesia ${items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q)) items = [];
    }
    if (!items.length) return null;
    const cheapest = items.reduce((a, b) => (b.monthlyIdr < a.monthlyIdr ? b : a));
    const minCores = Math.min(...items.map((i) => i.vcpu));
    const minRamGb = Math.min(...items.map((i) => i.ramGb));
    return { planCount: items.length, fromMonthlyIdr: cheapest.monthlyIdr, minCores, minRamGb, city: 'Jakarta', country: 'ID' };
  })();

  function countryName(code) {
    try { return new Intl.DisplayNames([locale], { type: 'region' }).of(String(code || '').toUpperCase()) || code; }
    catch { return code; }
  }
  function countryNameEn(code) {
    try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(String(code || '').toUpperCase()) || String(code || ''); }
    catch { return String(code || ''); }
  }

  // Grid order. Under "Recommended" the region cards take their ranked place among the packages
  // (the API ranks both; packages arrive by tier, then non-increasing score). Every other sort
  // keeps them first, as before.
  const gridItems = (() => {
    if (!catVps) {
      return feed.map((it) => (it.kind === 'package' ? { kind: 'pkg', pkg: it.data }
        : it.kind === 'cloud' ? { kind: 'cloud', region: it.data } : it));
    }
    const extras = [
      ...cloudVisible.map((r) => ({ kind: 'cloud', region: r, rank: cloudRanks?.[r.location] })),
      ...(cloudekaCard ? [{ kind: 'cloudeka', card: cloudekaCard }] : []),
      ...hkVisible.map((h) => ({ kind: 'hostkey', plan: h })),
    ];
    const pkgItems = packages.map((pkg) => ({ kind: 'pkg', pkg, rank: pkg.rank }));
    if (filters.sortBy !== 'recommended' || !cloudRanks) return [...extras, ...pkgItems];
    const rankOf = (it) => it.rank || { tier: 1, score: 0 };
    const queue = [...extras].sort((a, b) => rankOf(a).tier - rankOf(b).tier || rankOf(b).score - rankOf(a).score);
    const out = [];
    let j = 0;
    for (const item of pkgItems) {
      const r = rankOf(item);
      while (j < queue.length && (rankOf(queue[j]).tier < r.tier || (rankOf(queue[j]).tier === r.tier && rankOf(queue[j]).score > r.score))) out.push(queue[j++]);
      out.push(item);
    }
    return [...out, ...queue.slice(j)];
  })();

  useEffect(() => { loadPackages(); }, [filters]);

  // Meta Pixel Search — once the visitor stops typing for 1.5 s, each distinct query once
  // (no-op unless the pixel is on).
  const lastSearchSent = useRef('');
  useEffect(() => {
    const q = (filters.search || '').trim();
    if (q.length < 2 || q === lastSearchSent.current) return undefined;
    const timer = setTimeout(() => { lastSearchSent.current = q; trackSearch(q); }, 1500);
    return () => clearTimeout(timer);
  }, [filters.search]);

  // Keep the search field in sync when the URL search param changes (e.g.
  // the header search bar bounces an already-on-marketplace visitor to a
  // new query). We intentionally only mirror `search` here; the rest of the
  // params are owned by syncUrl() so this effect doesn't fight it.
  useEffect(() => {
    const urlSearch = sp?.get('search') || '';
    setFilters((f) => (f.search === urlSearch ? f : { ...f, search: urlSearch, page: 1 }));
  }, [sp]);

  // Hetzner Cloud region card — ONE card per region; clicking through opens the
  // region's plan list (/marketplace/cloud/[location]) where the buyer picks a
  // server type + OS and orders (wallet, hourly).
  function renderCloudCard(r) {
    const cname = countryName(r.country);
    return (
      <div key={`hc-${r.location}`} className={g.card}>
        <div className={g.banner} style={{ background: bannerGradient('cloud') }}>
          <div className={g.deco1} /><div className={g.deco2} />
          <div className={g.bannerTop}>
            <span className={g.bPill}>
              {r.country
                ? <img className={g.flag} src={`https://flagcdn.com/w40/${String(r.country).toLowerCase()}.png`} alt={cname} loading="lazy" />
                : <MapPin size={12} />}
              {cname}
            </span>
            <span className={g.bBadge}><Cloud size={11} strokeWidth={2.5} /> {t('typeCloud')}</span>
          </div>
          <div className={g.bannerBottom}>
            <span className={g.bPill}><Clock size={12} /> {t('cloudHourly')}</span>
            <span className={g.heartSlot}>
              <WishlistToggle
                product={{ id: `hcloud-${r.location}`, packageId: `hcloud-${r.location}`, slug: `cloud/${r.location}`, name: t('cloudCardTitle', { city: r.city || cname }), priceMonthly: r.fromMonthlyIdr, location: cname, fulfillmentType: 'HETZNER_CLOUD' }}
                style={{ background: 'rgba(255,255,255,0.22)', border: 'none', color: 'var(--text-inverse)', width: 32, height: 30, borderRadius: '8px 0 0 0' }}
              />
            </span>
          </div>
        </div>

        <div className={g.body}>
          <div className={g.sellerRow}>
            <span className={g.sellerAvatar} style={{ background: 'var(--tint-accent-bd)', color: 'var(--tint-accent-fg)' }}><Cloud size={15} strokeWidth={2} /></span>
            <div className={g.sellerInfo}>
              <div className={g.sellerNameRow}>
                <span className={g.sellerName}>{t('cloudProvider')}</span>
                <span className={g.verified}><BadgeCheck size={14} strokeWidth={2.2} /></span>
              </div>
            </div>
          </div>

          <div className={g.specsBox}>
            <span className={g.specItem}><Layers size={14} /> <span>{t('cloudPlanCount', { n: r.planCount })}</span></span>
            <span className={g.specItem}><Cpu size={14} /> <span>{t('fromPrefix')}{r.minCores} vCPU</span></span>
            <span className={g.specItem}><MemoryStick size={14} /> <span>{t('fromPrefix')}{r.minRamGb} GB</span></span>
            <span className={g.specItem}><MapPin size={14} /> <span>{cname}</span></span>
          </div>

          <div className={g.priceRow}>
            <div className={g.priceBlock}>
              <span className={g.priceFrom}>{t('startingFrom')}</span>
              <span className={g.priceMain}>
                <span className={g.priceNow}>{formatPrice(r.fromHourlyIdr)}</span>
                <span className={g.pricePer}>{t('perHour')}</span>
              </span>
              <span style={{ display: 'block', fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)', marginTop: 1 }}>≈ {formatPrice(r.fromMonthlyIdr)}{t('perMonth')}</span>
            </div>
            <Link href={`/marketplace/cloud/${r.location}`} className={g.deployBtn}>
              {t('cloudViewPlans')} <ChevronRight size={15} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Cloudeka Deka Flexi card — ONE aggregate card for the Jakarta region; clicking
  // through opens the flavor list (/marketplace/cloudeka) where the buyer picks a
  // flavor + OS and orders (wallet, monthly). Mirrors renderCloudCard.
  function renderCloudekaCard(r) {
    return (
      <div key="cloudeka-jakarta" className={g.card}>
        <div className={g.banner} style={{ background: bannerGradient('cloudeka') }}>
          <div className={g.deco1} /><div className={g.deco2} />
          <div className={g.bannerTop}>
            <span className={g.bPill}>
              <img className={g.flag} src="https://flagcdn.com/w40/id.png" alt="Indonesia" loading="lazy" />
              Indonesia
            </span>
            <span className={g.bBadge}><Cloud size={11} strokeWidth={2.5} /> {t('typeCloud')}</span>
          </div>
          <div className={g.bannerBottom}>
            <span className={g.bPill}><Clock size={12} /> {t('cloudekaMonthly')}</span>
            <span className={g.heartSlot}>
              <WishlistToggle
                product={{ id: 'cloudeka-jakarta', packageId: 'cloudeka-jakarta', slug: 'cloudeka', name: t('cloudekaCardTitle', { city: r.city }), priceMonthly: r.fromMonthlyIdr, location: 'Indonesia', fulfillmentType: 'CLOUDEKA' }}
                style={{ background: 'rgba(255,255,255,0.22)', border: 'none', color: 'var(--text-inverse)', width: 32, height: 30, borderRadius: '8px 0 0 0' }}
              />
            </span>
          </div>
        </div>

        <div className={g.body}>
          <div className={g.sellerRow}>
            <span className={g.sellerAvatar} style={{ background: 'var(--tw-indigo-100)', color: 'var(--tw-indigo-700)' }}><Cloud size={15} strokeWidth={2} /></span>
            <div className={g.sellerInfo}>
              <div className={g.sellerNameRow}>
                <span className={g.sellerName}>{t('cloudekaProvider')}</span>
                <span className={g.verified}><BadgeCheck size={14} strokeWidth={2.2} /></span>
              </div>
            </div>
          </div>

          <div className={g.specsBox}>
            <span className={g.specItem}><Layers size={14} /> <span>{t('cloudPlanCount', { n: r.planCount })}</span></span>
            <span className={g.specItem}><Cpu size={14} /> <span>{t('fromPrefix')}{r.minCores} vCPU</span></span>
            <span className={g.specItem}><MemoryStick size={14} /> <span>{t('fromPrefix')}{r.minRamGb} GB</span></span>
            <span className={g.specItem}><MapPin size={14} /> <span>{r.city}</span></span>
          </div>

          <div className={g.priceRow}>
            <div className={g.priceBlock}>
              <span className={g.priceFrom}>{t('startingFrom')}</span>
              <span className={g.priceMain}>
                <span className={g.priceNow}>{formatPrice(r.fromMonthlyIdr)}</span>
                <span className={g.pricePer}>{t('perMonth')}</span>
              </span>
            </div>
            <Link href="/marketplace/cloudeka" className={g.deployBtn}>
              {t('cloudViewPlans')} <ChevronRight size={15} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // HostKey cloud-VPS card — same grid card style as seller packages, but with a
  // Cloud badge + "coming soon" CTA (ordering opens once the reseller account is
  // approved). Display-only for now.
  function renderHostkeyCard(h) {
    return (
      <div key={h.id} className={g.card}>
        <div className={g.banner} style={{ background: bannerGradient('hostkey') }}>
          <div className={g.deco1} /><div className={g.deco2} />
          <div className={g.bannerTop}>
            <span className={g.bPill}><MapPin size={12} /> {t('hostkeyProvider')}</span>
            <span className={g.bBadge}><Cloud size={11} strokeWidth={2.5} /> {t('hostkeyBadge')}</span>
          </div>
          <div className={g.bannerBottom}>
            <span className={g.bPill}><HardDrive size={12} /> {h.diskType || 'NVMe'}</span>
            <span />
          </div>
        </div>

        <div className={g.body}>
          <div className={g.sellerRow}>
            <span className={g.sellerAvatar} style={{ background: 'var(--tw-sky-100)', color: 'var(--tw-sky-700)' }}><Cloud size={15} strokeWidth={2} /></span>
            <div className={g.sellerInfo}>
              <div className={g.sellerNameRow}>
                <span className={g.sellerName}>{t('hostkeyProvider')}</span>
              </div>
            </div>
            <span className={g.typeBadge}><Cloud size={15} /> {t('typeCloud')}</span>
          </div>

          <h3 className={g.title}>{h.name}</h3>

          <div className={g.specsBox}>
            <span className={g.specItem}><Cpu size={14} /> <span>{h.vcpu} vCPU</span></span>
            <span className={g.specItem}><MemoryStick size={14} /> <span>{formatRAM(h.ramMb)}</span></span>
            <span className={g.specItem}><HardDrive size={14} /> <span>{h.diskGb} GB</span></span>
            <span className={g.specItem}><Wifi size={14} /> <span>{t('trafficTb', { n: h.trafficTb })}</span></span>
          </div>

          <div className={g.priceRow}>
            <div className={g.priceBlock}>
              <span className={g.priceMain}>
                <span className={g.priceNow}>{formatPrice(h.priceMonthlyIdr)}</span>
                <span className={g.pricePer}>{t('perMonth')}</span>
              </span>
            </div>
            <button type="button" disabled className={`${g.deployBtn} ${g.disabled}`}>
              <Clock size={15} /> {t('hostkeySoon')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${g.designSurface} ${g.marketplaceSurface} ${hasMobileStorefront(design) ? ms.surface : ''}`} {...designAttributes(design)} data-mobile-marketplace={hasMobileStorefront(design) ? 'true' : undefined} data-mobile-marketplace-header={usesCompactMobileHeader(design) ? 'compact' : 'classic'} data-mobile-storefront={dark ? 'dark' : 'light'}>
      {hasMobileStorefront(design) && <MobileStorefront dark={dark} setTheme={setTheme} category={catVps ? 'vps' : 'all'} showHeader={usesCompactMobileHeader(design)}
        categories={[{ id: 'all', label: locale === 'id' ? 'Semua' : 'All' }, { id: 'vps', label: 'Cloud VPS' }, { id: 'bare', label: 'Bare Metal' }, { id: 'dedicated', label: t('catDedicated') }, { id: 'proxy', label: 'Proxy' }]}
        onCategoryChange={key => router.push(key === 'all' ? marketBase : key === 'vps' ? `${marketBase}?cat=vps` : `${marketBase}/${key === 'bare' ? 'bare-metal' : key}`)} />}
      <div className={hasMobileStorefront(design) ? ms.intro : undefined} style={{ marginBottom: 20 }}>
        {/* Badge + two-tone title + subtitle (left); Order History + Wishlist (right) */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ minWidth: 0 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--tint-accent-line)', background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', borderRadius: 999, padding: '5px 12px', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.4 }}>
              <Sparkles size={12} /> {t('headerBadge')}
            </span>
            <h1 style={{ margin: '14px 0 0', fontSize: 'clamp(26px, 4vw, 38px)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.08, letterSpacing: '-0.02em' }}>
              {(() => { const p = t('pageTitle').split(' '); const first = p.shift(); return (<>{first} <span style={{ color: TEAL }}>{p.join(' ')}</span></>); })()}
            </h1>
            <p style={{ margin: '12px 0 0', maxWidth: 600, fontSize: 14, lineHeight: 1.6, color: 'var(--text-tertiary)' }}>{t('pageSubtitle')}</p>
          </div>
          <div className="mp-header-actions" style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <Link href="/buyer/orders" aria-label={t('orderHistory')} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', textDecoration: 'none', background: 'transparent', border: '1px solid transparent' }}>
              <History size={16} color={TEAL} /> <span className="mp-header-actions-label">{t('orderHistory')}</span>
            </Link>
            <Link href="/buyer/wishlist" aria-label={t('wishlist')} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none', background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
              <Heart size={16} color={TEAL} /> <span className="mp-header-actions-label">{t('wishlist')}</span>
              {wishCount > 0 && <span style={{ borderRadius: 999, background: 'var(--tint-accent-bd)', color: 'var(--tint-accent-fg)', padding: '1px 7px', fontSize: 10.5, fontWeight: 800 }}>{wishCount}</span>}
            </Link>
          </div>
        </div>

      </div>

      {/* 2-column on desktop: sidebar + results. Mobile drops to one column
          and uses the drawer trigger from inside the toolbar card. */}
      <div className={`mp-layout ${g.layout}`}>
        <MarketplaceFilters
          filters={filters}
          locations={catVps ? locations : (feedLocations || [])}
          onChange={applyFilters}
          onReset={resetFilters}
        />

        {/* Results column — min-width:0 so this grid child shrinks to its
            track width instead of ballooning to its intrinsic content size,
            which would otherwise let the card grid render 2 columns and
            overflow the viewport horizontally on mobile. */}
        <div className="mp-results" style={{ minWidth: 0 }}>

      {/* Lovable-style unified toolbar card: category underline tabs +
          controls row (search / sort / history) + count + active filter
          chips. Grouping these into one card matches Lovable's marketplace
          shell so tabs, filters, and results read as one control surface. */}
      <div className={styles.mktToolbarCard}>
        <div className={hasMobileStorefront(design) ? ms.categories : undefined}><CategoryTabs active={catVps ? 'vps' : 'all'} /></div>

        <div className={styles.toolbar} style={{ marginTop: 14 }}>
          <div className={styles.searchWrapper}>
            <span className={styles.searchIconLeft}>
              <Search size={18} />
            </span>
            <input
              type="text"
              className={styles.searchInputIcon}
              placeholder={t('searchPlaceholder')}
              value={filters.search}
              onChange={(e) => applyFilters({ ...filters, search: e.target.value, page: 1 })}
            />
          </div>

          <select
            aria-label={t('sortLabel')}
            className={`${styles.filterSelect} mp-sort`}
            value={filters.sortBy}
            onChange={(e) => applyFilters({ ...filters, sortBy: e.target.value, page: 1 })}
          >
            <option value="recommended">{t('sortRecommended')}</option>
            <option value="newest">{t('sortNewest')}</option>
            <option value="rating">{t('sortRating')}</option>
            <option value="price_asc">{t('sortPriceLow')}</option>
            <option value="price_desc">{t('sortPriceHigh')}</option>
            <option value="popular">{t('sortPopular')}</option>
          </select>

          <Link
            href="/marketplace/recently-viewed"
            className={styles.filterSelect}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: 'auto', textDecoration: 'none', color: 'inherit', cursor: 'pointer' }}
            title={t('history')}
          >
            <Clock size={16} /> {t('history')}
          </Link>

          {/* Grid / List view toggle — Lovable-style segmented icon buttons.
              Hidden on mobile since list-mode CSS is desktop-only (≥768px). */}
          {!hasRepositoryCards(design) && <div className="mktViewToggle" style={{
            alignItems: 'center',
            height: 40, padding: 3,
            border: '1px solid var(--border-color)', borderRadius: 12, background: 'var(--bg-card)',
          }}>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label={t('viewGrid')}
              aria-pressed={viewMode === 'grid'}
              title={t('viewGrid')}
              style={{
                display: 'grid', placeItems: 'center',
                height: 32, width: 32, border: 0, borderRadius: 8,
                background: viewMode === 'grid' ? 'rgba(15,23,42,0.06)' : 'transparent',
                color: viewMode === 'grid' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                cursor: 'pointer',
              }}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label={t('viewList')}
              aria-pressed={viewMode === 'list'}
              title={t('viewList')}
              style={{
                display: 'grid', placeItems: 'center',
                height: 32, width: 32, border: 0, borderRadius: 8,
                background: viewMode === 'list' ? 'rgba(15,23,42,0.06)' : 'transparent',
                color: viewMode === 'list' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                cursor: 'pointer',
              }}
            >
              <List size={16} />
            </button>
          </div>}
        </div>

        {/* Count + active filter chips row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
            {loading ? t('loading') : t.rich('resultsCount', { n: pagination.total ?? packages.length, strong: (c) => <strong style={{ color: 'var(--text-primary)' }}>{c}</strong> })}
          </span>
          {hasActiveFilters(filters) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>
              {filters.location && <FilterChip label={t('filterChipLocation', { value: String(filters.location).split(',').map((s) => s.trim()).filter(Boolean).join(', ') })} onClear={() => clearFilterKey('location')} />}
              {(filters.minPrice || filters.maxPrice) && (
                <FilterChip
                  label={t('filterChipPrice', { value: `${filters.minPrice ? formatPrice(Number(filters.minPrice)) : '0'} – ${filters.maxPrice ? formatPrice(Number(filters.maxPrice)) : '∞'}` })}
                  onClear={() => clearFilterKey('price')}
                />
              )}
              {(filters.minCpu || filters.maxCpu) && (
                <FilterChip
                  label={t('filterChipCpu', { value: `${filters.minCpu || 1}${filters.maxCpu ? `–${filters.maxCpu}` : '+'}` })}
                  onClear={() => clearFilterKey('cpu')}
                />
              )}
              {(filters.minRam || filters.maxRam) && (
                <FilterChip
                  label={t('filterChipRam', { value: `${filters.minRam ? formatRAM(filters.minRam) : '1 GB'}${filters.maxRam ? `–${formatRAM(filters.maxRam)}` : '+'}` })}
                  onClear={() => clearFilterKey('ram')}
                />
              )}
              {(filters.minDisk || filters.maxDisk) && (
                <FilterChip
                  label={t('filterChipDisk', { value: `${filters.minDisk || 0}–${filters.maxDisk || '∞'} GB` })}
                  onClear={() => clearFilterKey('disk')}
                />
              )}
              {filters.inStock && <FilterChip label={t('filterChipInStock')} onClear={() => clearFilterKey('inStock')} />}
              {filters.featured && <FilterChip label={t('filterChipFeatured')} onClear={() => clearFilterKey('featured')} />}
              <button
                onClick={resetFilters}
                style={{
                  background: 'transparent', color: 'var(--tw-red-700)',
                  border: '1px dashed var(--tw-red-300)', borderRadius: 999,
                  padding: '4px 10px', fontSize: 11, fontWeight: 600,
                  cursor: 'pointer',
                }}
              >{t('resetAll')}</button>
            </div>
          )}
        </div>
      </div>

      <h2 className="sr-only">{t('plansHeading')}</h2>

      {loading ? (
        // Render skeleton cards in the same grid the real cards will land
        // in — keeps column count + gap identical so there's no shift when
        // the data fills in.
        <div className={`${g.grid} ${viewMode === 'list' ? g.gridList : ''}`}>
          <ProductGridSkeleton count={9} />
        </div>
      ) : gridItems.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Search size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyDesc')}</div>
          </div>
        </div>
      ) : (
        <>
          <MobileCatalog items={gridItems} config={mobileConfig} />
          {hasRepositoryCards(design) ? <RepositoryCatalog items={gridItems} config={design} uniformCards /> : <div className={`${g.grid} ${g.standardCards} ${viewMode === 'list' ? g.gridList : ''} ${hasMobileCards(design) ? 'nodekpt-desktop-catalog' : ''}`}
            data-desktop-grid={design.template === 'studio' ? true : undefined} data-desktop-columns={design.template === 'studio' ? desktopColumns : undefined}
            role={fixedColumns ? 'region' : undefined} tabIndex={fixedColumns ? 0 : undefined} aria-label={fixedColumns ? sd('desktopGridLabel') : undefined}>
            {gridItems.map((item) => {
              if (item.kind === 'cloud') return renderCloudCard(item.region);
              if (item.kind === 'cloudeka') return renderCloudekaCard(item.card);
              if (item.kind === 'hostkey') return renderHostkeyCard(item.plan);
              if (item.kind === 'proxy') return <ProxyFeedCard key={item.key} product={item.data} />;
              if (item.kind === 'proxy711') return <Proxy711FeedCard key={item.key} product={item.data} />;
              if (item.kind === 'dedicated') return <DedicatedFeedCard key={item.key} server={item.data} />;
              if (item.kind === 'baremetal') return <BareMetalFeedCard key={item.key} item={item.data} />;
              const { pkg } = item;
              // VARIANT products carry multiple selectable plans. The card-level
              // spec + price columns are a "starting from" summary derived from
              // the cheapest active variant on the backend — surfacing that
              // here prevents buyers from misreading the cheapest spec as the
              // only option.
              const isVariant = pkg.productType === 'VARIANT';
              const isProxy = isProxyItem(pkg);
              const variantsCount = pkg._count?.variants ?? pkg.variants?.length ?? 0;
              const categoryImage = design.template === 'studio' && design.thumbnails ? design.images[isProxyItem(pkg) ? 'proxy' : 'vps'] : null;
              const cover = categoryImage && !design.useProductImages ? categoryImage : (pkg.images?.[0]?.url || categoryImage);
              const proxyIps = pkg.proxyConfig?.numberOfIps;
              // Each proxy line has its own storefront (proxyStorefrontPath), so a
              // 711 card can never link into the 9proxy detail route.
              const detailHref = isProxy
                ? `${proxyStorefrontPath(pkg.fulfillmentType)}/${pkg.slug || pkg.id}`
                : `/marketplace/${pkg.slug || pkg.id}`;
              // The tick marks NodeKPT's own lines (platform-only fulfilment types, proxies). Third-party
              // seller identity is not verified — kycStatus is APPROVED for every seller since KYC was dropped.
              const official = isProxy || (!!pkg.fulfillmentType && !SELLER_FULFILLMENT.has(pkg.fulfillmentType));
              const displayedRating = cardRating(pkg);
              const showRating = !isProxy && displayedRating.rating > 0;
              const sellerName = isProxy ? '9proxy' : (pkg.seller?.storeName || '-');
              const isPremium = pkg.premiumUntil && new Date(pkg.premiumUntil) > new Date();
              // orderable=false: checkout would refuse it (e.g. no usable node), so it reads as sold out.
              const stockLeft = pkg.orderable === false ? 0 : pkg.stock;
              const outOfStock = !isProxy && stockLeft === 0;
              const kind = isProxy ? 'proxy' : isVariant ? 'variant' : 'default';
              const countryText = isProxy ? '' : countryOnly(pkg.location);
              const cc = isProxy ? null : countryCodeFromLocation(countryText);
              const os = isProxy ? null : prettyOs(pkg.osTemplates);
              const locLabel = isProxy ? t('cloudProviderResidential') : (countryText || '—');
              const typeLabel = isProxy ? t('typeProxy') : isVariant ? t('typeVariant') : t('typeVps');
              // All-time sold count (same number as the homepage card); _count.orders is only the last 7 days.
              const sold = Number(pkg.soldTotal) || 0;
              const bwTb = !isProxy && pkg.bandwidthGb ? (pkg.bandwidthGb >= 1000 ? `${(pkg.bandwidthGb / 1000).toFixed(pkg.bandwidthGb % 1000 === 0 ? 0 : 1)} TB` : `${pkg.bandwidthGb} GB`) : null;
              const promoPrice = pkg.promo
                ? (pkg.promo.type === 'PERCENT'
                    ? Math.round(Number(pkg.priceMonthly) * (1 - Number(pkg.promo.value) / 100))
                    : Math.max(0, Number(pkg.priceMonthly) - Number(pkg.promo.value)))
                : null;
              return (
              <div key={pkg.id} className={g.card}>

                {/* Banner: gradient (or cover) + location, popular/promo, OS, heart */}
                <div className={g.banner} style={cover ? undefined : { background: bannerGradient(kind) }}>
                  {cover ? (
                    <><img className={g.bannerCover} src={cover.startsWith('/design/') ? cover : absUrl(cover)} alt={pkg.images?.[0]?.alt || ''} loading="lazy" decoding="async" /><div className={g.bannerScrim} /></>
                  ) : (
                    <><div className={g.deco1} /><div className={g.deco2} /></>
                  )}
                  <div className={g.bannerTop}>
                    <span className={g.bPill}>
                      {cc ? <img className={g.flag} src={`https://flagcdn.com/w40/${cc}.png`} alt={locLabel} loading="lazy" /> : <MapPin size={12} />}
                      {locLabel}
                    </span>
                    {pkg.promo ? (
                      <span className={`${g.bBadge} ${g.bBadgePink}`}>{pkg.promo.label}</span>
                    ) : pkg.isFeatured ? (
                      <span className={g.bBadge}><TrendingUp size={11} strokeWidth={2.5} /> {t('popular')}</span>
                    ) : isPremium ? (
                      <span className={`${g.bBadge} ${g.bBadgeAmber}`}><Sparkles size={11} strokeWidth={2.5} /> Premium</span>
                    ) : null}
                  </div>
                  {pkg.deal && <DealBadge deal={pkg.deal} style={{ position: 'absolute', left: 10, top: 40, zIndex: 2 }} />}
                  <div className={g.bannerBottom}>
                    {os ? <span className={g.bPill}><Server size={12} /> {os}</span> : <span />}
                    <span className={g.heartSlot}>
                      <WishlistToggle product={pkg} style={{ background: 'rgba(255,255,255,0.22)', border: 'none', color: 'var(--text-inverse)', width: 32, height: 30, borderRadius: '8px 0 0 0' }} />
                    </span>
                  </div>
                </div>

                <div className={g.body}>
                  <div className={g.sellerRow}>
                    <span className={g.sellerAvatar} style={isProxy ? { background: 'var(--tint-proxy-bg)', color: 'var(--tint-proxy-fg)' } : undefined}>
                      {isProxy ? <Globe size={15} strokeWidth={2} /> : initials(sellerName)}
                    </span>
                    <div className={g.sellerInfo}>
                      <div className={g.sellerNameRow}>
                        <span className={g.sellerName}>{sellerName}</span>
                        {official && <span className={g.verified}><BadgeCheck size={14} strokeWidth={2.2} /></span>}
                        {/* Supplier code (WH/HH/HZ…). Every resold product is
                            white-labeled "KPT Cloud …", so the same location can
                            carry two suppliers' lines and the name can't tell
                            them apart. Own products render nothing. */}
                        {(() => {
                          const ps = providerShort(pkg.fulfillmentType);
                          return ps ? (
                            <span title={ps.label} style={{
                              flexShrink: 0, fontSize: 9.5, fontWeight: 800, letterSpacing: '.04em',
                              padding: '1px 5px', borderRadius: 4, background: ps.bg, color: ps.fg,
                              border: `1px solid color-mix(in srgb, ${ps.fg} 13%, transparent)`,
                            }}>{ps.short}</span>
                          ) : null;
                        })()}
                      </div>
                      {showRating && (
                        <span className={g.sellerRating}><Star size={12} fill="#f59e0b" /> {displayedRating.rating.toFixed(1)}{displayedRating.reviewCount > 0 && ` (${displayedRating.reviewCount})`}</span>
                      )}
                    </div>
                    <span className={g.typeBadge}>
                      {isProxy ? <Globe size={15} /> : isVariant ? <Layers size={15} /> : <Server size={15} />} {typeLabel}
                    </span>
                  </div>

                  <h3 className={g.title}>
                    <Link href={detailHref}>{pkg.name}</Link>
                  </h3>

                  {isProxy ? (
                    <div className={g.specsBox}>
                      <span className={g.specItem}><Globe size={14} /> <span>{t('proxyIp', { count: proxyIps || '—' })}</span></span>
                      <span className={g.specItem}><Sparkles size={14} /> <span>{t('proxyUnlimited')}</span></span>
                      <span className={g.specItem}><Clock size={14} /> <span>{t('proxyAuto')}</span></span>
                      <span className={g.specItem}><BadgeCheck size={14} /> <span>{t('proxyRedeem')}</span></span>
                    </div>
                  ) : (
                    <div className={g.specsBox}>
                      <span className={g.specItem}><Cpu size={14} /> <span>{isVariant && t('fromPrefix')}{pkg.vcpu} vCPU</span></span>
                      <span className={g.specItem}><MemoryStick size={14} /> <span>{isVariant && t('fromPrefix')}{formatRAM(pkg.ramMb)}</span></span>
                      <span className={g.specItem}><HardDrive size={14} /> <span>{isVariant && t('fromPrefix')}{pkg.diskGb} GB</span></span>
                      <span className={g.specItem}>{bwTb ? <><Wifi size={14} /> <span>{bwTb}</span></> : <><MapPin size={14} /> <span>{countryText || '—'}</span></>}</span>
                    </div>
                  )}



                  <div className={g.priceRow}>
                    <div className={g.priceBlock}>
                      {(isVariant && !isProxy) && <span className={g.priceFrom}>{t('startingFrom')}</span>}
                      {/* Seller price promotion (automatic) wins over a code promo for the shown price. */}
                      <DealSwitch deal={pkg.deal} render={(d) => (
                        <>
                          <span className={g.priceMain}>
                            <span className={g.priceNow} style={{ color: 'var(--accent-deal)' }}>{formatPrice(d.fromPriceAfter)}</span>
                            <span className={g.pricePer}>{isProxy ? t('oneTime') : t('perMonth')}</span>
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <span className={g.priceOld}>{formatPrice(d.fromPrice)}</span>
                            {/* The corner badge is a voucher on top of this price: say so. */}
                            {pkg.promo && <span className={g.priceCode}>{t('extraCode', { code: pkg.promo.code })}</span>}
                          </span>
                        </>
                      )}>
                        <span className={g.priceMain}>
                          <span className={g.priceNow}>{formatPrice(promoPrice ?? Number(pkg.priceMonthly))}</span>
                          <span className={g.pricePer}>{isProxy ? t('oneTime') : t('perMonth')}</span>
                        </span>
                        {promoPrice != null && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <span className={g.priceOld}>{formatPrice(Number(pkg.priceMonthly))}</span>
                            <span className={g.priceCode}>{t('withCode', { code: pkg.promo.code })}</span>
                          </span>
                        )}
                      </DealSwitch>
                    </div>
                    {!isProxy && !isVariant && stockLeft > 0 ? (
                      <button type="button" title={t('addToCartAria')} onClick={() => quickAdd(pkg)} className={g.deployBtn}>
                        <ShoppingCart size={15} /> {t('deploy')}
                      </button>
                    ) : (
                      <Link href={detailHref} className={`${g.deployBtn}${outOfStock ? ` ${g.disabled}` : ''}`}>
                        {isVariant ? <><Layers size={15} /> {t('viewPlans')}</> : <><ShoppingCart size={15} /> {t('deploy')}</>}
                      </Link>
                    )}
                  </div>

                  {(
                    <div className={g.compareRow}>
                      <span className={g.compareLeft}>
                        {!isProxy && <CompareToggle product={pkg} />}
                        {!isProxy && <Link href={detailHref} className={g.compareLabel} style={{ textDecoration: 'none' }}>{t('viewDetailsShort')}</Link>}
                      </span>
                  <span className={g.stockSummary}>
                    {isProxy ? (
                      <span className={g.stockOk}>{t('ready')}</span>
                    ) : (
                      <span className={stockLeft > 10 ? g.stockOk : stockLeft > 0 ? g.stockLow : g.stockOut}>
                        {/* 999999 is a seller's "unlimited" — 999+ instead of six digits. */}
                        {stockLeft > 0 ? t('inStockCount', { count: stockLeft > 999 ? '999+' : stockLeft }) : t('outOfStockShort')}
                      </span>
                    )}
                  </span>
                      {sold > 0 && <span className={g.soldText}>{t('soldCount', { n: sold })}</span>}
                    </div>
                  )}
                </div>

              </div>
              );
            })}
          </div>}

          {/* Pagination: windowed (1 … 4 5 6 … 34) so long catalogues fit a phone; arrows only below 480px. */}
          {pagination.totalPages > 1 && (
            <div className={`${styles.pagination} mktPager`}>
              <button
                className={styles.pageBtn}
                disabled={filters.page <= 1}
                aria-label={t('prev')}
                onClick={() => applyFilters({ ...filters, page: filters.page - 1 })}
              >
                <ChevronLeft size={14} style={{ verticalAlign: '-2px' }} /><span className="mktPagerLabel"> {t('prev')}</span>
              </button>
              {pageWindow(filters.page, pagination.totalPages).map((p, i) => (p === '…' ? (
                <span key={`gap-${i}`} aria-hidden="true" style={{ color: 'var(--text-tertiary)', padding: '0 2px' }}>…</span>
              ) : (
                <button
                  key={p}
                  className={`${styles.pageBtn} ${filters.page === p ? styles.pageBtnActive : ''}`}
                  aria-current={filters.page === p ? 'page' : undefined}
                  onClick={() => applyFilters({ ...filters, page: p })}
                >
                  {p}
                </button>
              )))}
              <button
                className={styles.pageBtn}
                disabled={filters.page >= pagination.totalPages}
                aria-label={t('next')}
                onClick={() => applyFilters({ ...filters, page: filters.page + 1 })}
              >
                <span className="mktPagerLabel">{t('next')} </span><ChevronRight size={14} style={{ verticalAlign: '-2px' }} />
              </button>
            </div>
          )}
        </>
      )}
        </div>
      </div>

      <style jsx>{`
        /* Grid/List toggle only makes sense at ≥768 where list CSS applies. */
        :global(.mktViewToggle) { display: inline-flex; }
        :global(.mktPager) { flex-wrap: wrap; }
        @media (max-width: 480px) {
          :global(.mktPager) { gap: 4px !important; }
          :global(.mktPager button) { padding: 0.45rem 0.6rem !important; min-width: 34px; }
          :global(.mktPagerLabel) { display: none; }
        }
        @media (max-width: 768px) {
          :global(.mktViewToggle) { display: none !important; }
        }
        /* Phones: sort select fills the row next to the History link instead of
           leaving a gap and pushing the link onto a third row. */
        @media (max-width: 640px) {
          :global(.mp-sort) { flex: 1 1 160px; min-width: 0; }
        }
        /* On very narrow screens the icons alone suffice — hides text labels
           so Order History + Wishlist chips stay compact. */
        @media (max-width: 480px) {
          :global(.mp-header-actions-label) { display: none; }
        }

      `}</style>
    </div>
  );
}

function FilterChip({ label, onClear }) {
  const t = useTranslations('marketplace');
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)',
      border: '1px solid var(--tint-accent-line)',
      borderRadius: 999, padding: '4px 4px 4px 12px',
      fontSize: 11, fontWeight: 600,
    }}>
      {label}
      <button
        onClick={onClear}
        aria-label={t('filterChipRemove', { label })}
        style={{
          background: 'var(--accent-primary)', color: 'var(--text-inverse)', border: 'none',
          borderRadius: '50%', width: 24, height: 24,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', padding: 0,
        }}
      >
        <X size={12} strokeWidth={3} />
      </button>
    </span>
  );
}
