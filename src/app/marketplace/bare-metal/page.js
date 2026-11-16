'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Server, Cpu, Gpu, Layers, MemoryStick, HardDrive, MapPin, Network, RefreshCw, ChevronLeft, ChevronRight, Loader2, X, Wallet, ShoppingCart, Zap, Database, Sparkles, Clock } from 'lucide-react';
import { api } from '../../lib/api';
import { tbifyDisk } from '../../lib/diskTb';
import OsSelect from '../../components/OsSelect';
import { useAuth } from '../../components/AuthProvider';
import { useToast } from '../../components/Toast';
import BareMetalFilters from '../../components/BareMetalFilters';
import MobileFilterSheet from '../../components/MobileFilterSheet';
import CategoryTabs from '../../components/CategoryTabs';
import EscapeToClose from '../../components/EscapeToClose';
import { useMarketplaceBase } from '../../lib/marketplaceBase';
import { regionName } from '../../lib/countryFlag';
import { trackViewContent, trackInitiateCheckout } from '../../lib/adEvents';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = 'var(--accent-primary)';
const REFRESH_MS = 20_000;
// The card grid shows 1–3 columns (auto-fill, 270px min, beside the 280px
// filter sidebar). 24 divides evenly by each, so a full page never ends on a
// half-empty row. Backend clamps pageSize to 6–48.
const PAGE_SIZE = 24;

// Filter keys that round-trip through the URL so reloads / shares keep the view.
// Mirrors the BareMetalFilters shape { q, country, driveType, min/maxRam,
// min/maxDisk, min/maxIdr }.
const FILTER_KEYS = ['q', 'country', 'driveType', 'minRam', 'maxRam', 'minDisk', 'maxDisk', 'minIdr', 'maxIdr'];

function filtersFromParams(sp) {
  const f = {};
  if (!sp) return f;
  for (const k of FILTER_KEYS) { const v = sp.get(k); if (v !== null && v !== '') f[k] = v; }
  return f;
}

function filtersToParams(f, p) {
  const params = new URLSearchParams();
  for (const k of FILTER_KEYS) { const v = f[k]; if (v !== undefined && v !== null && v !== '') params.set(k, String(v)); }
  if (p && p > 1) params.set('page', String(p));
  return params;
}

// Country name → ISO 3166-1 alpha-2 (for flag icons). Covers every country the
// bare-metal providers serve; unknown names fall back to a generic pin.
const COUNTRY_CODE = {
  'Australia': 'au', 'Canada': 'ca', 'Finland': 'fi', 'France': 'fr', 'Germany': 'de',
  'Poland': 'pl', 'Singapore': 'sg', 'United Kingdom': 'gb', 'United States': 'us',
  'India': 'in', 'Netherlands': 'nl', 'Spain': 'es', 'Italy': 'it', 'Portugal': 'pt',
};

/**
 * GPU shown for a server, or null — only graphics that actually appear in Windows
 * Task Manager on these servers:
 *   - Hetzner dedicated GPU: Ryzen 7 3700X / 1700X (incl. PRO) → GeForce GT 710.
 *   - Intel Core (i3/i5/i7/i9) iGPU — except "F"/"KF" (none) and HEDT "X".
 * Xeon iGPUs (video goes through the server BMC) and the basic Ryzen 7000/9000
 * display iGPU don't surface as a usable GPU here, so they're excluded.
 */
function gpuOf(it) {
  // New servers (standard catalog) state their GPU in the catalog itself.
  if (it?.provider === 'new') return it.gpu || null;
  const cpu = String(it?.cpu || '');

  // Hetzner dedicated-GPU line.
  if (it?.provider !== 'kimsufi' && /ryzen\s*7\s*(?:pro\s*)?(?:3700x|1700x)/i.test(cpu)) return 'Nvidia GeForce GT 710';

  // Intel Core integrated graphics.
  const core = /\bi[3579]-(\d{3,5})([a-z]*)/i.exec(cpu);
  if (core) {
    if (/F|X/.test((core[2] || '').toUpperCase())) return null; // F/KF none, X = HEDT
    const d = core[1];
    const gen = d.length >= 5 ? parseInt(d.slice(0, 2), 10) : parseInt(d.slice(0, 1), 10);
    if (gen <= 6) return 'Intel HD Graphics 530';
    if (gen === 7) return 'Intel HD Graphics 630';
    if (gen <= 10) return 'Intel UHD Graphics 630';
    if (gen === 11) return 'Intel UHD Graphics 750';
    if (gen <= 14) return 'Intel UHD Graphics 770';
    return 'Intel UHD Graphics';
  }

  return null;
}

