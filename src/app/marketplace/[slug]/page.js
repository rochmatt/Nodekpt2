'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ReviewsList from '../../components/ReviewsList';
import StarRating from '../../components/StarRating';
import AskSeller from '../../components/AskSeller';
import ReviewForm from '../../components/ReviewForm';
import { DetailPageSkeleton } from '../../components/Skeleton';
import { CYCLES, labelForCycle, priceForCycle as priceForCycleHelper, cyclesForFulfillment } from '../../lib/billingCycle';
import { countryCodeFromLocation } from '../../lib/countryFlag';
import { providerShort } from '../../lib/providerLabel';
import { toEmbedUrl } from '../../lib/videoEmbed';
import { OsIcon, osLabel } from '../../lib/osIcon';
import { fmtDiskGb } from '../../lib/diskTb';
import { useCart, supportsAutoRenew } from '../../lib/cart';
import QuantityStepper from '../../components/QuantityStepper';
import { useAuth } from '../../components/AuthProvider';
import { useMobileBottomSlot } from '../../lib/mobileBottomSlot';
import {
  Cpu, MemoryStick, HardDrive, Wifi, Server, Zap, Globe, ShoppingCart, LogIn, Store, Bell, BellRing,
  BadgeCheck, Check, ChevronRight, Star, MapPin, Shield, Sparkles, Heart, Share2, MessageCircle,
  Clock, Gauge, Package as PackageIcon, ArrowLeft, Cloud, Network, Activity, Layers, Info, Power, RotateCcw, Gift, CreditCard,
} from 'lucide-react';
import s from './detail.module.css';
import ProductGallery from './ProductGallery';
import { useTrackViewContent, trackInitiateCheckout } from '../../lib/adEvents';
import { pricePromoFor, bonusPromoFor, bonusForCycle, priceDiscount, discountLabel, isLive, affiliateLink } from '../../lib/promo';
import { Countdown, PromoBanner, VoucherChips, usePromoErrorText, bonusText } from '../../components/promo/PromoBits';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);

function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}
// Port speed reads in Gbps once it hits 1000 Mbps ("10 Gbps", not "10000 Mbps").
function fmtSpeed(mbps) { return mbps >= 1000 ? `${(mbps / 1000).toFixed(mbps % 1000 ? 1 : 0)} Gbps` : `${mbps} Mbps`; }

/**
 * Egress label for a package OR a variant (both carry the same field pair).
 * QUOTA first, speed as a parenthetical — "Unlimited" means no bandwidthGb, NOT
 * a missing bandwidthMbps (that field is a display-only port-speed label). The
 * Network quick-stat used to test bandwidthMbps alone, so a plan with a real
 * 1024 GB quota but no speed label rendered "Unlimited" while its own plan card
 * said "1.00 TB". Module-scope so the tile and the cards can't drift again.
 */
function fmtQuota(gb) {
  return gb >= 1024 ? `${(gb / 1024).toFixed(2)} TB` : `${gb} GB`;
}

/**
 * Does a MISSING quota actually mean "no limit"?
 *
 * On our own infrastructure yes — the platform runs bandwidthMetered=false, so an
 * absent `bandwidthGb` is a deliberate "we don't meter this" and Unlimited is a
 * real selling point. On a RESOLD line it means something different: we simply do
 * not know the upstream cap. Printing "Unlimited" there promises something the
 * supplier never agreed to, so those show the port speed alone instead.
 */
const OWN_INFRA = new Set(['AUTO', 'MANUAL', 'BAREMETAL']);
function quotaIsUnlimited(pkg) {
  return OWN_INFRA.has(pkg?.fulfillmentType);
}

/**
 * The buyer dashboard actions a package allows — Package.features resolved exactly
 * like backend services/packageFeatures.js (a null column or a missing key means
 * enabled), the same allowlist the buyer power/reinstall routes enforce.
 */
function resolveFeatures(raw) {
  const f = raw && typeof raw === 'object' ? raw : {};
  const on = (k) => (typeof f[k] === 'boolean' ? f[k] : true);
  return { console: on('console'), restart: on('restart'), stop: on('stop'), reinstall: on('reinstall') };
}

// Standard OS a buyer can REQUEST on a seller-owned dedicated box. Semi-manual line:
// the seller installs the chosen OS by hand, so BAREMETAL packages carry no osTemplates
// of their own — the detail page falls back to this list for the OS picker.
const DEDICATED_OS_OPTIONS = [
  'Ubuntu 24.04 LTS', 'Ubuntu 22.04 LTS', 'Ubuntu 20.04 LTS',
  'Debian 12', 'Debian 11', 'AlmaLinux 9', 'Rocky Linux 9', 'CentOS 7',
  'Windows Server 2022', 'Windows Server 2019',
];

/** `unmetered` defaults to true so any caller not passing it keeps the old text. */
function fmtEgress(v, unmetered = true) {
  if (!v) return unmetered ? 'Unlimited' : '—';
  const speed = v.bandwidthMbps ? fmtSpeed(v.bandwidthMbps) : null;
  if (!v.bandwidthGb) {
    if (!unmetered) return speed || '—';
    return speed ? `Unlimited (${speed})` : 'Unlimited';
  }
  const gb = fmtQuota(v.bandwidthGb);
  return speed ? `${gb} (${speed})` : gb;
}

/**
 * Which record's bandwidth to display: the SELECTED variant when it carries any
 * bandwidth of its own, else the package. One rule, used by the Network tile,
 * the feature grid and the about card, so all three agree with the plan cards.
 */
function bwSource(spec, pkg) {
  return spec && (spec.bandwidthGb || spec.bandwidthMbps) ? spec : pkg;
}

// Detects whether the dynamic param is a raw UUID (legacy bookmark / shared
// URL) so we can rewrite to the canonical SEO slug after fetch.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Wall-clock read for event handlers (kept out of the component body for the purity lint). */
const wallClock = () => Date.now();