// Split a combined disk string into its separate drives so HDD / SSD / NVMe
// groups render on their own line with their own icon instead of one mixed
// blob. Segments are joined by "+" upstream, e.g.
//   "2× 2048 GB ENT.HDD + 2×512 GB NVMe SSD" → [HDD group, NVMe group].
function parseDisks(diskText) {
  if (!diskText) return [];
  return String(diskText)
    .split('+')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((raw) => {
      const u = raw.toUpperCase();
      // NVMe is a kind of SSD, so check it first (most specific → least).
      const type = u.includes('NVME') ? 'NVMe'
        : u.includes('SSD') ? 'SSD'
        : (u.includes('HDD') || u.includes('SATA') || u.includes('SAS')) ? 'HDD'
        : 'HDD';
      // Tidy the raw Hetzner disk string: strip non-disk server flags that leak
      // into hdd_text (INIC = Intel NIC, GPU = has GPU, ECC = ECC RAM), fix NVMe
      // casing, normalise the "×" multiplier, drop ".00" and add a space before
      // GB/TB. Real disk qualifiers (ENT, DC, SATA, M.2, …) are kept.
      // tbifyDisk() renders a ≥1 TB drive as Hetzner labels it ("1966 GB" → "1.92 TB").
      const text = tbifyDisk(raw
        .replace(/\b(INIC|GPU|ECC)\b/gi, '')
        .replace(/\bNVME\b/gi, 'NVMe')
        .replace(/(\d)\s*[x×]\s*(\d)/g, '$1× $2')
        .replace(/(\.0+)(?=\s*(?:GB|TB)\b)/gi, '')
        .replace(/(\d)\s*(GB|TB)\b/gi, '$1 $2')
        .replace(/\s{2,}/g, ' ')
        .trim());
      return { text, type };
    });
}

// Distinct icon per storage type — HDD (spinning), SSD (flash), NVMe (fastest).
function DiskIcon({ type }) {
  if (type === 'NVMe') return <Zap size={14} color={TEAL} />;
  if (type === 'SSD') return <Database size={14} color={TEAL} />;
  return <HardDrive size={14} color={TEAL} />;
}

function CountryFlag({ name, w = 18 }) {
  const code = COUNTRY_CODE[name];
  if (!code) return <MapPin size={14} color={TEAL} />;
  // flagcdn's width-only endpoint (w40) keeps a valid aspect ratio at any display
  // size — the fixed WxH endpoint 404s on non-4:3 dimensions.
  return (
    <img src={`https://flagcdn.com/w40/${code}.png`} alt={name} width={w} height={Math.round(w * 0.75)}
      style={{ borderRadius: 2, objectFit: 'cover', boxShadow: '0 0 0 1px rgba(15,23,42,0.08)', flexShrink: 0 }} loading="lazy" />
  );
}

const modalSelect = {
  width: '100%', padding: '10px 34px 10px 12px', backgroundColor: 'var(--bg-primary)',
  border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, fontWeight: 500, color: 'var(--text-primary)',
  outline: 'none', cursor: 'pointer', appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat', backgroundPosition: 'right 11px center', backgroundSize: '15px',
};

export default function BareMetalCatalogPage() {
  const router = useRouter();
  const marketBase = useMarketplaceBase();
  const sp = useSearchParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const t = useTranslations('bareMetal');
  const locale = useLocale();
  // Seed filters + page from the URL so a reload / shared link keeps the same
  // view (e.g. ?q=i9 stays applied). Lazy initializers run once on mount.
  const [filters, setFilters] = useState(() => filtersFromParams(sp));
  const [page, setPage] = useState(() => parseInt(sp?.get('page') || '1', 10) || 1);
  const [data, setData] = useState({ enabled: true, inventory: [], total: 0, totalPages: 1, facets: { countries: [], driveTypes: [], currencies: {}, ram: {}, disk: {} } });
  const [loading, setLoading] = useState(true);
  const [navigating, setNavigating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [buying, setBuying] = useState(null);
  const [confirmItem, setConfirmItem] = useState(null);
  const [osOptions, setOsOptions] = useState([]);
  const [winFee, setWinFee] = useState(0);
  const [minHoldHours, setMinHoldHours] = useState(24);
  const [minDepositHours, setMinDepositHours] = useState(3);
  const [newDeliveryHours, setNewDeliveryHours] = useState(48);
  const [newLoc, setNewLoc] = useState(''); // new server: chosen location code (FSN1 / NBG1 / HEL1)
  const [selOs, setSelOs] = useState('');
  const [hostname, setHostname] = useState('');
  const [cfg, setCfg] = useState({ memory: '', storage: '', bandwidth: '', datacenter: '' }); // Kimsufi config picks
  // Kimsufi (monthly) has its own Linux-only OS catalogue + default.
  const [kimsufiOs, setKimsufiOs] = useState([]);
  const [kimsufiDefaultOs, setKimsufiDefaultOs] = useState('');

  const isMonthly = confirmItem?.billing === 'monthly';
  const isVultr = confirmItem?.provider === 'vultr';
  // New server (standard catalog): priced per location + a one-time setup fee paid upfront.
  const isNew = confirmItem?.provider === 'new';
  const newLocObj = isNew ? ((confirmItem.locations || []).find((l) => l.code === newLoc) || confirmItem.locations?.[0] || null) : null;
  const newHourly = newLocObj?.hourlyIdr ?? confirmItem?.hourlyIdr ?? 0;
  const newSetup = newLocObj?.setupIdr ?? confirmItem?.setupIdr ?? 0;
  const newCap = newLocObj?.monthlyIdrCap ?? confirmItem?.monthlyIdrCap ?? null;
  const newHoldHours = Math.max(minDepositHours, minHoldHours);
  const activeOsOptions = isMonthly ? kimsufiOs : osOptions;
  // Configurable upgrades (Kimsufi monthly): RAM / storage / bandwidth options.
  const kOpts = isMonthly ? (confirmItem?.options || {}) : {};
  const optOf = (fam, code) => (kOpts[fam] || []).find((o) => o.code === code) || (kOpts[fam] || [])[0] || null;
  const selMem = optOf('memory', cfg.memory);
  const selSto = optOf('storage', cfg.storage);
  const selBw = optOf('bandwidth', cfg.bandwidth);
  // Locations available for the CHOSEN storage (per-option stock from the API).
  const selLocations = isMonthly ? (selSto?.locations || []) : [];
  const selLoc = selLocations.find((l) => l.dc === cfg.datacenter) || null;
  const selCountry = (isNew && newLocObj?.country) || selLoc?.country || confirmItem?.country;
  const selLocLabel = isNew && newLocObj
    ? `${newLocObj.label}, ${regionName(COUNTRY_CODE[newLocObj.country], locale) || newLocObj.country}`
    : (selLoc?.label || selCountry);
  const cfgDelta = (selMem?.idrDelta || 0) + (selSto?.idrDelta || 0) + (selBw?.idrDelta || 0);
  // Spec shown in the modal tracks the chosen config (monthly) so it never lies.
  const dispRam = isMonthly && selMem ? selMem.ramGb : confirmItem?.ramGb;
  const dispDisk = isMonthly && selSto ? selSto.label : confirmItem?.diskText;
  // Windows (monthly) carries an OVH license surcharge — fold it into the shown price.
  const selOsObj = activeOsOptions.find((o) => o.id === selOs) || null;
  const selIsWindows = selOsObj?.type === 'windows';
  const monthlyWithOs = (confirmItem?.monthlyIdr || 0) + cfgDelta + (isMonthly && selIsWindows ? (confirmItem?.winLicenseIdr || 0) : 0);

  useEffect(() => {
    api.get('/api/metal/os-options')
      .then((d) => { setOsOptions(d.options || []); setWinFee(Number(d.windowsInstallFeeIdr || 0)); setMinHoldHours(Number.isFinite(Number(d.minHoldHours)) ? Number(d.minHoldHours) : 24); if (Number(d.minDepositHours) > 0) setMinDepositHours(Number(d.minDepositHours)); if (Number(d.newDeliveryTimeoutHours) > 0) setNewDeliveryHours(Number(d.newDeliveryTimeoutHours)); setSelOs((cur) => cur || d.defaultOs || d.options?.[0]?.id || ''); })
      .catch(() => {});
    api.get('/api/kimsufi/os-options')
      .then((d) => { setKimsufiOs(d.options || []); setKimsufiDefaultOs(d.defaultOs || d.options?.[0]?.id || ''); })
      .catch(() => {});
  }, []);

  // When opening a server whose hardware can't run Windows, drop a Windows
  // selection back to Linux so the (hidden) option can't be ordered.
  useEffect(() => {
    if (confirmItem && confirmItem.windowsCompatible === false) {
      const cur = osOptions.find((o) => o.id === selOs);
      if (cur?.type === 'windows') setSelOs(osOptions.find((o) => o.type !== 'windows')?.id || '');
    }
  }, [confirmItem]); // eslint-disable-line react-hooks/exhaustive-deps

  const qs = useCallback(() => {
    const p = new URLSearchParams();
    p.set('page', String(page));
    p.set('pageSize', String(PAGE_SIZE));
    for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
    return p.toString();
  }, [filters, page]);

  // A filter/page change retires every request from the previous view, including
  // its background refresh. Late responses must never undo Reset or navigation.
  useEffect(() => {
    let cancelled = false;
    let requestNumber = 0;
    setNavigating(true);
    setRefreshing(false);
    const fetchCurrent = async (background = false) => {
      const request = ++requestNumber;
      if (background) setRefreshing(true);
      try {
        const result = await api.get(`/api/bare-metal/inventory?${qs()}`);
        if (!cancelled && request === requestNumber) setData(result);
      } catch { /* the next automatic refresh retries a transient failure */ }
      finally {
        if (!cancelled && request === requestNumber) {
          setNavigating(false);
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    fetchCurrent();
    const timer = setInterval(() => fetchCurrent(true), REFRESH_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, [qs]);

  // Reflect filters + page into the URL (replace, not push, so the back button
  // isn't spammed). Drops empty values + page=1 to keep the URL tidy.
  const syncUrl = useCallback((f, p) => {
    const q = filtersToParams(f, p).toString();
    router.replace(`${marketBase}/bare-metal${q ? `?${q}` : ''}`, { scroll: false });
  }, [router, marketBase]);

  const applyFilters = (f) => { setFilters(f); setPage(1); syncUrl(f, 1); };
  const goPage = (p) => { setPage(p); syncUrl(filters, p); if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' }); };

  function openConfirm(item) {
    // Meta Pixel ViewContent (no-op unless the pixel is on) — the popup is this line's product view.
    trackViewContent({ id: String(item.id).split('::')[0], name: item.cpu || item.name, price: item.monthlyIdr, category: 'Bare metal' });
    if (!user) { router.push(`/auth/login?next=${encodeURIComponent('/marketplace/bare-metal')}`); return; }
    setHostname('');
    // Vultr metal: no per-config options; OS defaults to Linux server-side.
    if (item.provider === 'vultr') { setSelOs(''); setConfirmItem(item); return; }
    // New server: start on the cheapest location.
    if (item.provider === 'new') {
      const cheapest = (item.locations || []).slice().sort((a, b) => (a.monthlyIdrCap || 0) - (b.monthlyIdrCap || 0))[0];
      setNewLoc(cheapest?.code || '');
    }
    // Default the OS picker + config to this provider's base options.
    if (item.billing === 'monthly') {
      setSelOs(kimsufiDefaultOs || kimsufiOs[0]?.id || '');
      const o = item.options || {};
      // Storefront fan-out: a variant card (storageOverride set) defaults the
      // storage picker to its variant's code so the order is placed for THAT
      // config (the same DB row, different storage). Without this the modal
      // would default to options[0] and the order would silently pick the
      // base storage instead of the variant the buyer clicked.
      const defStoCode = item.storageOverride || o.storage?.[0]?.code || '';
      const defSto = (o.storage || []).find((s) => s.code === defStoCode) || o.storage?.[0] || null;
      setCfg({
        memory: o.memory?.[0]?.code || '',
        storage: defStoCode,
        bandwidth: o.bandwidth?.[0]?.code || '',
        datacenter: defSto?.locations?.[0]?.dc || '',
      });
    }
    setConfirmItem(item);
  }

  async function doRent() {
    const item = confirmItem;
    if (!item) return;
    trackInitiateCheckout({ ids: [String(item.id).split('::')[0]], value: item.billing === 'monthly' ? monthlyWithOs + (Number(item.setupIdr) || 0) : undefined });
    setBuying(item.id);
    try {
      const endpoint = item.provider === 'vultr' ? '/api/vultr/order'
        : item.provider === 'kimsufi' ? '/api/kimsufi/order' : '/api/metal/order';
      // Fan-out variant cards use composite id "<dbId>::<storageCode>" so React
      // keys stay unique; strip the suffix here so the backend gets the real DB
      // product id (the variant's storage is routed via config.storage).
      const realProductId = String(item.id).split('::')[0];
      const body = { productId: realProductId, os: selOs || undefined, hostname: hostname.trim() || undefined };
      if (item.provider === 'kimsufi') {
        body.config = { memory: cfg.memory || undefined, storage: cfg.storage || undefined, bandwidth: cfg.bandwidth || undefined };
        body.datacenter = cfg.datacenter || undefined;
      }
      if (item.provider === 'new') { body.kind = 'new'; body.location = newLocObj?.code || undefined; }
      const r = await api.post(endpoint, body);
      setConfirmItem(null);
      addToast(t('orderCreated', { order: r.orderNumber || '' }), 'success');
      router.push('/buyer/bare-metal');
    } catch (e) {
      addToast(e.message || t('orderFailed'), 'error');
    } finally { setBuying(null); }
  }

  const items = data.inventory;

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto' }}>
      <div style={{ marginBottom: 18, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--tint-accent-line)', background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', borderRadius: 999, padding: '5px 12px', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.4 }}>
            <Sparkles size={12} /> {t('headerBadge')}
          </span>
          <h1 style={{ margin: '14px 0 0', fontSize: 'clamp(26px, 4vw, 38px)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.08, letterSpacing: '-0.02em' }}>
            {(() => { const p = t('pageTitle').split(' '); const first = p.shift(); return (<>{first} <span style={{ color: TEAL }}>{p.join(' ')}</span></>); })()}
          </h1>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 14, margin: '12px 0 0', maxWidth: 600, lineHeight: 1.6 }}>
            {t('pageSubtitle')}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-tertiary)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 0 3px rgba(34,197,94,.2)' }} />
            {data.total ? t('liveCount', { n: data.total }) : t('liveOnly')}
          </span>
          <RefreshCw size={14} style={{ opacity: refreshing ? 1 : 0.4, animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
          <MobileFilterSheet
            filters={filters}
            onApply={applyFilters}
            activeCount={Object.keys(filters || {}).filter((k) => filters[k] != null && filters[k] !== '').length}
            resultCount={data.total}
          >
            {({ tempFilters, setTempFilters }) => (
              <BareMetalFilters filters={tempFilters} facets={data.facets} onChange={setTempFilters} embedded />
            )}
          </MobileFilterSheet>
        </div>
      </div>

      <CategoryTabs active="bare" style={{ marginBottom: 18 }} />

      <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start' }} className="bmDesktopLayout">
        <BareMetalFilters filters={filters} facets={data.facets} onChange={applyFilters} />

        <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
          {/* Loading overlay for page/filter navigation */}
          {navigating && !loading && (
            <div style={{ position: 'absolute', inset: 0, background: 'var(--glass-60)', zIndex: 5, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 80, borderRadius: 12 }}>
              <Loader2 size={30} color={TEAL} style={{ animation: 'spin 0.8s linear infinite' }} />
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>
          ) : !data.enabled ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-tertiary)' }}>{t('serviceUnavailable')}</div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-tertiary)' }}>{t('noMatch')}</div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: 16, opacity: navigating ? 0.5 : 1, transition: 'opacity 150ms' }}>
                {items.map((it) => (
                  <div key={`${it.provider || 'h'}-${it.id}`} style={{ border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, background: 'var(--bg-card)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15, lineHeight: 1.3 }}>{it.name}</div>
                      {it.provider === 'new' && (
                        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5, padding: '2px 7px', borderRadius: 999, color: 'var(--tint-accent-fg)', background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)', flexShrink: 0, whiteSpace: 'nowrap' }}>{t('newBadge')}</span>
                      )}
                      {it.provider !== 'new' && it.currency && (it.currency === 'USD' || it.currency === 'EUR') && (
                        <span title={t('sourcePrice', { currency: it.currency })} style={{
                          fontSize: 10, fontWeight: 700, letterSpacing: 0.5, padding: '2px 7px', borderRadius: 999,
                          color: it.currency === 'USD' ? 'var(--tw-emerald-800)' : 'var(--tw-blue-900)',
                          background: it.currency === 'USD' ? 'var(--tw-emerald-100)' : 'var(--tw-blue-100)',
                          border: `1px solid ${it.currency === 'USD' ? 'var(--tw-emerald-200)' : 'var(--tw-blue-200)'}`,
                          flexShrink: 0,
                        }}>{it.currency}</span>
                      )}
                    </div>
                    <div style={{ display: 'grid', gap: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Cpu size={14} color={TEAL} /> {it.cpu || '—'}</span>
                      {gpuOf(it) && <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Gpu size={14} color={TEAL} /> {gpuOf(it)}</span>}
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><MemoryStick size={14} color={TEAL} /> {it.ramGb ? `${it.ramGb} GB RAM` : '—'}</span>
                      {it.cpuCores && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Layers size={14} color={TEAL} /> {it.cpuCores} Core · {it.cpuThreads} Thread</span>
                      )}
                      {(() => {
                        const disks = parseDisks(it.diskText);
                        const list = disks.length ? disks : [{ text: it.diskText || '—', type: 'HDD' }];
                        return list.map((d, di) => (
                          <span key={`disk-${di}`} style={{ display: 'flex', alignItems: 'center', gap: 7 }}><DiskIcon type={d.type} /> {d.text}</span>
                        ));
                      })()}
                      {it.provider === 'new' && Array.isArray(it.countries) && it.countries.length > 1 ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          {it.countries.map((c, ci) => (
                            <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>{ci > 0 && <span aria-hidden="true">·</span>}<CountryFlag name={c} /> {regionName(COUNTRY_CODE[c], locale) || c}</span>
                          ))}
                        </span>
                      ) : (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><CountryFlag name={it.country} /> {regionName(COUNTRY_CODE[it.country], locale) || it.country || '—'}</span>
                      )}
                      {it.networkSpeed && <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Network size={14} color={TEAL} /> {it.networkSpeed}</span>}
                      {it.traffic && <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Network size={14} color={TEAL} /> Traffic {it.traffic}</span>}
                    </div>
                    <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--bg-secondary)' }}>
                      {it.billing === 'monthly' ? (
                        <>
                          <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>
                            {it.monthlyIdr != null ? rupiah(it.monthlyIdr) : '—'}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {t('perMonth')}</span>
                          </div>
                          {it.setupIdr > 0 && <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('setupFee', { price: rupiah(it.setupIdr) })}</div>}
                        </>
                      ) : (
                        <>
                          <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>
                            {it.hourlyIdr != null ? rupiah(it.hourlyIdr) : '—'}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {t('perHour')}</span>
                          </div>
                          {it.monthlyIdrCap != null && <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('maxPerMonth', { price: rupiah(it.monthlyIdrCap) })}</div>}
                          {it.provider === 'new' && it.setupIdr > 0 && <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('setupOnce', { price: rupiah(it.setupIdr) })}</div>}
                        </>
                      )}
                      <button className="btn btn-primary" style={{ width: '100%', marginTop: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
                        disabled={it.billing === 'monthly' ? it.monthlyIdr == null : it.hourlyIdr == null}
                        onClick={() => (it.provider === 'vultr' ? router.push(`/marketplace/bare-metal/vultr/${encodeURIComponent(it.planCode)}`) : openConfirm(it))}>
                        <ShoppingCart size={15} /> {t('btnOrder')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {data.totalPages > 1 && (
                <div className="bmPager" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 14, marginTop: 22 }}>
                  <button className="btn btn-secondary btn-sm" aria-label={t('btnPrev')} disabled={page <= 1 || navigating} onClick={() => goPage(Math.max(1, page - 1))}>
                    <ChevronLeft size={15} /><span className="bmPagerLabel"> {t('btnPrev')}</span>
                  </button>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 130, justifyContent: 'center' }}>
                    {navigating ? <Loader2 size={14} color={TEAL} style={{ animation: 'spin 0.8s linear infinite' }} /> : null}
                    {t.rich('pageOf', { page: data.page, total: data.totalPages, b: (chunks) => <b>{chunks}</b> })}
                  </span>
                  <button className="btn btn-secondary btn-sm" aria-label={t('btnNext')} disabled={page >= data.totalPages || navigating} onClick={() => goPage(Math.min(data.totalPages, page + 1))}>
                    <span className="bmPagerLabel">{t('btnNext')} </span><ChevronRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {/* Confirmation modal — professional + minimalist. Constrained to
          the viewport height and scrollable inside so long option lists
          (RAM/Storage/Location/OS/Hostname) never push the Order button
          off-screen. */}
      {confirmItem && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(3px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <EscapeToClose onClose={() => { if (!buying) setConfirmItem(null); }} />
          <div onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)', borderRadius: 16, width: '100%', maxWidth: 420,
              maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto',
              boxShadow: '0 20px 60px rgba(15,23,42,0.25)',
              overscrollBehavior: 'contain',
            }}>
            <div style={{ padding: '20px 22px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: TEAL, textTransform: 'uppercase', letterSpacing: 0.4 }}>{t('confirmEyebrow')}</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>{confirmItem.cpu || confirmItem.name}</div>
              </div>
              <button onClick={() => !buying && setConfirmItem(null)} aria-label={t('closeLabel')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 2 }}><X size={18} /></button>
            </div>

            <div style={{ padding: '14px 22px', display: 'grid', gap: 7, fontSize: 13, color: 'var(--text-secondary)' }}>
              {gpuOf(confirmItem) && <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Gpu size={14} color={TEAL} /> {gpuOf(confirmItem)}</span>}
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MemoryStick size={14} color={TEAL} /> {dispRam ? `${dispRam} GB RAM` : '—'}</span>
              {confirmItem.cpuCores && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Layers size={14} color={TEAL} /> {confirmItem.cpuCores} Core · {confirmItem.cpuThreads} Thread</span>
              )}
              {(() => {
                const disks = parseDisks(dispDisk);
                const list = disks.length ? disks : [{ text: dispDisk || '—', type: 'HDD' }];
                return list.map((d, di) => (
                  <span key={`mdisk-${di}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><DiskIcon type={d.type} /> {d.text}</span>
                ));
              })()}
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CountryFlag name={selCountry} /> {selLocLabel || '—'}</span>
            </div>

            <div style={{ margin: '0 22px', padding: '12px 14px', background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-bd)', borderRadius: 10 }}>
              {isMonthly ? (
                <>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {rupiah(monthlyWithOs)}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {t('perMonth')}</span>
                  </div>
                  {selIsWindows && confirmItem.winLicenseIdr > 0 && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{t('winLicenseLine', { price: rupiah(confirmItem.winLicenseIdr) })}</div>
                  )}
                  {confirmItem.setupIdr > 0 && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{t('setupFee', { price: rupiah(confirmItem.setupIdr) })}</div>
                  )}
                  <div style={{ fontSize: 12, color: 'var(--tint-accent-fg)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <Wallet size={13} /> {t('billNoteMonthly')}
                  </div>
                </>
              ) : isNew ? (
                <>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {rupiah(newHourly)}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {t('perHour')}</span>
                  </div>
                  {newCap != null && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{t('maxPerMonth', { price: rupiah(newCap) })}</div>}
                  {newSetup > 0 && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{t('setupOnce', { price: rupiah(newSetup) })}</div>}
                  <div style={{ fontSize: 12, color: 'var(--text-primary)', marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--tint-accent-bd)', display: 'grid', gap: 3 }}>
                    <span>{t.rich('newPayNow', { total: rupiah(newSetup + newHourly + (selIsWindows ? winFee : 0)), strong: (c) => <strong>{c}</strong> })}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>{t('newMinBalance', { total: rupiah(newSetup + newHourly * newHoldHours + (selIsWindows ? winFee : 0)), hours: newHoldHours })}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--tint-accent-fg)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <Wallet size={13} /> {t('billNote')}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {rupiah(confirmItem.hourlyIdr)}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {t('perHour')}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--tint-accent-fg)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <Wallet size={13} /> {t('billNote')}
                  </div>
                </>
              )}
              {minHoldHours > 0 && (
                <div style={{ fontSize: 12, color: 'var(--status-warn-fg)', display: 'flex', alignItems: 'flex-start', gap: 6, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--tint-accent-bd)' }}>
                  <Clock size={13} style={{ marginTop: 1, flexShrink: 0 }} />
                  <span>{t('holdNote', { hours: minHoldHours })}</span>
                </div>
              )}
              {isNew && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'grid', gap: 6, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--tint-accent-bd)', lineHeight: 1.5 }}>
                  {newSetup > 0 && <span>{t('newSetupPolicy')}</span>}
                  <span>{t('newDeliveryNote', { hours: newDeliveryHours })}</span>
                </div>
              )}
            </div>

            <div style={{ padding: '14px 22px 2px', display: 'grid', gap: 11 }}>
              {isMonthly && confirmItem.options?.memory?.length > 1 && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('ramLabel')}</label>
                  <select value={cfg.memory} onChange={(e) => setCfg((c) => ({ ...c, memory: e.target.value }))} disabled={!!buying} style={modalSelect}>
                    {confirmItem.options.memory.map((o) => <option key={o.code} value={o.code}>{o.ramGb} GB{o.idrDelta > 0 ? ` (+${rupiah(o.idrDelta)})` : ''}</option>)}
                  </select>
                </div>
              )}
              {isMonthly && confirmItem.options?.storage?.length > 1 && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('storageLabel')}</label>
                  <select
                    value={cfg.storage}
                    onChange={(e) => {
                      const code = e.target.value;
                      const sto = (confirmItem.options.storage || []).find((s) => s.code === code) || null;
                      // Switching storage changes which DCs are in stock — reset the
                      // location to that storage's first available DC.
                      setCfg((c) => ({ ...c, storage: code, datacenter: sto?.locations?.[0]?.dc || '' }));
                    }}
                    disabled={!!buying}
                    style={modalSelect}
                  >
                    {confirmItem.options.storage.map((o) => {
                      const out = Array.isArray(o.datacenters) && o.datacenters.length === 0;
                      return (
                        <option key={o.code} value={o.code} disabled={out}>
                          {o.label}{o.idrDelta > 0 ? ` (+${rupiah(o.idrDelta)})` : ''}{out ? ` — ${t('outOfStock')}` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
              {isMonthly && selLocations.length > 0 && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('locationLabel')}</label>
                  <select value={cfg.datacenter} onChange={(e) => setCfg((c) => ({ ...c, datacenter: e.target.value }))} disabled={!!buying} style={modalSelect}>
                    {selLocations.map((l) => <option key={l.dc} value={l.dc}>{l.label || l.country}</option>)}
                  </select>
                </div>
              )}
              {isMonthly && confirmItem.options?.bandwidth?.length > 1 && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('bandwidthLabel')}</label>
                  <select value={cfg.bandwidth} onChange={(e) => setCfg((c) => ({ ...c, bandwidth: e.target.value }))} disabled={!!buying} style={modalSelect}>
                    {confirmItem.options.bandwidth.map((o) => <option key={o.code} value={o.code}>{o.label}{o.idrDelta > 0 ? ` (+${rupiah(o.idrDelta)})` : ''}</option>)}
                  </select>
                </div>
              )}
              {isNew && (confirmItem.locations || []).length > 1 && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('locationLabel')}</label>
                  <select value={newLocObj?.code || ''} onChange={(e) => setNewLoc(e.target.value)} disabled={!!buying} style={modalSelect} aria-label={t('locationLabel')}>
                    {confirmItem.locations.map((l) => (
                      <option key={l.code} value={l.code}>{l.label}, {regionName(COUNTRY_CODE[l.country], locale) || l.country} — {rupiah(l.hourlyIdr)} {t('perHour')}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('osLabel')}</label>
                {isVultr ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '8px 11px' }}>
                    {t('vultrOsNote')}
                  </div>
                ) : isMonthly ? (
                  <OsSelect
                    value={selOs}
                    onChange={setSelOs}
                    disabled={!!buying}
                    zIndex={1100}
                    ariaLabel="Sistem Operasi"
                    options={activeOsOptions.map((o) => ({ value: o.id, label: o.label, os: o.label, windows: o.type === 'windows' }))}
                  />
                ) : (
                  <>
                    {(() => { const winOk = confirmItem.windowsCompatible !== false; const osVisible = winOk ? osOptions : osOptions.filter((o) => o.type !== 'windows'); return (
                    <OsSelect
                      value={selOs}
                      onChange={setSelOs}
                      disabled={!!buying}
                      zIndex={1100}
                      ariaLabel="Sistem Operasi"
                      options={osVisible.map((o) => ({ value: o.id, label: o.label, os: o.label, windows: o.type === 'windows' }))}
                    />
                    ); })()}
                    {confirmItem.windowsCompatible === false && (
                      <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '8px 11px' }}>
                        {isNew ? t('windowsUnsupportedNew') : t('windowsUnsupported', { cpu: confirmItem.cpu || '—' })}
                      </div>
                    )}
                    {(() => {
                      const sel = osOptions.find((o) => o.id === selOs);
                      return sel?.type === 'windows' && winFee > 0 ? (
                        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8, padding: '8px 11px' }}>
                          {t.rich('windowsFee', { price: rupiah(winFee), strong: (chunks) => <strong>{chunks}</strong> })}
                        </div>
                      ) : null;
                    })()}
                  </>
                )}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('hostnameLabel')} <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>{t('hostnameOptional')}</span></label>
                <input value={hostname} onChange={(e) => setHostname(e.target.value)} disabled={!!buying} placeholder={t('hostnamePlaceholder')} maxLength={63}
                  style={{ width: '100%', padding: '10px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} />
              </div>
            </div>

            {/* Product-specific terms — link to the right published policy page. */}
            <div style={{ padding: '0 22px', fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5, textAlign: 'center' }}>
              {t('agreeText')}{' '}
              <a href={confirmItem.provider === 'kimsufi' ? '/p/terms-kimsufi' : '/p/terms-dedicated-hourly'} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                {confirmItem.provider === 'kimsufi' ? t('agreeKimsufi') : t('agreeDedicated')}
              </a>.
            </div>

            {/* Sticky footer — always visible even while the modal body
                scrolls, so the Order button never falls below the viewport. */}
            <div style={{
              display: 'flex', gap: 10, padding: '12px 22px 20px',
              position: 'sticky', bottom: 0, background: 'var(--bg-card)',
              borderTop: '1px solid var(--bg-secondary)',
            }}>
              <button onClick={() => !buying && setConfirmItem(null)} disabled={!!buying}
                style={{ flex: 1, padding: '11px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-secondary)', fontSize: 14, fontWeight: 600, cursor: buying ? 'not-allowed' : 'pointer' }}>
                {t('btnCancel')}
              </button>
              <button onClick={doRent} disabled={!!buying}
                style={{ flex: 1, padding: '11px', borderRadius: 10, border: 'none', background: TEAL, color: 'var(--text-inverse)', fontSize: 14, fontWeight: 700, cursor: buying ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, boxShadow: '0 1px 3px rgba(13,148,136,0.3)' }}>
                {buying ? <><Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> {t('btnProcessing')}</> : <><ShoppingCart size={15} /> {t('btnOrderNow')}</>}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        /* On phones the sidebar filter is replaced by the MobileFilterSheet
           trigger in the header row, so collapse the sidebar's own column. */
        @media (max-width: 768px) {
          .bmDesktopLayout > :first-child { display: none; }
        }
        /* Phones: arrow-only pager so "Previous · Page x / y · Next" fits 360px. */
        @media (max-width: 480px) {
          .bmPager { gap: 8px !important; }
          .bmPagerLabel { display: none; }
        }
      `}</style>
    </div>
  );
}