export default function PackageDetailPage() {
  const params = useParams();
  const slugParam = params.slug;
  const router = useRouter();
  const t = useTranslations('marketplace');
  const tc = useTranslations('common');
  const cyc = (id) => t(`cycle${id}`);
  const { addToast } = useToast();
  const { addItem } = useCart();
  const { user } = useAuth();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ordering, setOrdering] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  // Part of the wallet locked for an hourly rental whose first block isn't charged yet.
  const [walletLocked, setWalletLocked] = useState(0);
  const [minWalletUsage, setMinWalletUsage] = useState(10000);
  const [hourlyMinBalance, setHourlyMinBalance] = useState(20000);
  const [useWallet, setUseWallet] = useState(false);
  const [billingMode, setBillingMode] = useState('MONTHLY');
  const [autoRenew, setAutoRenew] = useState(true);
  const [couponInput, setCouponInput] = useState('');
  const [couponState, setCouponState] = useState(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  // Seller promotions: the authoritative server quote for the current selection (logged-in
  // buyers; covers flash-sale quota + per-buyer limits the cached feed cannot know), a clock
  // that only moves at the next promotion boundary, and the viewer's affiliate code.
  const tp = useTranslations('promo');
  const promoErr = usePromoErrorText();
  const [quote, setQuote] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [affCode, setAffCode] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  // Reset quantity when the plan / billing mode changes so it can never exceed
  // the new selection's stock (the stepper's max clamps further increments).
  useEffect(() => { setQty(1); }, [selectedVariantId, billingMode]);
  // Meta Pixel ViewContent — no-op unless the pixel is on; once per product per visit.
  useTrackViewContent(pkg?.id, pkg?.name, pkg?.priceMonthly, pkg?.fulfillmentType === 'BAREMETAL' ? 'Bare metal' : 'VPS');
  const [stockAlertOn, setStockAlertOn] = useState(false);
  const [stockAlertBusy, setStockAlertBusy] = useState(false);
  const [orderForm, setOrderForm] = useState({
    billingCycle: 'MONTHLY',
    osTemplate: '',
    hostname: '',
    ipKind: '',
    subLocation: '',
    additionalIpv4: 0, // seller-owned dedicated box: extra IPv4 the seller confirms via chat
    // WebHorizon order-time add-ons; default to the free base options.
    trafficKey: 'traffic-1tb',
    ipKey: 'ip-default',
  });

  useEffect(() => {
    api.get(`/api/marketplace/packages/${slugParam}`)
      .then((data) => {
        setPkg(data.package);
        const mode = data.package?.ipMode || 'NAT';
        setOrderForm((f) => ({ ...f, ipKind: mode === 'PUBLIC' ? 'PUBLIC' : 'NAT' }));
        if (data.package?.productType === 'VARIANT') {
          const vs = data.package.variants || [];
          const firstInStock = vs.find((v) => (v.stock || 0) > 0) || vs[0];
          if (firstInStock) setSelectedVariantId(firstInStock.id);
        }
        try {
          const { recordView } = require('../../lib/recentlyViewed');
          recordView(data.package);
        } catch { /* ignore */ }
        if (data.package?.slug && UUID_RE.test(slugParam)) {
          router.replace(`/marketplace/${data.package.slug}`);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [slugParam, router]);

  useEffect(() => {
    if (!user || !pkg || pkg.stock > 0) return;
    api.get('/api/buyer/stock-alerts')
      .then((d) => {
        const mine = (d.alerts || []).find((a) => a.packageId === pkg.id);
        setStockAlertOn(!!mine && mine.armed);
      })
      .catch(() => {});
  }, [user, pkg]);

  async function toggleStockAlert() {
    if (!user) { router.push(`/auth/login?next=${encodeURIComponent(`/marketplace/${slugParam}`)}`); return; }
    setStockAlertBusy(true);
    try {
      if (stockAlertOn) {
        await api.delete(`/api/buyer/stock-alerts/${pkg.id}`);
        setStockAlertOn(false);
        addToast(t('stockAlertOffToast'), 'info');
      } else {
        await api.post('/api/buyer/stock-alerts', { packageId: pkg.id });
        setStockAlertOn(true);
        addToast(t('stockAlertOnToast'), 'success');
      }
    } catch (e) {
      addToast(e.message || t('stockAlertError'), 'error');
    } finally { setStockAlertBusy(false); }
  }

  useEffect(() => {
    if (!user) return;
    api.get('/api/buyer/wallet')
      .then((d) => {
        setWalletBalance(Number(d.spendableBalance ?? d.balance ?? 0));
        setWalletLocked(Number(d.hourlyLocked?.total || 0));
        setMinWalletUsage(Number(d.minWalletUsage ?? 10000));
        setHourlyMinBalance(Number(d.hourlyMinBalance ?? 20000));
      })
      .catch(() => setWalletBalance(0));
  }, [user]);

  function priceSource() {
    if (pkg?.productType === 'VARIANT') {
      return (pkg.variants || []).find((v) => v.id === selectedVariantId) || pkg.variants?.[0] || pkg;
    }
    return pkg;
  }

  function hourlyRate() { return Number(priceSource()?.priceHourly || 0); }
  function hourlyAvailable() { return !!pkg?.hourlyBillingEnabled && hourlyRate() > 0; }
  const isHourly = billingMode === 'HOURLY' && hourlyAvailable();
  const canAutoRenew = supportsAutoRenew({ billingMode: isHourly ? 'HOURLY' : 'MONTHLY', fulfillmentType: pkg?.fulfillmentType });
  // Extra-IPv4 add-on as a per-hour delta for HOURLY bare-metal — the seller's own hourly premium
  // ratio (priceHourly/priceMonthly), mirroring the backend (buyer.js) exactly so the shown rate +
  // deposit match what the meter bills. 0 for monthly / non-bare-metal / no add-on.
  function getIpv4HourlyExtra() {
    if (!isHourly || pkg?.fulfillmentType !== 'BAREMETAL') return 0;
    const unit = Number(pkg.addonPriceIpv4) || 0;
    const count = Number(orderForm.additionalIpv4) || 0;
    if (unit <= 0 || count <= 0) return 0;
    const m = Number(priceSource()?.priceMonthly || 0);
    const h = hourlyRate();
    const monthlyDelta = unit * count;
    return (m > 0 && h > 0) ? Math.round(monthlyDelta * (h / m)) : Math.round(monthlyDelta / 730);
  }
  function effectiveHourlyRate() { return hourlyRate() + getIpv4HourlyExtra(); }
  // Seller's per-listing minimum rental (hours) lifts the required balance to
  // max(platform flat min, rate × minHours) — a deposit gate that mirrors the
  // server-side order check. 0 = no seller minimum (falls back to the flat min).
  const hourlyMinHours = Math.max(0, Math.floor(Number(pkg?.hourlyMinHours) || 0));
  const effHourlyMinBalance = Math.max(hourlyMinBalance, effectiveHourlyRate() * hourlyMinHours);
  const hourlyBalanceShort = isHourly && walletBalance < effHourlyMinBalance;

  // Seller rule: plans with at least publicIpFreeMinRamGb GB RAM get the public IP free
  // (same GB rounding as backend services/publicIpFree.js).
  function isPublicIpFree() { return publicIpFreeAt(pkg?.publicIpFreeMinRamGb, priceSource()?.ramMb); }
  function getPublicIpSurcharge() {
    if (orderForm.ipKind !== 'PUBLIC' || isPublicIpFree()) return 0;
    const perMonth = Number(pkg?.publicIpSurchargeMonthly || 0);
    if (!perMonth) return 0;
    const c = CYCLES.find((x) => x.id === orderForm.billingCycle);
    const months = c?.months || 1;
    return perMonth * months;
  }
  function getPublicIpSetupFee() {
    if (orderForm.ipKind !== 'PUBLIC' || isPublicIpFree()) return 0;
    return Number(pkg?.publicIpSetupFee || 0);
  }
  // One-time Windows install fee (HostHatch/WebHorizon) when a Windows OS is
  // picked — mirrors the server-side charge so the shown total is accurate.
  function getWindowsFee() {
    return /^win/i.test(String(orderForm.osTemplate || '')) ? Math.max(0, Number(pkg?.windowsInstallFee || 0)) : 0;
  }
  // WebHorizon add-on monthly surcharge (extra traffic + IP config). Reads the
  // live per-option IDR the API computed; the backend recharges as a delta from
  // the plan native, so the shown total can differ by at most a rupiah.
  function getAddonSurcharge() {
    const a = pkg?.webhorizonAddons;
    if (!a) return 0;
    const t = (a.traffic || []).find((o) => o.key === orderForm.trafficKey);
    const i = (a.ip || []).find((o) => o.key === orderForm.ipKey);
    return (Number(t?.monthlyIdr) || 0) + (Number(i?.monthlyIdr) || 0);
  }
  // Extra-IPv4 add-on: seller-priced, recurring per IP × cycle-months. Matches the
  // backend checkout charge (buyer.js). 0 when unpriced (legacy "confirm via chat")
  // or hourly (the backend leaves hourly IPv4 to the chat flow).
  function getIpv4Surcharge() {
    if (isHourly || pkg?.fulfillmentType !== 'BAREMETAL') return 0;
    const unit = Number(pkg.addonPriceIpv4) || 0;
    const count = Number(orderForm.additionalIpv4) || 0;
    if (unit <= 0 || count <= 0) return 0;
    const months = CYCLES.find((c) => c.id === orderForm.billingCycle)?.months || 1;
    return unit * count * months;
  }
  // ---- Prices. base = plan × cycle; extras = add-ons / one-time fees (never discounted);
  // promo = live seller promotion on the base; list = base + extras; price = list − promo
  // (what a coupon is computed on); net = price − coupon. Mirrors POST /api/buyer/orders.
  function getBasePrice() { return quoteFits ? Number(quote.basePrice) : priceForCycleHelper(priceSource(), orderForm.billingCycle); }
  function getExtras() {
    return getPublicIpSurcharge() + getPublicIpSetupFee() + getWindowsFee() + getAddonSurcharge() + getIpv4Surcharge();
  }
  const livePromo = (!pkg || billingMode === 'HOURLY') ? null : pricePromoFor(pkg.promotions, selectedVariantId, nowMs);
  const liveBonus = (!pkg || billingMode === 'HOURLY') ? null : bonusPromoFor(pkg.promotions, selectedVariantId, nowMs);
  const quoteKey = (user && pkg && billingMode !== 'HOURLY')
    ? `${pkg.id}|${pkg.productType === 'VARIANT' ? (selectedVariantId || '') : ''}|${orderForm.billingCycle}|${Math.round(getExtras())}`
    : null;
  const quoteFits = !!quote && quote.key === quoteKey && (!quote.promo || isLive(quote.promo, nowMs));
  function getPromoDiscount() {
    if (!pkg || isHourly) return 0;
    if (quoteFits) return Number(quote.promo?.discount || 0);
    return livePromo ? priceDiscount(livePromo, getBasePrice(), pkg.promoLimits) : 0;
  }
  // The promotion actually applied: the server's when it answered for this selection.
  const appliedPromo = quoteFits ? quote.promo : (livePromo && getPromoDiscount() > 0 ? livePromo : null);
  const appliedBonus = (() => {
    if (quoteFits) return quote.bonus || null;
    const b = bonusForCycle(liveBonus, orderForm.billingCycle);
    return b ? { ...b, name: liveBonus.name } : null;
  })();
  function getListPrice() { return getBasePrice() + getExtras(); }
  function getPrice() { return getListPrice() - getPromoDiscount(); }
  function getNetPrice() {
    const base = getPrice();
    if (couponState?.valid) return Math.max(0, base - Number(couponState.discount));
    return base;
  }

  // Server quote for this exact selection (debounced). setState only in promise callbacks.
  useEffect(() => {
    if (!quoteKey) return undefined;
    let alive = true;
    const [pid, vid, cycle, extras] = quoteKey.split('|');
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ packageId: pid, billingCycle: cycle, extras });
      if (vid) qs.set('variantId', vid);
      api.get(`/api/buyer/checkout-quote?${qs.toString()}`)
        .then((q) => { if (alive) setQuote({ ...q, key: quoteKey }); })
        .catch(() => {});
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [quoteKey, nowMs]);

  // Re-render exactly when the shown promotion ends (no per-second page re-render).
  // Every visible plan has its own promotion, including plans that are not selected.
  const nextBoundary = [pkg?.promotions?.price?.all, ...Object.values(pkg?.promotions?.price?.byVariant || {}), pkg?.promotions?.bonus?.all, ...Object.values(pkg?.promotions?.bonus?.byVariant || {})]
    .map(entry => entry?.endsAt)
    .map((d) => (d ? new Date(d).getTime() : 0)).filter((ms) => ms > nowMs).sort((a, b) => a - b)[0] || 0;
  useEffect(() => {
    if (!nextBoundary) return undefined;
    const wait = Math.min(nextBoundary - Date.now() + 250, 24 * 3600 * 1000);
    const timer = setTimeout(() => setNowMs(Date.now()), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [nextBoundary, nowMs]);

  // The viewer's affiliate code (only fetched when this product pays a commission).
  const affOffer = pkg?.affiliate || null;
  useEffect(() => {
    if (!user || !affOffer) return undefined;
    let alive = true;
    api.get('/api/affiliate/me')
      .then((d) => { if (alive) setAffCode(d.affiliate?.status === 'ACTIVE' ? d.affiliate.code : null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [user, affOffer]);

  async function copyAffiliateLink() {
    const link = affiliateLink(`/marketplace/${pkg.slug || pkg.id}`, affCode);
    try { await navigator.clipboard.writeText(link); } catch { window.prompt?.('', link); }
    addToast(tp('shareCopied', { days: affOffer.cookieDays, pct: affOffer.commissionPercent }), 'success');
  }

  /** After a price-related refusal: reload the product (fresh promotions) and drop the stale quote. */
  function refreshPricing() {
    setQuote(null);
    setNowMs(wallClock());
    api.get(`/api/marketplace/packages/${slugParam}`).then((d) => { if (d?.package) setPkg(d.package); }).catch(() => {});
  }

  async function applyCoupon(codeArg) {
    const code = String(typeof codeArg === 'string' ? codeArg : couponInput).trim();
    if (!code) return;
    setCheckingCoupon(true);
    try {
      // Server prices it exactly like checkout: chosen plan, live promotion, plus this page's add-ons.
      const qs = new URLSearchParams({ code, packageId: pkg.id, billingCycle: orderForm.billingCycle, extras: String(Math.round(getExtras())) });
      if (pkg.productType === 'VARIANT' && selectedVariantId) qs.set('variantId', selectedVariantId);
      const r = await api.get(`/api/buyer/coupon/validate?${qs.toString()}`);
      const reason = r.valid ? null : promoErr(r.code, r.reason || t('couponInvalid'), { amount: formatPrice(r.minOrderAmount || 0) });
      setCouponState({ ...r, reason });
      if (r.valid) addToast(t('dpCouponApplied', { amount: formatPrice(r.discount) }), 'success');
      else addToast(reason, 'error');
    } catch (e) {
      const reason = promoErr(e.code, e.message || t('couponCheckFailed'));
      setCouponState({ valid: false, reason });
      addToast(reason, 'error');
    } finally { setCheckingCoupon(false); }
  }
  function pickVoucher(code) {
    setCouponInput(code);
    applyCoupon(code);
  }
  function clearCoupon() { setCouponInput(''); setCouponState(null); }

  /** The picked OS needs a bigger plan than the picked one (VirtFusion minimum) → toast the reason. */
  function osPlanTooSmall() {
    const need = blockedOsFor(pkg, selectedVariantId)[orderForm.osTemplate];
    if (!need) return false;
    addToast(t('dpOsPlanTooSmall', { os: osLabel(orderForm.osTemplate), spec: planSpecText(need) }), 'error');
    return true;
  }
  /** "4 GB RAM · 50 GB disk · 2 vCPU" in the page's units. */
  function planSpecText(need) {
    const ram = need.ramMb >= 1024 ? `${Math.round(need.ramMb / 1024)} GB` : `${need.ramMb} MB`;
    return t('dpPlanSpec', { ram, disk: fmtDiskGb(need.diskGb), vcpu: need.vcpu });
  }

  // Validate + assemble a cart item carrying the FULL config (ipKind/billingMode/
  // webhorizon keys) so it survives the cart checkout. Returns null on validation
  // failure (a toast is shown). Shared by add-to-cart and the qty>1 order path.
  function buildCartItem() {
    if (pkg.productType === 'VARIANT' && !selectedVariantId) { addToast(t('dpSelectPlanFirst'), 'error'); return null; }
    const osList = Array.isArray(pkg.osTemplates) ? pkg.osTemplates : [];
    if (osList.length > 0 && !orderForm.osTemplate) { addToast(t('dpSelectOsFirst'), 'error'); return null; }
    if (osPlanTooSmall()) return null;
    const subLocs = Array.isArray(pkg.subLocations) ? pkg.subLocations : [];
    if (subLocs.length > 0 && !orderForm.subLocation) { addToast(t('dpSelectLocationFirst'), 'error'); return null; }
    const variant = (pkg.variants || []).find((v) => v.id === selectedVariantId) || null;
    return {
      packageId: pkg.id,
      slug: pkg.slug || pkg.id,
      name: pkg.name,
      image: pkg.images?.[0]?.url || null,
      sellerName: pkg.seller?.storeName || '',
      productType: pkg.productType,
      fulfillmentType: pkg.fulfillmentType,
      variantId: pkg.productType === 'VARIANT' ? selectedVariantId : null,
      variantName: variant ? (variant.name + (variant.provider ? ` (${variant.provider})` : '')) : null,
      billingCycle: orderForm.billingCycle,
      billingMode: isHourly ? 'HOURLY' : 'MONTHLY',
      autoRenew: canAutoRenew && autoRenew,
      ipKind: (pkg.ipMode === 'BOTH' && !isHourly && orderForm.ipKind) ? orderForm.ipKind : null,
      ...(pkg.webhorizonAddons ? { trafficKey: orderForm.trafficKey || null, ipKey: orderForm.ipKey || null } : {}),
      unitPrice: getPrice(),
      hostname: orderForm.hostname || null,
      osTemplate: orderForm.osTemplate || null,
      subLocation: orderForm.subLocation || null,
      subLocationLabel: subLocations.find((s) => s.code === orderForm.subLocation)?.label || null,
      additionalIpv4: pkg.fulfillmentType === 'BAREMETAL' ? (Number(orderForm.additionalIpv4) || 0) : 0,
    };
  }

  function addToCart() {
    const it = buildCartItem();
    if (!it) return;
    addItem(it);
    addToast(t('dpAddedToCart'), 'success');
  }

  // Primary "order" action. qty===1 keeps the direct single-order flow (with
  // coupon/wallet). qty>1 routes N units through the cart → combined pay-group.
  function placeOrder(e) {
    e?.preventDefault?.();
    if (qty > 1) {
      if (!user) { router.push(`/auth/login?next=${encodeURIComponent(`/marketplace/${pkg.slug || slugParam}`)}`); return; }
      const it = buildCartItem();
      if (!it) return;
      addItem({ ...it, qty });
      router.push('/cart');
      return;
    }
    return handleOrder(e);
  }

  async function handleOrder(e) {
    e.preventDefault();
    if (!user) {
      const next = `/marketplace/${pkg.slug || slugParam}`;
      router.push(`/auth/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (pkg.productType === 'VARIANT' && !selectedVariantId) { addToast(t('dpSelectPlanFirst'), 'error'); return; }
    const osList = Array.isArray(pkg.osTemplates) ? pkg.osTemplates : [];
    if (osList.length > 0 && !orderForm.osTemplate) { addToast(t('dpSelectOsFirst'), 'error'); return; }
    if (osPlanTooSmall()) return;
    const subLocs = Array.isArray(pkg.subLocations) ? pkg.subLocations : [];
    if (subLocs.length > 0 && !orderForm.subLocation) { addToast(t('dpSelectLocationFirst'), 'error'); return; }
    if (isHourly && hourlyBalanceShort) { addToast(t('hourlyMinBalanceWarn', { min: formatPrice(effHourlyMinBalance) }), 'error'); return; }
    trackInitiateCheckout({ ids: [selectedVariantId || pkg.id], value: isHourly ? undefined : getNetPrice() });
    setOrdering(true);
    try {
      const walletAmount = (!isHourly && useWallet) ? Math.min(walletBalance, getNetPrice()) : 0;
      const r = await api.post('/api/buyer/orders', {
        packageId: pkg.id,
        variantId: pkg.productType === 'VARIANT' ? selectedVariantId : undefined,
        billingCycle: orderForm.billingCycle,
        billingMode: isHourly ? 'HOURLY' : 'MONTHLY',
        osTemplate: orderForm.osTemplate || undefined,
        subLocation: orderForm.subLocation || undefined,
        hostname: orderForm.hostname || undefined,
        ipKind: (pkg.ipMode === 'BOTH' && !isHourly && orderForm.ipKind) ? orderForm.ipKind : undefined,
        ...(pkg.webhorizonAddons ? { trafficKey: orderForm.trafficKey, ipKey: orderForm.ipKey } : {}),
        ...(pkg.fulfillmentType === 'BAREMETAL' && orderForm.additionalIpv4 ? { additionalIpv4: Number(orderForm.additionalIpv4) } : {}),
        walletAmount,
        autoRenew: canAutoRenew && autoRenew,
        couponCode: (!isHourly && couponState?.valid) ? couponInput.trim() : undefined,
        // The total shown here; the server refuses (409 PRICE_CHANGED) instead of charging another one.
        expectedAmount: isHourly ? undefined : Math.round(getNetPrice() * 100) / 100,
      });
      addToast(r.freeOrder ? tp('freeOrderDone') : (r.message || t('dpOrderCreated')), 'success');
      router.push(`/buyer/orders/${r.order.orderNumber || r.order.id}`);
    } catch (err) {
      if (['PRICE_CHANGED', 'PROMO_SOLD_OUT', 'PROMO_ENDED_DURING_CHECKOUT', 'PROMO_BUYER_LIMIT'].includes(err.code)) {
        addToast(promoErr(err.code, err.message, { amount: formatPrice(err.data?.amount || 0) }), 'error');
        refreshPricing();
      } else if (err.code && String(err.code).startsWith('COUPON_')) {
        addToast(promoErr(err.code, err.message, { amount: formatPrice(err.data?.minOrderAmount || 0) }), 'error');
      } else {
        addToast(err.message || t('dpOrderFailed'), 'error');
      }
    } finally { setOrdering(false); }
  }

  if (loading) return <DetailPageSkeleton />;
  if (!pkg) return (
    <div className={s.page}>
      <div className={`${s.card} ${s.pad}`} style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 40 }}>❌</div>
        <div style={{ fontWeight: 700, margin: '8px 0 12px' }}>{t('detailNotFound')}</div>
        <button className={s.btnPrimary} onClick={() => router.push('/marketplace')}>{t('detailBack')}</button>
      </div>
    </div>
  );

  const selectedVariant = (pkg.variants || []).find((v) => v.id === selectedVariantId) || null;
  const spec = selectedVariant || (pkg.productType === 'VARIANT' ? null : pkg);
  // Hide Windows options when the provider disabled it OR the selected plan's RAM is
  // below the Windows floor (windowsMinRamGb) — both match the checkout gate (buyer.js).
  const winMinRamMb = Number(pkg.windowsMinRamGb || 0) * 1024;
  const specRamMb = Number(spec?.ramMb || pkg.ramMb || 0);
  const winBlockedByRam = winMinRamMb > 0 && specRamMb > 0 && specRamMb < winMinRamMb;
  // Seller-owned dedicated (BAREMETAL) boxes carry no osTemplates — the seller installs
  // the OS by hand, so offer the standard semi-manual list.
  const isBareMetal = pkg.fulfillmentType === 'BAREMETAL';
  // An OS the node only offers from a bigger plan (VirtFusion minimum) is hidden on this plan and
  // listed in a note instead — checkout refuses it too (buyer.js OS_PLAN_TOO_SMALL).
  const osBlocked = blockedOsFor(pkg, selectedVariantId);
  const osTemplates = ((Array.isArray(pkg.osTemplates) && pkg.osTemplates.length) ? pkg.osTemplates : (isBareMetal ? DEDICATED_OS_OPTIONS : []))
    .filter((os) => (pkg.windowsEnabled !== false && !winBlockedByRam) || !/^win/i.test(String(os)))
    .filter((os) => !osBlocked[os]);
  const osSelected = !!orderForm.osTemplate && osTemplates.includes(orderForm.osTemplate);
  // The summary shows a pick only while the chosen plan still offers it.
  const shownOs = osSelected ? orderForm.osTemplate : '';
  // One note per minimum: "Windows Server 2019, Windows Server 2022 — at least 4 GB RAM · …".
  const osNeedsPlan = Object.values(Object.entries(osBlocked)
    .filter(([os]) => Array.isArray(pkg.osTemplates) && pkg.osTemplates.includes(os))
    .reduce((acc, [os, need]) => {
      const key = `${need.ramMb}/${need.diskGb}/${need.vcpu}`;
      (acc[key] ||= { need, names: [] }).names.push(osLabel(os));
      return acc;
    }, {}));
  const subLocations = Array.isArray(pkg.subLocations) ? pkg.subLocations : [];
  const serverHw = serverHardware(pkg);
  // Cheapest per-month across cycles → "mulai dari X/bln", after a live product discount like the
  // cycle cards (the list figure is shown struck through next to it).
  // Monthly-only lines (WebHorizon, Datalix, …) offer just "1 Month" — checkout refuses the rest.
  const buyableCycles = cyclesForFulfillment(pkg.fulfillmentType);
  const perMonthFrom = (withPromo) => Math.min(...buyableCycles.map((c) => {
    const base = priceForCycleHelper(priceSource(), c.id);
    const off = withPromo && livePromo ? priceDiscount(livePromo, base, pkg.promoLimits) : 0;
    return Math.round((base - off) / (c.months || 1));
  }).filter((n) => n > 0));
  const startingPerMo = perMonthFrom(true);
  const listPerMo = perMonthFrom(false);

  return (
    <div className={s.page}>
      <div className={s.constellation} aria-hidden />
      <div className={s.pageBottomPad}>
        <Breadcrumb pkg={pkg} />

        <form onSubmit={placeOrder}>
          <div className={s.grid}>
            {/* ── LEFT ── */}
            <div className={s.leftCol}>
              <Hero pkg={pkg} startingPerMo={startingPerMo} listPerMo={listPerMo} />
              {spec && <SpecsCard spec={spec} pkg={pkg} />}

              {/* Configurator */}
              <section className={`${s.card} ${s.pad}`}>
                <SectionHead eyebrow="Step 1" title={t('cfgTitle')} hint={t('cfgHint')} />

                <div style={{ display: 'grid', gap: 20 }}>
                  {hourlyAvailable() && (
                    <div className={s.billingMobile}>
                      <BillingModePicker mode={billingMode} placement="mobile" onChange={(mode) => { setBillingMode(mode); clearCoupon(); }} />
                    </div>
                  )}

                  {/* VARIANT plan picker */}
                  {pkg.productType === 'VARIANT' && (
                    (pkg.variants || []).length === 0 ? (
                      /* The detail API filters variants to isActive:true, and the
                         reseller sync flips a sold-out plan inactive — so a fully
                         sold-out package arrives with ZERO variants and the picker
                         would render an empty grid with no explanation. Say it. */
                      <div style={{
                        padding: 16, borderRadius: 12, background: 'var(--warn-bg)',
                        border: '1px solid var(--warn-bd)', display: 'flex', alignItems: 'flex-start', gap: 12,
                      }}>
                        <PackageIcon size={20} style={{ color: 'var(--warn-icon)', flexShrink: 0, marginTop: 1 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--warn-fg)' }}>{t('btnOutOfStock')}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--warn-fg)', lineHeight: 1.55, marginTop: 3 }}>
                            {t('dpAllPlansOutDesc')}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <SelectServerPlan
                        variants={pkg.variants}
                        billingCycle={orderForm.billingCycle}
                        selectedId={selectedVariantId}
                        hourlyEnabled={pkg.hourlyBillingEnabled}
                        packageLocation={pkg.location}
                        unmetered={quotaIsUnlimited(pkg)}
                        promotions={pkg.promotions}
                        promoLimits={pkg.promoLimits}
                        nowMs={nowMs}
                        isHourly={isHourly}
                        selectedQuote={quoteFits ? quote : null}
                        freeIpMinGb={pkg.fulfillmentType === 'AUTO' && pkg.ipMode !== 'NAT' && !isHourly ? pkg.publicIpFreeMinRamGb : 0}
                        onSelect={(id) => { setSelectedVariantId(id); clearCoupon(); }}
                      />
                    )
                  )}

                  {/* VPS name */}
                  <div className={s.field}>
                    <label className={s.fieldLabel}>{t(isBareMetal ? 'dpServerName' : 'dpVpsName')}</label>
                    <input
                      className={s.input}
                      placeholder={t('dpVpsNamePlaceholder')}
                      value={orderForm.hostname}
                      onChange={(e) => setOrderForm({ ...orderForm, hostname: e.target.value })}
                      maxLength={255}
                    />
                  </div>

                  {/* City / sub-location (multi-city region, e.g. United States) */}
                  {subLocations.length > 0 && (
                    <div className={s.field}>
                      <div className={s.fieldLabelRow}>
                        <label className={s.fieldLabel} style={{ margin: 0 }}>{t('dpCityTitle')} <span className={s.req}>*</span></label>
                        {orderForm.subLocation && <span className={s.selectedTag}>{t('dpSelected')}</span>}
                      </div>
                      <div className={`${s.optGrid} ${s.optGrid3}`}>
                        {subLocations.map((sl) => {
                          const active = orderForm.subLocation === sl.code;
                          return (
                            <button key={sl.code} type="button" onClick={() => setOrderForm({ ...orderForm, subLocation: sl.code })}
                              className={`${s.optCard} ${active ? s.optCardActive : ''}`}>
                              <div className={s.optTitle}>{sl.label}</div>
                              {active && <span className={s.optCheck}><Check size={12} /></span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* OS */}
                  {(osTemplates.length > 0 || osNeedsPlan.length > 0) && (
                    <div className={s.field}>
                      <div className={s.fieldLabelRow}>
                        <label className={s.fieldLabel} style={{ margin: 0 }}>{t('dpOsTitle')} <span className={s.req}>*</span></label>
                        {osSelected && <span className={s.selectedTag}>{t('dpSelected')}</span>}
                      </div>
                      <div className={`${s.optGrid} ${s.optGrid3}`}>
                        {osTemplates.map((os) => {
                          const active = orderForm.osTemplate === os;
                          const win = /^win/i.test(os);
                          return (
                            <button key={os} type="button" onClick={() => setOrderForm({ ...orderForm, osTemplate: os })}
                              className={`${s.optCard} ${active ? s.optCardActive : ''}`}>
                              <div className={s.optTitle} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <OsIcon os={os} size={20} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{osLabel(os)}</span>
                              </div>
                              {win && Number(pkg.windowsInstallFee) > 0 && <div className={s.optNote}>+{formatPrice(Number(pkg.windowsInstallFee))}/install</div>}
                              {win && pkg.windowsEvaluation && <div className={s.optNote}>{t('dpWinEvalTag')}</div>}
                              {active && <span className={s.optCheck}><Check size={12} /></span>}
                            </button>
                          );
                        })}
                      </div>
                      {pkg.windowsEvaluation && /^win/i.test(String(orderForm.osTemplate || '')) && (
                        <div className={s.winEvalNote}><Info size={14} /><span>{t('dpWinEvalNote')}</span></div>
                      )}
                      {osNeedsPlan.map(({ need, names }) => (
                        <div key={`${need.ramMb}/${need.diskGb}/${need.vcpu}`} className={s.winEvalNote}>
                          <Info size={14} /><span>{t('dpOsNeedsPlan', { os: names.join(', '), spec: planSpecText(need) })}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* WebHorizon order-time add-ons: extra traffic + IP config.
                      Rendered only when the API attached them (WebHorizon only). */}
                  {pkg.webhorizonAddons && (
                    <>
                      <div className={s.field}>
                        <div className={s.fieldLabelRow}>
                          <label className={s.fieldLabel} style={{ margin: 0 }}>{t('dpMonthlyTraffic')}</label>
                        </div>
                        <select
                          value={orderForm.trafficKey}
                          onChange={(e) => setOrderForm({ ...orderForm, trafficKey: e.target.value })}
                          style={{ width: '100%', padding: '10px 12px', border: '1px solid var(--border-color-hover)', borderRadius: 8, fontSize: 14, color: 'var(--text-primary)', background: 'var(--bg-card)' }}>
                          {(pkg.webhorizonAddons.traffic || []).map((o) => (
                            <option key={o.key} value={o.key}>
                              {o.label}{o.monthlyIdr ? ` (+${formatPrice(o.monthlyIdr)}${t('dpPerMo')})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className={s.field}>
                        <div className={s.fieldLabelRow}>
                          <label className={s.fieldLabel} style={{ margin: 0 }}>{t('dpIpConfig')}</label>
                        </div>
                        <select
                          value={orderForm.ipKey}
                          onChange={(e) => setOrderForm({ ...orderForm, ipKey: e.target.value })}
                          style={{ width: '100%', padding: '10px 12px', border: '1px solid var(--border-color-hover)', borderRadius: 8, fontSize: 14, color: 'var(--text-primary)', background: 'var(--bg-card)' }}>
                          {(pkg.webhorizonAddons.ip || []).map((o) => (
                            <option key={o.key} value={o.key}>
                              {o.label}{o.monthlyIdr ? ` (${o.monthlyIdr > 0 ? '+' : ''}${formatPrice(o.monthlyIdr)}${t('dpPerMo')})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  {/* Billing cycle / hourly rate lives in the RIGHT column now,
                      directly above the order summary — the buyer picks the term
                      next to the running total + CTA instead of scrolling back up. */}

                  {/* IP type (BOTH only) */}
                  {pkg.ipMode === 'BOTH' && !isHourly && (
                    <div className={s.field}>
                      <label className={s.fieldLabel}>{t('dpIpType')}</label>
                      <div className={s.optGrid}>
                        {[
                          { id: 'NAT', label: 'NAT', desc: t('dpIpNatDesc') },
                          { id: 'PUBLIC', label: t('dpPublicIpLabel'), desc: t('dpIpPublicDesc') },
                        ].map((opt) => {
                          const active = orderForm.ipKind === opt.id;
                          const ipFree = opt.id === 'PUBLIC' && isPublicIpFree();
                          const sur = opt.id === 'PUBLIC' && !ipFree ? Number(pkg.publicIpSurchargeMonthly || 0) : 0;
                          const setup = opt.id === 'PUBLIC' && !ipFree ? Number(pkg.publicIpSetupFee || 0) : 0;
                          const freeFrom = opt.id === 'PUBLIC' && !ipFree && (sur > 0 || setup > 0) ? Number(pkg.publicIpFreeMinRamGb) || 0 : 0;
                          return (
                            <button key={opt.id} type="button" onClick={() => setOrderForm({ ...orderForm, ipKind: opt.id })}
                              className={`${s.optCard} ${active ? s.optCardActive : ''}`}>
                              <div className={s.optTitle}>{opt.label}</div>
                              <div className={s.optNote}>{opt.desc}</div>
                              {sur > 0 && <div style={{ fontSize: 12, color: 'var(--accent-strong)', fontWeight: 700, marginTop: 4 }}>+{formatPrice(sur)}{t('dpPerMo')}</div>}
                              {setup > 0 && <div style={{ fontSize: 11, color: 'var(--ink-faint)', fontWeight: 600, marginTop: 2 }}>+ setup {formatPrice(setup)} ({t('dpOnce')})</div>}
                              {ipFree && <div style={{ fontSize: 12, color: 'var(--accent-strong)', fontWeight: 700, marginTop: 4 }}>{t('dpPublicIpFree')}</div>}
                              {freeFrom > 0 && <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 600, marginTop: 2 }}>{t('dpPublicIpFreeFrom', { gb: freeFrom })}</div>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Add-ons — its own card so more add-ons (extra IPv4, hardware,
                  backups…) can be added here later without crowding Step 1.
                  Seller-owned dedicated only; semi-manual so it's a REQUEST the
                  seller confirms availability + cost of via chat. */}
              {isBareMetal && (
                <section className={`${s.card} ${s.pad}`}>
                  <SectionHead eyebrow={t('dpAddonEyebrow')} title={t('dpAddonTitle')} />
                  <div className={s.field}>
                    <label className={s.fieldLabel} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {t('dpExtraIpv4')}
                      {Number(pkg.addonPriceIpv4) > 0 && (
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-strong)', background: 'var(--accent-tint)', padding: '2px 8px', borderRadius: 20 }}>
                          +{formatPrice(Number(pkg.addonPriceIpv4))}{t('dpPerMo')}/IP
                        </span>
                      )}
                    </label>
                    <QuantityStepper value={orderForm.additionalIpv4} onChange={(v) => setOrderForm({ ...orderForm, additionalIpv4: v })} min={0} max={16} />
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 7 }}>
                      {Number(pkg.addonPriceIpv4) > 0 ? t(isHourly ? 'dpExtraIpv4PricedHourly' : 'dpExtraIpv4Priced') : t('dpExtraIpv4Hint')}
                    </div>
                  </div>
                </section>
              )}

              <FeatureGrid pkg={pkg} spec={spec} />
              <VideoCard pkg={pkg} />
              <AboutCard pkg={pkg} spec={spec} serverHw={serverHw} />

              {/* Reviews */}
              <section className={`${s.card} ${s.pad}`}>
                <SectionHead eyebrow={t('dpReviewsEyebrow')} title={t('dpReviewsTitle')} />
                {/* ReviewsList renders the one rating summary (score, breakdown, filters). */}
                <ProductReviewPanel packageId={pkg.id} hasUser={Boolean(user)} />
                <ReviewsList fetchUrl={`/api/marketplace/packages/${pkg.slug || pkg.id}/reviews`} pageSize={10} />
              </section>
            </div>

            {/* ── RIGHT: sticky order + seller ── */}
            <aside className={s.rightCol}>
              {/* Monthly / Hourly mode switch */}
              {hourlyAvailable() && (
                <div className={`${s.card} ${s.pad} ${s.billingDesktop}`}>
                  <BillingModePicker mode={billingMode} placement="desktop" onChange={(mode) => { setBillingMode(mode); clearCoupon(); }} />
                </div>
              )}

              {/* Billing cycle / hourly rate — moved out of the left config column
                  so the term sits next to the total. `.rightCol .cycleGrid` forces
                  a single column here (380px sidebar can't fit two cycle cards). */}
              {!isHourly && liveBonus && <PromoBanner bonus={liveBonus} cycleLabel={cyc} />}
              <div className={`${s.card} ${s.pad}`}>
                <label className={s.fieldLabel}>{isHourly ? t('rate') : t('dpBillingCycle')}</label>
                {isHourly ? (
                  <div className={s.totalBox} style={{ marginTop: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                      <span className={s.totalAmount} style={{ marginTop: 0 }}>{formatPrice(effectiveHourlyRate())}</span>
                      <span style={{ fontSize: 14, color: 'var(--accent)', fontWeight: 600 }}>{t('perHour')}</span>
                    </div>
                    {getIpv4HourlyExtra() > 0 && (
                      <p style={{ fontSize: 11.5, color: 'var(--ink-muted)', margin: '6px 0 0' }}>
                        {t('dpIpv4HourlyNote', { base: formatPrice(hourlyRate()), extra: formatPrice(getIpv4HourlyExtra()) })}
                      </p>
                    )}
                    <p style={{ fontSize: 12, color: 'var(--ink-muted)', margin: '8px 0 0', lineHeight: 1.5 }}>
                      {t('hourlyExplain', {
                        cap: formatPrice(priceForCycleHelper(priceSource(), 'MONTHLY')),
                        min: formatPrice(effHourlyMinBalance),
                      })}
                    </p>
                    {pkg?.fulfillmentType === 'AUTO' && (
                      <p style={{ fontSize: 12, color: 'var(--ink-muted)', margin: '6px 0 0', lineHeight: 1.5 }}>{t('hourlyEmptyNote')}</p>
                    )}
                  </div>
                ) : (
                  <div className={s.cycleGrid}>
                    {(() => {
                    // "Save" only when this cycle really is cheaper per month than paying monthly —
                    // a plan priced monthly × N (e.g. every HostHatch plan) saves nothing.
                    const monthlyList = priceForCycleHelper(priceSource(), 'MONTHLY');
                    const monthlyPerMo = monthlyList - (appliedPromo ? priceDiscount(appliedPromo, monthlyList, pkg.promoLimits) : 0);
                    return buyableCycles.map((c) => {
                      const active = orderForm.billingCycle === c.id;
                      const listTotal = priceForCycleHelper(priceSource(), c.id);
                      // Live seller promotion on this cycle's base price (same math as checkout).
                      const cut = appliedPromo ? priceDiscount(appliedPromo, listTotal, pkg.promoLimits) : 0;
                      const total = listTotal - cut;
                      const perMo = Math.round(total / (c.months || 1));
                      const badge = c.months === 3 ? t('dpBadgePopular') : (c.months >= 12 && perMo < Math.round(monthlyPerMo)) ? t('dpBadgeSave') : null;
                      const cycleBonus = bonusForCycle(liveBonus, c.id);
                      return (
                        <button key={c.id} type="button" onClick={() => { setOrderForm({ ...orderForm, billingCycle: c.id }); clearCoupon(); }}
                          className={`${s.cycleCard} ${active ? s.cycleCardActive : ''}`}>
                          <div style={{ minWidth: 0 }}>
                            <div className={s.cycleLabelRow}>
                              <span className={s.cycleLabel}>{cyc(c.id)}</span>
                              {badge && <span className={s.cycleBadge}>{badge}</span>}
                              {cycleBonus && (
                                // Compact (icon + length) so the cycle label keeps one line; full words in the tooltip.
                                <span className={s.cycleBadge} title={tp('bonusCycleTag', { bonus: bonusText(tp, cycleBonus) })}
                                  style={{ background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)', display: 'inline-flex', alignItems: 'center', gap: 3, whiteSpace: 'nowrap' }}>
                                  <Gift size={10} strokeWidth={2.5} />{bonusText(tp, cycleBonus)}
                                </span>
                              )}
                            </div>
                            <div className={s.cyclePerMo}>{formatPrice(perMo)}{t('dpPerMo')}</div>
                          </div>
                          <div className={s.cyclePrice} style={{ textAlign: 'right' }}>
                            {cut > 0 && <s style={{ display: 'block', fontSize: 11, fontWeight: 500, color: 'var(--ink-faint)' }}>{formatPrice(listTotal)}</s>}
                            <span style={cut > 0 ? { color: 'var(--accent-deal)' } : undefined}>{formatPrice(total)}</span>
                          </div>
                        </button>
                      );
                    });
                    })()}
                  </div>
                )}
              </div>

              <div className={`${s.cardFeature} ${s.pad}`}>
                <div className={s.orderEyebrow}>{t('dpOrderSummary')}</div>
                <div className={s.orderTitle}>{t('dpYourConfig')}</div>

                <div className={s.orderRows}>
                  <OrderRow k={t('dpRowPlan')} v={selectedVariant ? (selectedVariant.name + (selectedVariant.provider ? ` (${selectedVariant.provider})` : '')) : (pkg.productType === 'VARIANT' ? t('dpChoosePlan') : pkg.name)} muted={pkg.productType === 'VARIANT' && !selectedVariant} />
                  {spec && <OrderRow k={t('dpRowSpec')} v={pkg.fulfillmentType === 'BAREMETAL'
                    ? (pkg.bareMetalSpec ? [pkg.bareMetalSpec.cpu, pkg.bareMetalSpec.ramGb ? `${pkg.bareMetalSpec.ramGb} GB` : null, pkg.bareMetalSpec.disks].filter(Boolean).join(' · ') : '—')
                    : `${spec.vcpu} vCPU · ${spec.ramMb >= 1024 ? `${(spec.ramMb / 1024).toFixed(0)} GB` : `${spec.ramMb} MB`} · ${fmtDiskGb(spec.diskGb)}`} />}
                  <OrderRow k={t('dpRowRegion')} v={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CountryFlag location={pkg.location} />{pkg.location}</span>} />
                  <OrderRow k={t('dpRowOs')} v={shownOs ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><OsIcon os={shownOs} size={16} />{osLabel(shownOs)}{pkg.windowsEvaluation && /^win/i.test(shownOs) ? ` (${t('dpWinEvalTag')})` : ''}</span> : t('dpNotSelected')} muted={!shownOs} />
                  {isBareMetal && orderForm.additionalIpv4 > 0 && <OrderRow k={t('dpExtraIpv4')} v={getIpv4Surcharge() > 0 ? `+${orderForm.additionalIpv4} IPv4 · ${formatPrice(getIpv4Surcharge())}` : `+${orderForm.additionalIpv4} IPv4`} />}
                  <OrderRow k={t(isBareMetal ? 'dpServerName' : 'dpVpsName')} v={orderForm.hostname || t('dpAutoGenerate')} muted={!orderForm.hostname} />
                  <OrderRow k={t('dpRowBilling')} v={isHourly ? t('dpPerHour') : cyc(orderForm.billingCycle)} />
                  {pkg.fulfillmentType === 'MANUAL' && <OrderRow k={t('dpRowDelivery')} v={t('dpManualBySeller')} />}
                  {!isHourly && getPromoDiscount() > 0 && (
                    <>
                      <OrderRow k={tp('normalPrice')} v={<s>{formatPrice(getListPrice())}</s>} muted />
                      <OrderRow k={tp('promoRow', { name: appliedPromo?.name || tp('discount') })} v={<span style={{ color: 'var(--accent-deal)', fontWeight: 700 }}>−{formatPrice(getPromoDiscount())}</span>} />
                    </>
                  )}
                  {!isHourly && appliedBonus && (
                    <OrderRow k={tp('bonusRow')} v={<span style={{ color: 'var(--tint-accent-fg)', fontWeight: 700 }}>{tp('bonusRowValue', { bonus: bonusText(tp, appliedBonus) })}</span>} />
                  )}
                </div>

                <div className={s.divider} />

                {/* Coupon (monthly + logged-in) */}
                {user && !isHourly && (
                  <div style={{ marginBottom: 14 }}>
                    <div className={s.orderRowK} style={{ marginBottom: 6 }}>{t('dpCouponCode')}</div>
                    {couponState?.valid ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'var(--ok-bg)', border: '1px solid var(--ok-bd)', borderRadius: 10 }}>
                        <span style={{ flex: 1, fontSize: 12, color: 'var(--ok-fg)' }}>✓ <code style={{ fontWeight: 700 }}>{couponInput.toUpperCase()}</code> — {t('dpCouponSave', { amount: formatPrice(couponState.discount) })}</span>
                        <button type="button" className={s.btnSecondary} onClick={clearCoupon} style={{ padding: '4px 10px', fontSize: 11 }}>{t('dpRemove')}</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input className={s.input} value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="HEMAT10" style={{ flex: 1, minWidth: 0, textTransform: 'uppercase' }} maxLength={40} />
                        <button type="button" className={s.btnSecondary} onClick={applyCoupon} disabled={checkingCoupon || !couponInput.trim()} style={{ flexShrink: 0 }}>{checkingCoupon ? '...' : t('couponApply')}</button>
                      </div>
                    )}
                    {couponState && !couponState.valid && couponState.reason && <p style={{ fontSize: 11, color: 'var(--bad-fg)', marginTop: 4 }}>{couponState.reason}</p>}
                    {Array.isArray(pkg.vouchers) && pkg.vouchers.length > 0 && (
                      <VoucherChips vouchers={pkg.vouchers} onApply={pickVoucher} appliedCode={couponState?.valid ? couponInput : null} style={{ marginTop: 10 }} />
                    )}
                  </div>
                )}

                {user && walletLocked > 0 && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10, fontSize: 11.5, lineHeight: 1.5, color: 'var(--ink-muted)' }}>
                    <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{t('walletLockedNote', { amount: formatPrice(walletLocked) })}</span>
                  </div>
                )}

                {/* Hourly balance panel */}
                {isHourly && user && (
                  <div style={{ padding: 12, marginBottom: 14, borderRadius: 10, background: hourlyBalanceShort ? 'var(--bad-bg)' : 'var(--ok-bg)', border: `1px solid ${hourlyBalanceShort ? 'var(--bad-bd)' : 'var(--ok-bd)'}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>{t('walletBalance')}</span>
                      <span style={{ marginLeft: 'auto', color: hourlyBalanceShort ? 'var(--bad-fg)' : 'var(--accent)', fontWeight: 700 }}>{formatPrice(walletBalance)}</span>
                    </div>
                    <div style={{ marginTop: 8, fontSize: 11.5, color: hourlyBalanceShort ? 'var(--bad-fg)' : 'var(--ink-muted)', lineHeight: 1.5 }}>
                      {hourlyBalanceShort
                        ? t('hourlyMinBalanceWarn', { min: formatPrice(effHourlyMinBalance) })
                        : hourlyMinHours > 0
                          // prepaid block: the first block leaves the wallet at checkout (held until delivery)
                          ? t('hourlyBlockBalanceOk', { amount: formatPrice(Math.round(effectiveHourlyRate() * hourlyMinHours)), hours: hourlyMinHours })
                          : t('hourlyBalanceOk', { min: formatPrice(effHourlyMinBalance) })}
                    </div>
                    {hourlyMinHours > 0 && (
                      <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                        {t('hourlyMinHoursNote', { hours: hourlyMinHours })}
                      </div>
                    )}
                    {hourlyBalanceShort && <a href="/buyer/wallet" className={s.btnSecondary} style={{ marginTop: 10, display: 'inline-flex' }}>{t('topUpWallet')}</a>}
                  </div>
                )}

                {/* Wallet (monthly) */}
                {!isHourly && walletBalance > 0 && (() => {
                  const price = getNetPrice();
                  const applied = useWallet ? Math.min(walletBalance, price) : 0;
                  const remaining = price - applied;
                  const fullyCovered = applied > 0 && remaining === 0;
                  const effectiveMin = Math.min(minWalletUsage, walletBalance, price);
                  const minBlocks = walletBalance < minWalletUsage && walletBalance < price;
                  return (
                    <div style={{ padding: 12, marginBottom: 14, background: useWallet ? 'var(--ok-bg)' : 'var(--card-muted)', border: `1px solid ${useWallet ? 'var(--ok-bd)' : 'var(--border-subtle)'}`, borderRadius: 10, opacity: minBlocks ? 0.7 : 1 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: minBlocks ? 'not-allowed' : 'pointer', fontSize: 13 }}>
                        <input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} disabled={minBlocks} style={{ accentColor: 'var(--accent)' }} />
                        <span style={{ fontWeight: 600 }}>{t('useWallet')}</span>
                        <span style={{ marginLeft: 'auto', color: 'var(--accent)', fontWeight: 700 }}>{formatPrice(walletBalance)}</span>
                      </label>
                      {minBlocks && (
                        <div style={{ marginTop: 8, fontSize: 11, color: 'var(--warn-fg)', background: 'var(--warn-soft-bg)', padding: 8, borderRadius: 6, border: '1px solid var(--warn-bd)' }}>
                          {t.rich('walletMinHint', { amount: formatPrice(minWalletUsage), strong: (chunks) => <strong>{chunks}</strong> })}
                        </div>
                      )}
                      {!minBlocks && minWalletUsage > 0 && <div style={{ marginTop: 6, fontSize: 11, color: 'var(--ink-faint)' }}>{t('dpMinUsage', { amount: formatPrice(effectiveMin) })}</div>}
                      {useWallet && !minBlocks && (
                        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--ink-muted)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span>{t('dpOrderTotal')}</span><span>{formatPrice(price)}</span></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'var(--ok-fg)' }}><span>{t('dpWalletApplied')}</span><span>−{formatPrice(applied)}</span></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px dashed var(--border-color-hover)', fontWeight: 700 }}><span>{t('viaGateway')}</span><span>{fullyCovered ? t('dpPaid') : formatPrice(remaining)}</span></div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Auto-renew for supported monthly products. */}
                {canAutoRenew && (
                  <label className={s.autoRenewBox}>
                    <input type="checkbox" checked={autoRenew} onChange={(e) => setAutoRenew(e.target.checked)} />
                    <span>
                      <span className={s.autoRenewTitle}>{t('dpAutoRenew')}</span>
                      <span className={s.autoRenewDesc}>{t('dpAutoRenewDesc')}</span>
                    </span>
                  </label>
                )}

                {/* Quantity — buy N units. Each unit becomes a separate order,
                    paid together via the cart's combined pay-group. Hidden for
                    hourly (pay-as-you-go, no fixed unit price) and for BAREMETAL
                    (a dedicated box is a single physical unit — qty stays 1). */}
                {!isHourly && !isBareMetal && (() => {
                  const activeVariant = (pkg.variants || []).find((v) => v.id === selectedVariantId);
                  const availStock = Number(activeVariant?.stock ?? pkg.stock ?? 20);
                  // A promotion with a per-buyer cap can't be bought beyond it at the promo price.
                  const promoCap = (appliedPromo && appliedPromo.perBuyerLimit) ? Number(appliedPromo.perBuyerLimit) : 20;
                  const maxQty = Math.max(1, Math.min(20, availStock || 20, promoCap));
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, margin: '2px 0 12px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>{tc('quantity')}</span>
                      <QuantityStepper value={qty} onChange={setQty} max={maxQty} availableLabel={availStock <= 20 ? tc('available', { n: maxQty }) : null} />
                    </div>
                  );
                })()}

                {/* Total */}
                <div className={s.totalBox}>
                  <div className={s.totalTopRow}>
                    <span>{isHourly ? t('rate') : t('dpTotalWith', { cycle: cyc(orderForm.billingCycle) })}</span>
                    {!isHourly && <span>≈ {formatPrice(Math.round(getPrice() / (CYCLES.find((c) => c.id === orderForm.billingCycle)?.months || 1)))}/bln</span>}
                  </div>
                  <div className={s.totalAmount}>
                    {isHourly
                      ? <>{formatPrice(effectiveHourlyRate())}<span style={{ fontSize: 13, fontWeight: 600 }}>{t('perHour')}</span></>
                      : ((couponState?.valid || getPromoDiscount() > 0) && qty === 1)
                        ? <><s>{formatPrice(getListPrice())}</s> {formatPrice(getNetPrice())}</>
                        : formatPrice(getPrice() * qty)}
                  </div>
                  {!isHourly && couponState?.valid && qty === 1 && getNetPrice() <= 0 && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--status-paid-fg)', marginTop: 4 }}>{tp('freeNote')}</div>
                  )}
                  {!isHourly && (couponState?.valid || getPromoDiscount() > 0) && (
                    <div style={{ fontSize: 11, color: 'var(--ink-faint)', marginTop: 4, lineHeight: 1.45 }}>
                      {tp(appliedPromo?.discountDuration === 'RECURRING' ? 'recurringPeriodNote' : 'firstPeriodNote')}
                      {appliedPromo?.discountDuration === 'RECURRING' && couponState?.valid && <> {tp('voucherFirstPeriodNote')}</>}
                    </div>
                  )}
                  {!isHourly && qty > 1 && (
                    <div style={{ fontSize: 12, color: 'var(--ink-faint)', marginTop: 2 }}>{qty} × {formatPrice(getPrice())}</div>
                  )}
                </div>

                {!isHourly && appliedPromo?.endsAt && getPromoDiscount() > 0 && (
                  <div className={s.promoCountdown} data-promo-countdown><Countdown endsAt={appliedPromo.endsAt} /></div>
                )}
                <button type="submit" className={`${s.btnPrimary} ${s.wFull} ${s.mt10}`} style={{ padding: '12px', fontSize: 15 }}
                  disabled={ordering || pkg.stock <= 0 || (user && isHourly && hourlyBalanceShort)}>
                  {user ? <Zap size={16} /> : <LogIn size={16} />}
                  {ordering ? t('btnProcessing') : pkg.stock <= 0 ? t('btnOutOfStock') : !user ? t('btnLoginToOrder') : qty > 1 ? tc('orderNUnits', { n: qty }) : isHourly ? t('btnStartHourly') : t('btnCreateVps')}
                </button>
                <button type="button" className={`${s.btnSecondary} ${s.wFull} ${s.mt10}`} onClick={addToCart} disabled={pkg.stock <= 0}>
                  <ShoppingCart size={15} /> {t('dpAddToCart')}
                </button>

                {pkg.stock <= 0 && (
                  <>
                    <button type="button" onClick={toggleStockAlert} disabled={stockAlertBusy}
                      className={`${s.btnSecondary} ${s.wFull} ${s.mt10}`}
                      style={{ borderColor: stockAlertOn ? 'var(--accent-line)' : undefined, background: stockAlertOn ? 'var(--accent-tint)' : undefined, color: stockAlertOn ? 'var(--accent-strong)' : undefined }}>
                      {stockAlertOn ? <BellRing size={15} /> : <Bell size={15} />}
                      {stockAlertOn ? t('stockAlertActive') : t('stockAlertBtn')}
                    </button>
                    <p style={{ fontSize: 11, color: 'var(--ink-faint)', textAlign: 'center', marginTop: 6, lineHeight: 1.5 }}>
                      {stockAlertOn ? t('stockAlertActiveHint') : t('stockAlertHint')}
                    </p>
                  </>
                )}

                <div className={s.payNote}><Shield size={13} /> {t('dpSecurePayment')}</div>
                {affOffer && (
                  affCode ? (
                    <button type="button" onClick={copyAffiliateLink} className={`${s.btnSecondary} ${s.wFull} ${s.mt10}`}
                      style={{ borderColor: 'var(--tint-accent-bd)', color: 'var(--tint-accent-fg)', background: 'var(--tint-accent-bg)' }}>
                      {tp('shareEarn', { pct: affOffer.commissionPercent })}
                    </button>
                  ) : (
                    <p style={{ fontSize: 11, color: 'var(--ink-faint)', textAlign: 'center', marginTop: 8 }}>
                      <Link href="/buyer/affiliate" style={{ color: 'var(--accent-strong)', fontWeight: 600, textDecoration: 'underline' }}>
                        {tp('shareJoin', { pct: affOffer.commissionPercent })}
                      </Link>
                    </p>
                  )
                )}
                <p style={{ fontSize: 11, color: 'var(--ink-faint)', textAlign: 'center', marginTop: 6 }}>{stockText(pkg.stock)} {t('dpUnitsAvailable')}</p>

                {/* Resold cloud lines run on WebHorizon/HostHatch/Vultr upstream,
                    whose AUP is stricter than ours and can terminate a VPS — so
                    surface the usage rules BEFORE the buyer commits, not only on request. */}
                {['WEBHORIZON_MONTHLY', 'HOSTHATCH_MONTHLY', 'VULTR_MONTHLY', 'DATALIX_MONTHLY'].includes(pkg.fulfillmentType) && (
                  <p style={{ fontSize: 11, color: 'var(--ink-faint)', textAlign: 'center', marginTop: 8, lineHeight: 1.5 }}>
                    {t('dpAupNotice')}{' '}
                    <a href="/p/aup-cloud" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-strong)', fontWeight: 600, textDecoration: 'underline' }}>
                      {t('dpAupLink')}
                    </a>
                  </p>
                )}
              </div>

              <SellerCard pkg={pkg} />
            </aside>
          </div>

          {/* Mobile floating buy bar */}
          <MobileBuyBar
            price={isHourly ? effectiveHourlyRate() : getPrice()}
            label={isHourly ? t('dpHourlyRate') : cyc(orderForm.billingCycle)}
            perHour={isHourly}
            ordering={ordering}
            disabled={ordering || pkg.stock <= 0 || (user && isHourly && hourlyBalanceShort)}
            cta={pkg.stock <= 0 ? t('btnOutOfStock') : !user ? t('btnLoginToOrder') : t('dpBuy')}
          />
        </form>
      </div>
    </div>
  );
}

/* ============================ presentational pieces ============================ */

function BillingModePicker({ mode, placement, onChange }) {
  const t = useTranslations('marketplace');
  return (
    <fieldset className={s.billingPicker}>
      <legend className={s.billingLegend}>
        <span className={s.billingHeading}><CreditCard size={17} aria-hidden="true" />{t('dpBillingMode')}</span>
        {mode === 'HOURLY' && <span className={s.billingBadge}>{t('dpHourlyFlexible')}</span>}
      </legend>
      <div className={s.billingOptions}>
        {[
          { id: 'MONTHLY', title: t('modeMonthly'), note: t('modeMonthlySub') },
          { id: 'HOURLY', title: t('modeHourly'), note: t('modeHourlySub') },
        ].map((option) => (
          <label key={option.id} className={s.billingOption}>
            <input type="radio" name={`billing-mode-${placement}`} value={option.id}
              checked={mode === option.id} onChange={() => onChange(option.id)}
              aria-labelledby={`billing-title-${placement}-${option.id}`}
              aria-describedby={`billing-note-${placement}-${option.id}`} />
            <span id={`billing-title-${placement}-${option.id}`} className={s.billingOptionTitle}>{option.title}</span>
            <span id={`billing-note-${placement}-${option.id}`} className={s.billingOptionNote}>{option.note}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Catalogue the product belongs to — the breadcrumb's third crumb. */
function crumbCategory(pkg, t) {
  const ft = String(pkg.fulfillmentType || '');
  if (ft === 'BAREMETAL') return { label: t('dpCrumbDedicated'), href: '/marketplace/dedicated' };
  if (ft.startsWith('PROXY')) return { label: t('dpCrumbProxy'), href: '/marketplace/proxy' };
  return { label: t('dpCrumbCloud'), href: '/marketplace?cat=vps' };
}

function Breadcrumb({ pkg }) {
  const t = useTranslations('marketplace');
  const cat = crumbCategory(pkg, t);
  return (
    <nav className={s.breadcrumb} aria-label="Breadcrumb">
      <Link href="/">{t('dpCrumbHome')}</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <Link href="/marketplace">Marketplace</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <Link href={cat.href}>{cat.label}</Link>
      <ChevronRight size={13} aria-hidden="true" />
      <span className={s.current} aria-current="page">{pkg.name}</span>
    </nav>
  );
}

function SectionHead({ eyebrow, title, hint }) {
  return (
    <div className={s.secHead}>
      <div className={s.eyebrow}>{eyebrow}</div>
      <h2 className={s.secTitle}>{title}</h2>
      {hint && <p className={s.secHint}>{hint}</p>}
    </div>
  );
}

function Hero({ pkg, startingPerMo, listPerMo }) {
  const t = useTranslations('marketplace');
  const seller = pkg.seller || {};
  const verified = seller.verified || seller.isVerified || seller.stats?.verified;
  const wordmark = String(pkg.name || '').split(/\s+/)[0] || 'VPS';
  return (
    <section className={`${s.card} ${s.hero}`}>
      {/* Every uploaded image: cover in the 16:10 frame, the rest via prev/next + thumbnails. */}
      <ProductGallery images={pkg.images} name={pkg.name} fallback={<div className={s.heroWordmark}>{wordmark}</div>}>
        <div className={s.heroTop}>
          <button type="button" className={s.iconChip} aria-label={t('dpShare')}
            onClick={() => { try { navigator.share?.({ title: pkg.name, url: window.location.href }) || navigator.clipboard?.writeText(window.location.href); } catch { /* noop */ } }}>
            <Share2 size={16} />
          </button>
        </div>
        {pkg.featured && <span className={s.heroBadge}><Sparkles size={14} /> {t('featured')}</span>}
      </ProductGallery>

      <div className={s.heroHeader}>
        <div className={s.heroMeta}>
          <div className={s.tagRow}>
            {verified && <span className={s.verifiedTag}><BadgeCheck size={14} /> {t('dpVerifiedSeller')}</span>}
            {verified && <span>·</span>}
            <span>{pkg.fulfillmentType === 'BAREMETAL' ? 'Dedicated Server' : (pkg.productType === 'VARIANT' ? 'Cloud VPS' : 'VPS')}</span>
            {/* Supplier code — the plan list below ("Pilih Plan Server") looks
                near-identical between suppliers (e.g. Singapore carries both a
                HostHatch NVMe line and a WebHorizon EPYC line), so name the
                source here. Own products render nothing. */}
            {(() => {
              const ps = providerShort(pkg.fulfillmentType);
              return ps ? (
                <>
                  <span>·</span>
                  <span title={ps.label} style={{
                    fontSize: 10, fontWeight: 800, letterSpacing: '.04em',
                    padding: '2px 6px', borderRadius: 5, background: ps.bg, color: ps.fg,
                    border: `1px solid color-mix(in srgb, ${ps.fg} 13%, transparent)`,
                  }}>{ps.short}</span>
                </>
              ) : null;
            })()}
          </div>
          <h1 className={s.heroTitle}>{pkg.name}</h1>
          <div className={s.heroSubRow}>
            <span className={s.heroSubItem}><Store size={16} /> {seller.storeName || '—'}</span>
            {Number(pkg.rating) > 0 && (
              <span className={s.heroSubItem}>
                <Star size={16} style={{ fill: '#fbbf24', color: '#fbbf24' }} />
                <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{Number(pkg.rating).toFixed(1)}</span>
                <span>({pkg.reviewCount || 0} {t('dpReviewsWord')})</span>
              </span>
            )}
            <span className={s.heroSubItem}><MapPin size={16} /> <CountryFlag location={pkg.location} /> {pkg.location}</span>
          </div>
        </div>

        <div className={s.heroPriceWrap}>
          <div>
            <div className={s.heroPriceLabel}>{t('dpStartingFrom')}</div>
            {Number.isFinite(listPerMo) && listPerMo > startingPerMo && (
              <s style={{ display: 'block', fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'right' }}>{formatPrice(listPerMo)}</s>
            )}
            <div className={s.heroPrice} style={Number.isFinite(listPerMo) && listPerMo > startingPerMo ? { color: 'var(--accent-deal)' } : undefined}>
              {formatPrice(Number.isFinite(startingPerMo) ? startingPerMo : 0)}<small>{t('dpPerMo')}</small>
            </div>
          </div>
          <div className={s.heroStock}>{stockText(pkg.stock)} {t('dpUnitsAvailable')}</div>
        </div>
      </div>
    </section>
  );
}

// Spec-tile quota: "5 TB", "1.5 TB", "800 GB" (the plan cards keep fmtQuota's "5.00 TB").
function fmtQuotaShort(gb) {
  return gb >= 1024 ? `${+(gb / 1024).toFixed(2)} TB` : `${gb} GB`;
}

/**
 * Six-tile spec card (mirrors the Vultr bare-metal "hardware specs" card). It
 * follows the SELECTED plan. Captions come from `pkg.specHints[cpuNote]` when the
 * line's catalogue knows them (CPU model, RAM type, disk, network note), else
 * generic captions that are true for any VPS. The uplink tile needs a known port
 * speed; without one it becomes a location tile so the grid never shows a bare "—".
 */
function SpecsCard({ spec, pkg }) {
  const t = useTranslations('marketplace');
  const isBareMetal = pkg.fulfillmentType === 'BAREMETAL';
  // Quota-first, from the SELECTED variant when it carries bandwidth fields, so the
  // tiles always agree with the plan card below.
  const bw = bwSource(spec, pkg);
  const port = bw?.bandwidthMbps ? fmtSpeed(bw.bandwidthMbps) : null;
  const locationTile = {
    Icon: MapPin, k: t('dpSpecLblLoc'),
    v: (isBareMetal && pkg.bareMetalSpec?.location) || pkg.location || '—',
    sub: t('dpSpecLocSub'),
  };
  let title, desc, items;
  if (isBareMetal) {
    // Dedicated box: spec.vcpu/ramMb/diskGb are placeholders — show the real
    // hardware resolved by the API (pkg.bareMetalSpec).
    const b = pkg.bareMetalSpec || {};
    title = t('dpSpecTitleMetal');
    desc = t('dpSpecDescMetal');
    items = [
      { Icon: Cpu, k: t('dpSpecLblCpu'), v: b.cpu || '—', sub: t('dpSpecCpuSubMetal') },
      { Icon: MemoryStick, k: t('dpSpecLblRam'), v: b.ramGb ? `${b.ramGb} GB` : '—', sub: t('dpSpecRamSubMetal') },
      { Icon: HardDrive, k: t('dpSpecLblDisk'), v: b.disks || '—', sub: t('dpSpecDiskSubMetal') },
      { Icon: Network, k: t('dpSpecLblNet'), v: b.bandwidth || fmtEgress(bw, quotaIsUnlimited(pkg)), sub: t('dpSpecNetSubMetal') },
      locationTile,
      // Dashboard power control needs a verified BMC (FULL_AUTO); a semi-manual box
      // is handed over by the seller, so it must not promise more.
      { Icon: Layers, k: t('dpSpecLblAccess'), v: t('dpSpecRoot'), sub: b.mgmtMode === 'FULL_AUTO' ? t('dpSpecAccMetalAuto') : t('dpSpecAccMetalManual') },
    ];
  } else {
    const hint = (spec.cpuNote && pkg.specHints?.[spec.cpuNote]) || null;
    const ram = spec.ramMb >= 1024 ? `${(spec.ramMb / 1024).toFixed(0)} GB` : `${spec.ramMb} MB`;
    const quota = bw?.bandwidthGb ? fmtQuotaShort(bw.bandwidthGb) : null;
    const unlimited = quotaIsUnlimited(pkg);
    // Access caption from the package's panel features; packages without the flags
    // (older own-infra ones) keep the generic dashboard / SSH wording.
    const f = pkg.features && typeof pkg.features === 'object' ? pkg.features : null;
    const parts = f
      ? [f.console && t('dpSpecAccConsole'), (f.restart || f.stop) && t('dpSpecAccPower'), f.reinstall && t('dpSpecAccReinstall')].filter(Boolean)
      : [];
    const accessSub = parts.length ? parts.join(' · ')
      : (f || pkg.fulfillmentType === 'MANUAL') ? t('dpSpecAccSsh') : t('dpSpecAccPanel');
    title = t('dpSpecTitleVps');
    desc = pkg.productType === 'VARIANT' && (pkg.variants?.length || 0) > 1 ? t('dpSpecDescVps') : t('dpSpecDescSingle');
    items = [
      { Icon: Cpu, k: t('dpSpecLblCpu'), v: t('dpSpecVcpu', { n: spec.vcpu }), sub: hint?.cpu || spec.cpuNote || t('dpSpecCpuSub') },
      { Icon: MemoryStick, k: t('dpSpecLblRam'), v: ram, sub: hint?.ram || t('dpSpecRamSub') },
      { Icon: HardDrive, k: t('dpSpecLblDisk'), v: fmtDiskGb(spec.diskGb), sub: hint?.disk || t('dpSpecDiskSub') },
      port ? { Icon: Network, k: t('dpSpecLblPort'), v: port, sub: hint?.net || t('dpSpecPortSub') } : locationTile,
      {
        Icon: Activity, k: t('dpSpecLblBw'),
        v: quota || (unlimited ? t('dpSpecUnlimited') : '—'),
        sub: quota ? t('dpSpecBwQuotaSub') : unlimited ? t('dpSpecBwUnlimSub') : t('dpSpecBwPolicySub'),
      },
      { Icon: Layers, k: t('dpSpecLblAccess'), v: t('dpSpecRoot'), sub: accessSub },
    ];
  }
  return (
    <section className={`${s.card} ${s.pad}`}>
      <div className={s.specHead}>
        <span className={s.specBadge}><Cpu size={18} /></span>
        <div style={{ minWidth: 0 }}>
          <h2 className={s.specTitle}>{title}</h2>
          <p className={s.specDesc}>{desc}</p>
        </div>
      </div>
      <div className={s.specGrid}>
        {items.map((it) => (
          <div key={it.k} className={s.specItem}>
            <div className={s.specLabel}><it.Icon size={15} /> {it.k}</div>
            <div className={s.specVal}>{it.v}</div>
            {it.sub ? <div className={s.specSub}>{it.sub}</div> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function FeatureGrid({ pkg, spec }) {
  const t = useTranslations('marketplace');
  const isBareMetal = pkg.fulfillmentType === 'BAREMETAL';
  // A seller-owned dedicated box only auto-provisions + accepts dashboard power
  // control when it has a verified BMC (mgmtMode FULL_AUTO). A semi-manual box is
  // set up + power-cycled by the seller by hand, so it must NOT promise either —
  // otherwise the "Yang kamu dapatkan" card advertises capabilities the box lacks.
  const auto = isBareMetal
    ? pkg.bareMetalSpec?.mgmtMode === 'FULL_AUTO'
    : Boolean(pkg.fulfillmentType && pkg.fulfillmentType !== 'MANUAL');
  // Follow the selected plan, and format the quota (1024 GB reads as 1.00 TB)
  // so this can't contradict the plan card or the Network tile.
  const bw = bwSource(spec, pkg);
  // Dashboard control, only what the package really allows (resolveFeatures). It
  // needs `auto`: a MANUAL VPS has no panel (the seller hands over SSH/RDP) and a
  // semi-manual box is power-cycled by the seller. Resold lines without power or
  // reinstall (WebHorizon, VPSTTT) get no card either, and the power-only ones
  // (HostHatch, Datalix) must not promise a reinstall.
  const ctl = auto ? resolveFeatures(pkg.features) : null;
  let control = null;
  if (ctl) {
    const power = ctl.restart && ctl.stop ? t('dpFeatActPower')
      : ctl.restart ? t('dpFeatActStart')
        : ctl.stop ? t('dpFeatActStop') : null;
    if (ctl.restart && ctl.stop && ctl.reinstall) control = { Icon: Gauge, title: t('dpFeatControlTitle'), desc: t('dpFeatControlDesc') };
    else if (power) control = { Icon: Power, title: t('dpFeatPowerTitle'), desc: t(ctl.reinstall ? 'dpFeatPowerReinstallDesc' : 'dpFeatPowerDesc', { actions: power }) };
    else if (ctl.reinstall) control = { Icon: RotateCcw, title: t('dpFeatReinstallTitle'), desc: t('dpFeatReinstallDesc') };
  }
  const feats = [
    auto
      ? { Icon: Zap, title: t('dpFeatAutoTitle'), desc: t('dpFeatAutoDesc') }
      : { Icon: Clock, title: t('dpFeatManualTitle'), desc: t('dpFeatManualDesc') },
    // Desc is the PORT SPEED, so it stays empty when no speed is known. It used
    // to fall back to "no quota limit" — a claim about QUOTA — which flatly
    // contradicted a title like "1.00 TB egress" on the 18 packages that carry a
    // quota but no speed label.
    // On a resold line with no known quota, lead with the PORT SPEED instead of
    // claiming "unlimited" — see quotaIsUnlimited().
    ...(bw.bandwidthGb || quotaIsUnlimited(pkg)
      ? [{ Icon: Wifi, title: bw.bandwidthGb ? t('dpFeatEgress', { amount: fmtQuota(bw.bandwidthGb) }) : t('dpFeatEgressUnlim'), desc: bw.bandwidthMbps ? t('dpFeatPort', { speed: fmtSpeed(bw.bandwidthMbps) }) : '' }]
      : bw.bandwidthMbps
        ? [{ Icon: Wifi, title: t('dpFeatPort', { speed: fmtSpeed(bw.bandwidthMbps) }), desc: '' }]
        : []),
    ...(control ? [control] : []),
    { Icon: Shield, title: t('dpFeatRootTitle'), desc: t('dpFeatRootDesc') },
  ];
  return (
    <section className={`${s.card} ${s.pad}`}>
      <SectionHead eyebrow={t('dpFeatEyebrow')} title={t('dpFeatTitle')} />
      <div className={s.featGrid}>
        {feats.map((f) => (
          <div key={f.title} className={s.featCard}>
            <span className={s.featIcon}><f.Icon size={20} /></span>
            <div style={{ minWidth: 0 }}>
              <div className={s.featTitle}>{f.title}</div>
              {f.desc ? <div className={s.featDesc}>{f.desc}</div> : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// Optional seller promo video — a YouTube/Vimeo embed. Renders nothing when the
// package has no (or an unsupported) video link, so it never shows an empty box.
function VideoCard({ pkg }) {
  const t = useTranslations('marketplace');
  const embed = toEmbedUrl(pkg.videoUrl);
  if (!embed) return null;
  return (
    <section className={`${s.card} ${s.pad}`}>
      <SectionHead eyebrow={t('dpVideoEyebrow')} title={t('dpVideoTitle')} />
      <div style={{ position: 'relative', paddingTop: '56.25%', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
        <iframe
          src={embed}
          title={pkg.name}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
        />
      </div>
    </section>
  );
}

function AboutCard({ pkg, spec, serverHw }) {
  const t = useTranslations('marketplace');
  const bw = bwSource(spec, pkg); // follow the selected plan, same as the tile
  const highlights = [];
  if (pkg.location) highlights.push(t('dpHlLocation', { loc: pkg.location }));
  // Say nothing about egress on a resold line with an unknown quota rather than
  // asserting it is unlimited — see quotaIsUnlimited().
  if (bw.bandwidthGb) highlights.push(t('dpHlEgress', { amount: fmtQuota(bw.bandwidthGb) }));
  else if (quotaIsUnlimited(pkg)) highlights.push(t('dpHlEgressUnlim'));
  // Same full-auto gate as FeatureGrid: a semi-manual dedicated box isn't
  // auto-provisioned, so don't list that highlight for it.
  const autoProvisioned = pkg.fulfillmentType === 'BAREMETAL'
    ? pkg.bareMetalSpec?.mgmtMode === 'FULL_AUTO'
    : Boolean(pkg.fulfillmentType && pkg.fulfillmentType !== 'MANUAL');
  if (autoProvisioned) highlights.push(t('dpHlAuto'));
  if (Array.isArray(pkg.osTemplates) && pkg.osTemplates.length) highlights.push(t('dpHlOs', { n: pkg.osTemplates.length }));
  if (!pkg.description && !(pkg.productType === 'VARIANT' && serverHw) && !highlights.length) return null;
  return (
    <section className={`${s.card} ${s.pad}`}>
      <SectionHead eyebrow={t('dpAboutEyebrow')} title={t('dpAboutTitle')} />
      {pkg.productType === 'VARIANT' && serverHw && <ServerSpecsInline hw={serverHw} />}
      {pkg.description && <p className={s.aboutText}>{pkg.description}</p>}
      {highlights.length > 0 && (
        <ul className={s.highlights}>
          {highlights.map((h) => <li key={h}><Check size={16} /><span>{h}</span></li>)}
        </ul>
      )}
    </section>
  );
}

function OrderRow({ k, v, muted }) {
  return (
    <div className={s.orderRow}>
      <span className={s.orderRowK}>{k}</span>
      <span className={`${s.orderRowV} ${muted ? s.muted || 'muted' : ''}`} style={muted ? { fontStyle: 'italic', fontWeight: 500, color: 'var(--ink-faint)' } : undefined}>{v}</span>
    </div>
  );
}

function SellerCard({ pkg }) {
  const t = useTranslations('marketplace');
  const seller = pkg.seller || {};
  const st = seller.stats || {};
  const verified = seller.verified || seller.isVerified || st.verified;
  return (
    <div className={`${s.card} ${s.pad}`}>
      <div className={s.orderEyebrow}>{t('dpSeller')}</div>
      <div className={s.sellerRow} style={{ marginTop: 12 }}>
        <div className={s.sellerAvatar}>
          <SellerAvatarInner seller={seller} />
          {st.online && <span className={s.sellerOnline} />}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className={s.sellerName}>
            <span className={s.sellerNameText}>{seller.storeName || '—'}</span>
            {verified && <BadgeCheck size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
          </div>
          <div className={s.sellerTagline}>{seller.description || (st.online ? t('storeOnline') : lastActiveText(st.lastActive, t))}</div>
        </div>
      </div>

      <div className={s.sellerStats}>
        <div className={s.sellerStat}><div className={s.sellerStatV}>{st.rating > 0 ? st.rating.toFixed(1) : t('dpSellerNew')}</div><div className={s.sellerStatK}>{t('dpSellerRating')}</div></div>
        <div className={s.sellerStat}><div className={s.sellerStatV}>{formatCompact(st.productCount)}</div><div className={s.sellerStatK}>{t('dpSellerProducts')}</div></div>
        <div className={s.sellerStat}><div className={s.sellerStatV}>{joinedAgo(st.memberSince, t)}</div><div className={s.sellerStatK}>{t('dpSellerJoined')}</div></div>
      </div>

      <div className={s.sellerActions}>
        <AskSeller
          sellerId={seller.id}
          packageId={pkg.id}
          sellerName={seller.storeName}
          packageName={pkg.name}
          packageImage={pkg.images?.[0]?.url}
          packageSlug={pkg.slug}
          triggerStyle={{ width: 'auto', whiteSpace: 'nowrap' }}
        />
        <a href={`/marketplace/store/${seller.slug || seller.id}`} className={s.btnSecondary} style={{ padding: '8px 12px', fontSize: 14, minHeight: 40 }}>
          <Store size={15} /> {t('dpVisitStore')}
        </a>
      </div>

      <div className={s.sellerNote}><Clock size={14} /> {t('dpChatReply')}</div>
    </div>
  );
}

function SellerAvatarInner({ seller }) {
  const src = seller?.logoUrl || seller?.user?.avatarUrl || null;
  const initial = seller?.storeName?.charAt(0)?.toUpperCase() || '?';
  return (
    <div className={s.sellerAvatarInner}>
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={absUrl(src)} alt={seller.storeName || 'Store'} />
        : initial}
    </div>
  );
}

function MobileBuyBar({ price, label, perHour, ordering, disabled, cta }) {
  const t = useTranslations('marketplace');
  const barRef = useRef(null);
  useMobileBottomSlot(barRef, true);
  return (
    <div ref={barRef} className={s.mobileBar}>
      <div className={s.mobileBarInner}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className={s.mobileBarLabel}>{perHour ? label : t('dpBarTotal', { label })}</div>
          <div className={s.mobileBarPrice} aria-live="polite" aria-atomic="true">{formatPrice(price)}{perHour ? <span>{t('perHour')}</span> : ''}</div>
        </div>
        <button type="submit" className={`${s.btnPrimary} ${s.mobileBarBtn}`} disabled={disabled}>
          <ShoppingCart size={16} /> <span>{ordering ? '…' : cta}</span>
        </button>
      </div>
    </div>
  );
}

/* ============================ shared helpers (unchanged logic) ============================ */

/* countryCodeFromLocation now lives in lib/countryFlag.js — shared with the
   marketplace grid + filter sidebar. The local keyword table this replaced was
   missing Norway and Austria, so "Oslo, Norway" fell through to the globe. */

function CountryFlag({ location, size = 20 }) {
  const cc = countryCodeFromLocation(location);
  if (!cc) return <Globe size={size - 2} strokeWidth={1.8} color="#94a3b8" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${cc}.png`}
      srcSet={`https://flagcdn.com/w80/${cc}.png 2x`}
      alt={location}
      width={size}
      height={Math.round(size * 0.75)}
      style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: 3, boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.06)', objectFit: 'cover' }}
    />
  );
}

// 999999 is a seller's "unlimited" stock — show 999+ rather than six digits.
function stockText(n) {
  return Number(n) > 999 ? '999+' : n;
}

function formatCompact(n) {
  const x = Number(n) || 0;
  if (x >= 1_000_000) return `${(x / 1_000_000).toFixed(1)}M`;
  if (x >= 1_000) return `${(x / 1_000).toFixed(1)}K`;
  return String(x);
}

// Same `store*` keys as the public store page (marketplace/store/[idOrSlug]).
function lastActiveText(iso, t) {
  if (!iso) return t('storeOffline');
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return t('storeOffline');
  const min = Math.floor(diff / 60000);
  if (min < 1) return t('storeActiveNow');
  if (min < 60) return t('storeActiveMins', { n: min, s: min > 1 ? 's' : '' });
  const h = Math.floor(min / 60);
  if (h < 24) return t('storeActiveHours', { n: h, s: h > 1 ? 's' : '' });
  const d = Math.floor(h / 24);
  if (d < 30) return t('storeActiveDays', { n: d, s: d > 1 ? 's' : '' });
  const mo = Math.floor(d / 30);
  if (mo < 12) return t('storeActiveMonths', { n: mo, s: mo > 1 ? 's' : '' });
  const y = Math.floor(mo / 12);
  return t('storeActiveYears', { n: y, s: y > 1 ? 's' : '' });
}

function joinedAgo(iso, t) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return '—';
  const day = Math.floor(diff / 86_400_000);
  if (day < 1) return t('dpJoinedToday');
  if (day < 30) return t('dpJoinedDays', { n: day });
  const mo = Math.floor(day / 30);
  if (mo < 12) return t('dpJoinedMonths', { n: mo });
  return t('dpJoinedYears', { n: Math.floor(mo / 12) });
}

/**
 * OS the chosen plan cannot take on its node: the API's osBlocked { slug: { ramMb, diskGb, vcpu } }
 * (VirtFusion minimums, services/osRequirements). A variant package with no plan chosen yet → none.
 */
function blockedOsFor(pkg, variantId) {
  if (pkg?.productType === 'VARIANT') return (pkg.variants || []).find((v) => v.id === variantId)?.osBlocked || {};
  return pkg?.osBlocked || {};
}

function serverHardware(pkg) {
  const fromVariant = (pkg.variants || []).map((v) => v.node).find((n) => n?.cpuModel || n?.totalCpu);
  const hw = (pkg.node?.cpuModel || pkg.node?.totalCpu) ? pkg.node : fromVariant;
  if (!hw || (!hw.cpuModel && !hw.totalCpu && !hw.totalRamMb)) return null;
  return hw;
}

function ServerSpecsInline({ hw }) {
  const t = useTranslations('marketplace');
  const cpuLabel = hw.cpuModel ? `${hw.cpuSockets > 1 ? `${hw.cpuSockets}× ` : ''}${hw.cpuModel}` : null;
  const totalRamGb = hw.totalRamMb ? Math.round(hw.totalRamMb / 1024) : null;
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>{t('dpServerSpecs')}</div>
      {cpuLabel && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10, padding: '8px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8 }}>
          <Cpu size={15} color="#6b7280" style={{ flexShrink: 0 }} />
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{cpuLabel}</span>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, background: 'var(--bg-secondary)', border: '1px solid var(--bg-secondary)', borderRadius: 10, overflow: 'hidden' }}>
        <HwCell Icon={Cpu} value={hw.totalCpu ? `${hw.totalCpu}` : '—'} label="Total Core" />
        <HwCell Icon={MemoryStick} value={totalRamGb ? `${totalRamGb} GB` : '—'} label="Total RAM" />
      </div>
    </div>
  );
}

function HwCell({ Icon, value, label }) {
  return (
    <div style={{ background: 'var(--bg-card)', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 11 }}>
      <div style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--bg-primary)', color: 'var(--text-tertiary)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={16} strokeWidth={1.8} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>{value}</div>
        <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 1 }}>{label}</div>
      </div>
    </div>
  );
}

function ProductReviewPanel({ packageId, hasUser }) {
  const [state, setState] = useState({ loading: true, data: null });
  useEffect(() => {
    if (!hasUser) { setState({ loading: false, data: null }); return; }
    let active = true;
    api.get(`/api/buyer/packages/${packageId}/review-eligibility`)
      .then((d) => { if (active) setState({ loading: false, data: d }); })
      .catch(() => { if (active) setState({ loading: false, data: null }); });
    return () => { active = false; };
  }, [packageId, hasUser]);
  if (!hasUser || state.loading) return null;
  const d = state.data;
  if (!d || d.reason === 'not_purchased' || d.reason === 'wrong_status' || !d.orderId) return null;
  return <div style={{ marginBottom: 18 }}><ReviewForm orderId={d.orderId} /></div>;
}

/**
 * Group a variant list into product lines by `cpuNote`, and decide whether the
 * grouping is worth showing as tabs.
 *
 * Deliberately conservative, because this picker is shared by EVERY variant
 * package and cpuNote does not always mean "product line": HostHatch uses it as a
 * per-plan CPU qualifier, so its 12 variants fall into 9 groups of one — tabs
 * there would be noise. Tabs appear only for a genuinely long list that splits
 * into a few substantial groups; otherwise the list renders exactly as before.
 */
/**
 * Icon for a product line, matched on its label. Keyword-based on purpose: this
 * picker is shared by every variant package, so it must degrade to a sensible
 * default for lines it has never seen rather than needing a per-product map.
 */
function lineIcon(label) {
  const l = String(label || '').toLowerCase();
  if (/storage|hdd|disk|nvme/.test(l)) return HardDrive;
  if (/residential|dân cư|dan cu|ip\b/.test(l)) return Globe;
  if (/performance|high|turbo|fast/.test(l)) return Zap;
  if (/intel|amd|epyc|ryzen|xeon|platinum|cpu|core/.test(l)) return Cpu;
  return Server;
}

function planLineGroups(variants) {
  const m = new Map();
  for (const v of variants) {
    const k = v.cpuNote || '';
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(v);
  }
  const groups = [...m.entries()].map(([label, items]) => ({ label, items }));
  const useTabs = groups.length >= 2
    && variants.length > 12
    && variants.length / groups.length >= 4
    && groups.every((g) => g.label);
  return { groups, useTabs };
}

// Seller rule: public IP free from this RAM (GB to one decimal, as buyers see it); same as backend services/publicIpFree.js.
function publicIpFreeAt(minGb, ramMb) { return Number(minGb) > 0 && Math.round(Number(ramMb) / 102.4) / 10 >= Number(minGb); }

function SelectServerPlan({ variants, billingCycle, selectedId, onSelect, hourlyEnabled, packageLocation, unmetered = true, promotions, promoLimits, nowMs, isHourly, selectedQuote, freeIpMinGb = 0 }) {
  const t = useTranslations('marketplace');
  const price = (v) => priceForCycleHelper(v, billingCycle);
  const fmtRam = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(0)} GB RAM` : `${mb} MB RAM`);
  // fmtEgress is module-scope now — shared with the spec card.

  const { groups, useTabs } = planLineGroups(variants);
  const [tabOverride, setTabOverride] = useState(null);
  // Derived, not stored: the active tab follows the current selection until the
  // buyer picks a tab themselves. Computing it avoids a setState-in-effect.
  const selectedIdx = groups.findIndex((g) => g.items.some((v) => v.id === selectedId));
  const activeIdx = tabOverride != null ? tabOverride : Math.max(0, selectedIdx);
  const shown = useTabs ? (groups[activeIdx]?.items || []) : variants;

  const pickTab = (i) => {
    setTabOverride(i);
    // Move the selection into the tab the buyer just opened, otherwise the chosen
    // plan stays on a hidden tab and the summary disagrees with what is on screen.
    const items = groups[i]?.items || [];
    if (!items.some((v) => v.id === selectedId)) {
      const first = items.find((v) => (v.stock || 0) > 0) || items[0];
      if (first) onSelect(first.id);
    }
  };

  return (
    <div>
      <style>{`
        .ssp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 12px; }
        /* Wheel scrolling can move several plans under a stationary pointer. Keep hover borders instant. */
        .ssp-card { width: 100%; min-width: 0; text-align: left; font: inherit; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 12px; padding: 14px 16px; cursor: pointer; transition: background-color .15s; }
        .ssp-card:hover { border-color: var(--accent-primary); box-shadow: 0 4px 12px rgba(15, 23, 42, .06); }
        .ssp-card[data-selected="true"] { background: var(--accent-tint); border-color: var(--tint-accent-fg); }
        .ssp-card:focus-visible { outline: 3px solid var(--accent-primary); outline-offset: 3px; }
        .ssp-card[data-oos="true"] { cursor: not-allowed; opacity: .5; }
        .ssp-card[data-oos="true"]:hover { border-color: var(--border-color); box-shadow: none; }
        .ssp-cardHead { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; min-width: 0; }
        /* min-width:0 + truncation so a long plan title cannot shove the price
           out of the card — flex children refuse to shrink below content width. */
        .ssp-provider { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; color: var(--text-primary); font-size: 15px; min-width: 0; }
        .ssp-providerIcon { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; background: var(--tint-blue-bg); color: var(--tint-blue-fg); flex-shrink: 0; }
        .ssp-providerText { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .ssp-price { font-weight: 800; color: var(--text-primary); font-size: 16px; white-space: nowrap; }
        .ssp-priceBox { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; min-width: 0; margin-left: auto; }
        .ssp-hourlyPrice { color: var(--accent-deal); }
        .ssp-priceUnit { font-size: 11px; font-weight: 600; }
        .ssp-billingTag { padding: 3px 9px; border-radius: 8px; background: var(--tint-accent-bd); color: var(--tint-accent-fg); font-size: 11px; font-weight: 700; line-height: 1.5; }
        .ssp-monthlyCap { font-size: 12px; color: var(--text-secondary); line-height: 1.4; }
        .ssp-specs { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px 14px; padding-top: 12px; border-top: 1px solid var(--border-color); }
        .ssp-spec { display: flex; align-items: flex-start; gap: 7px; font-size: 13px; color: var(--text-secondary); min-width: 0; line-height: 1.35; overflow-wrap: anywhere; }
        .ssp-spec svg { flex-shrink: 0; color: var(--text-tertiary); margin-top: 1px; }
        .ssp-planMeta { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-columns: subgrid; gap: 6px 14px; align-items: center; color: var(--accent-strong); font-weight: 600; }
        .ssp-planBadges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
        .ssp-cpubadge { font-style: normal; font-size: 10.5px; font-weight: 700; padding: 1px 8px; border-radius: 999px; white-space: nowrap; line-height: 1.6; flex-shrink: 0; }
        .ssp-planBadges .ssp-cpubadge { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
        .ssp-cpubadge.ded { background: var(--tint-accent-bd); color: var(--tint-accent-fg); }
        .ssp-cpubadge.shared { background: var(--bg-secondary); color: var(--text-tertiary); }
        .ssp-oos { font-size: 12px; color: #ea580c; font-weight: 600; margin-top: 6px; }
        /* Line picker: a wrapping GRID, never a horizontal scroller — with 8 lines
           a flex row ran off the right edge on anything under ~1400px. */
        .ssp-tabs { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 10px; margin-bottom: 16px; }
        .ssp-tab { display: flex; align-items: center; gap: 11px; text-align: left; padding: 13px 14px; border-radius: 10px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-secondary); cursor: pointer; min-width: 0; transition: border-color .15s, background .15s, color .15s, box-shadow .15s; }
        .ssp-tab:hover { border-color: var(--accent-primary); box-shadow: 0 4px 12px rgba(15, 23, 42, .06); }
        .ssp-tab[data-active="true"] { background: var(--accent-primary-dark); border-color: var(--accent-primary-dark); color: var(--text-inverse); }
        .ssp-tabIcon { flex-shrink: 0; width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; background: var(--bg-secondary); color: var(--tint-accent-fg); }
        .ssp-tab[data-active="true"] .ssp-tabIcon { background: rgba(255,255,255,.18); color: var(--text-inverse); }
        .ssp-tabText { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .ssp-tabLabel { font-size: 13.5px; font-weight: 700; line-height: 1.3; color: var(--text-primary); overflow-wrap: anywhere; }
        .ssp-tab[data-active="true"] .ssp-tabLabel { color: var(--text-inverse); }
        .ssp-tabCount { font-size: 11.5px; font-weight: 600; color: var(--text-tertiary); }
        .ssp-tab[data-active="true"] .ssp-tabCount { color: rgba(255,255,255,.82); }
        @media (max-width: 399px) { .ssp-card { padding: 12px; } .ssp-cardHead { gap: 6px; } .ssp-provider { font-size: 14px; gap: 6px; } .ssp-providerIcon { width: 26px; height: 26px; } .ssp-price { font-size: 15px; } .ssp-monthlyCap { font-size: 12px; } }
        @media (prefers-reduced-motion: reduce) { .ssp-card { transition: none; } }
      `}</style>

      <h3 className={s.planHeading}><Server size={16} aria-hidden="true" /> {t('dpSelectPlan')}</h3>

      {useTabs && (
        <div className="ssp-tabs" role="tablist">
          {groups.map((g, i) => {
            const LineIcon = lineIcon(g.label);
            return (
              <button key={g.label} type="button" role="tab" aria-selected={i === activeIdx}
                className="ssp-tab" data-active={i === activeIdx || undefined}
                onClick={() => pickTab(i)}>
                <span className="ssp-tabIcon"><LineIcon size={19} strokeWidth={1.9} /></span>
                <span className="ssp-tabText">
                  <span className="ssp-tabLabel">{g.label}</span>
                  <span className="ssp-tabCount">{t('dpPlanCount', { n: g.items.length })}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="ssp-grid">
        {shown.map((v) => {
          const oos = (v.stock || 0) <= 0;
          const selected = v.id === selectedId;
          const quoted = selected && selectedQuote;
          const listPrice = quoted ? Number(selectedQuote.basePrice) : price(v);
          const promo = isHourly ? null : quoted ? selectedQuote.promo : pricePromoFor(promotions, v.id, nowMs);
          const cut = promo ? quoted ? Number(promo.discount) || 0 : priceDiscount(promo, listPrice, promoLimits) : 0;
          const hourlyPlan = isHourly && hourlyEnabled && Number(v.priceHourly) > 0;
          const freeIp = publicIpFreeAt(freeIpMinGb, v.ramMb);
          return (
            <button key={v.id} type="button" disabled={oos} aria-pressed={selected} className="ssp-card" data-plan-id={v.id} data-selected={selected || undefined} data-oos={oos || undefined}
              onClick={() => onSelect(v.id)}>
              <div className="ssp-cardHead">
                <span className="ssp-provider"><span className="ssp-providerIcon"><Cloud size={16} strokeWidth={1.8} aria-hidden="true" /></span><span className="ssp-providerText">{v.provider || '—'}</span></span>
                <span className="ssp-priceBox">
                  {hourlyPlan ? (
                    <>
                      <span className="ssp-billingTag">{t('dpPayAsYouGo')}</span>
                      <span className="ssp-price ssp-hourlyPrice">{formatPrice(Number(v.priceHourly))}<span className="ssp-priceUnit">{t('perHour')}</span></span>
                      <span className="ssp-monthlyCap">{t('dpMonthlyCap', { amount: formatPrice(priceForCycleHelper(v, 'MONTHLY')) })}</span>
                    </>
                  ) : (
                    <>
                      {cut > 0 && <span className={s.planPromoMeta}><s className={s.planOriginalPrice}>{formatPrice(listPrice)}</s><span className={s.planDiscountBadge}>{discountLabel(promo)}</span></span>}
                      <span className="ssp-price" style={cut > 0 ? { color: 'var(--accent-deal)' } : undefined}>{formatPrice(listPrice - cut)}</span>
                      {isHourly && <span className="ssp-monthlyCap">{t('dpHourlyUnavailable')}</span>}
                    </>
                  )}
                </span>
              </div>
              <div className="ssp-specs">
                <span className="ssp-spec"><Cpu size={15} strokeWidth={1.8} /> {v.vcpu} vCPU</span>
                <span className="ssp-spec"><MemoryStick size={15} strokeWidth={1.8} /> {fmtRam(v.ramMb)}</span>
                <span className="ssp-spec"><HardDrive size={15} strokeWidth={1.8} /> {fmtDiskGb(v.diskGb)} Storage</span>
                <span className="ssp-spec"><Wifi size={15} strokeWidth={1.8} /> {fmtEgress(v, unmetered)}</span>
                {(v.node?.location || packageLocation || freeIp) && (
                  // Keep location and benefits aligned with the two specification columns.
                  <span className="ssp-spec ssp-planMeta">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0, overflowWrap: 'anywhere' }}>
                      {(v.node?.location || packageLocation) && <><CountryFlag location={v.node?.location || packageLocation} size={18} /> {v.node?.location || packageLocation}</>}
                    </span>
                    {(v.cpuNote || freeIp) && (
                      <span className="ssp-planBadges">
                        {v.cpuNote && (<em className={`ssp-cpubadge ${/dedicated/i.test(v.cpuNote) ? 'ded' : 'shared'}`}>{v.cpuNote}</em>)}
                        {freeIp && (
                          <em className="ssp-cpubadge ded" data-free-ip style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Globe size={12} strokeWidth={2} aria-hidden="true" style={{ color: 'inherit', marginTop: 0 }} />{t('dpPublicIpFreeBadge')}
                          </em>
                        )}
                      </span>
                    )}
                  </span>
                )}
              </div>
              {oos && <div className="ssp-oos">{t('outOfStock')}</div>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
