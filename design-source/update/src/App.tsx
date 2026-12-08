import React, { useState, useMemo } from 'react';
import { PRODUCTS_DATA, Product, CARD_STYLES } from './data/products';
import { RyusanCard } from './components/cards/RyusanCard';
import { ThumbnailTopBannerCard } from './components/cards/ThumbnailTopBannerCard';
import { ThumbnailBentoGridCard } from './components/cards/ThumbnailBentoGridCard';
import { ThumbnailCyberHudCard } from './components/cards/ThumbnailCyberHudCard';
import { ThumbnailCleanEnterpriseCard } from './components/cards/ThumbnailCleanEnterpriseCard';
import { ThumbnailGamingRdpCard } from './components/cards/ThumbnailGamingRdpCard';
import { ThumbnailSplitCard } from './components/cards/ThumbnailSplitCard';
import { ThumbnailFloatingCard } from './components/cards/ThumbnailFloatingCard';
import { ThumbnailEcommerceCard } from './components/cards/ThumbnailEcommerceCard';
import { Style1CyberSlate } from './components/cards/Style1CyberSlate';
import { Style2ImmersiveBackdrop } from './components/cards/Style2ImmersiveBackdrop';
import { Style3EnterpriseSpec } from './components/cards/Style3EnterpriseSpec';
import { Style4CompactMarketplace } from './components/cards/Style4CompactMarketplace';
import {
  MobileTwoGridRyusanCard,
  MobileTwoGridNoButtonCard,
  MobileTwoGridCyberCard,
  MobileTwoGridEcommerceCard,
  MobileTwoGridSlateCard,
  MobileTwoGridScarcityCard,
} from './components/cards/mobile/MobileTwoGridCards';
import { ComparisonView } from './components/ComparisonView';
import { CardCustomizer } from './components/CardCustomizer';
import { MobileSimulator } from './components/MobileSimulator';
import { PopupShowcase } from './components/PopupShowcase';
import { OrderModal } from './components/OrderModal';
import { HeroCharacterShowcase } from './components/HeroCharacterShowcase';
import {
  HeroBottomDivider,
  HERO_DIVIDER_OPTIONS,
  HeroDividerPattern,
} from './components/HeroBottomDivider';
import {
  HeroLeftContentShowcase,
  HeroLeftModelId,
} from './components/HeroLeftContentShowcase';
import { ServiceHubShowcase } from './components/ServiceHubShowcase';
import { NodeKPTExtendedSectionsShowcase } from './components/NodeKPTExtendedSectionsShowcase';
import { ProxyMarketplacePage } from './components/ProxyMarketplacePage';
import {
  ProductDiscountOverlay,
  DISCOUNT_NOTIFICATION_STYLES,
  DiscountNotificationStyle,
} from './components/cards/ProductDiscountOverlay';
import {
  BelowCatalogContentShowcase,
  MultiModelFooterShowcase,
} from './components/BelowCatalogAndFooterShowcase';
import {
  Search,
  Server,
  Sliders,
  Smartphone,
  Grid,
  Bell,
  Layers,
  Check,
  ArrowRight,
  ShieldCheck,
  Sun,
  Moon,
  BadgeCheck,
  Zap,
  Lock,
  Cpu,
  Globe,
  Sparkles,
} from 'lucide-react';

export default function App() {
  // Navigation & View Mode
  const [activeTab, setActiveTab] = useState<
    'catalog' | 'proxy_marketplace' | 'popups' | 'comparison' | 'customizer' | 'mobile'
  >('catalog');

  // Theme Mode: 'ryusan_light' (Authentic ryusan.id Blue Hero + Clean Light #f5f9fc Marketplace) vs 'ryusan_dark' (Deep Navy #0a1628)
  const [themeMode, setThemeMode] = useState<'ryusan_light' | 'ryusan_dark'>('ryusan_light');

  // Default to the fused Ryusan.id x NodeKPT card style
  const [activeStyle, setActiveStyle] = useState<
    | 'ryusan_light'
    | 'ryusan_dark'
    | 'm_two_grid_ryusan'
    | 'm_two_grid_nobtn'
    | 'thumb_top_nobtn'
    | 'thumb_ecom_nobtn'
    | 'thumb_top'
    | 'm_two_grid_cyber'
    | 'm_two_grid_ecom'
    | 'm_two_grid_slate'
    | 'm_two_grid_scarcity'
    | 'm_two_grid'
    | 'thumb_bento'
    | 'thumb_cyber_hud'
    | 'thumb_clean_ent'
    | 'thumb_gaming_rdp'
    | 'thumb_split'
    | 'thumb_floating'
    | 'thumb_ecommerce'
    | 'style1'
    | 'style2'
    | 'style3'
    | 'style4'
  >('ryusan_light');

  // Global toggle to show or hide the "Pesan / Beli" button across any style in Catalog
  const [showOrderButton, setShowOrderButton] = useState<boolean>(true);

  // Preview mode when a 2-grid style is selected in catalog ('phone' = simulated 380px phone, 'wide' = responsive multi-col)
  const [mobileGridPreviewMode, setMobileGridPreviewMode] = useState<'phone' | 'wide'>('phone');

  // Hero Left Column Content Model (6 architectural options)
  const [heroLeftModel, setHeroLeftModel] = useState<HeroLeftModelId>('cyber_command');

  // Hero Backdrop Atmosphere Theme
  const [heroBackdrop, setHeroBackdrop] = useState<
    'royal_blue' | 'cyber_navy' | 'teal_matrix' | 'indigo_core'
  >('royal_blue');

  // Hero Bottom Divider Pattern (Clouds & Rain, Colorful Waves, Aurora Clouds, Smooth Arch, etc.)
  const [heroDividerPattern, setHeroDividerPattern] =
    useState<HeroDividerPattern>('clouds_and_rain');

  // Filters & Controls
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [currency, setCurrency] = useState<'IDR' | 'USD'>('IDR');

  // Product Card Discount Notification / Info Style (10 styles including inline body/price discounts)
  const [discountNotificationStyle, setDiscountNotificationStyle] =
    useState<DiscountNotificationStyle>('coupon_box_inline');
  const [claimedVouchers, setClaimedVouchers] = useState<Record<string, string>>({});

  // Helper to wrap any card in relative container with ProductDiscountOverlay
  const renderCardWithDiscount = (product: Product, cardNode: React.ReactNode) => {
    const isNativeRyusan =
      activeStyle === 'ryusan_light' || activeStyle === 'ryusan_dark';
    return (
      <div
        key={product.id}
        className="relative rounded-2xl overflow-hidden group flex flex-col justify-between"
      >
        {cardNode}
        <ProductDiscountOverlay
          product={product}
          style={discountNotificationStyle}
          isLightTheme={isLightTheme}
          claimedVouchers={claimedVouchers}
          hasNativeBodyDiscount={isNativeRyusan}
          onClaimVoucher={(pId, vCode) => {
            setClaimedVouchers((prev) => ({ ...prev, [pId]: vCode }));
          }}
        />
      </div>
    );
  };

  // Selected product for Order Modal
  const [orderModalProduct, setOrderModalProduct] = useState<Product | null>(null);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return PRODUCTS_DATA.filter((product) => {
      if (selectedCategory !== 'all' && product.category !== selectedCategory) {
        return false;
      }
      if (selectedLocation !== 'all' && product.location.code !== selectedLocation) {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        const matchName = product.name.toLowerCase().includes(query);
        const matchCpu = product.specs.cpu.toLowerCase().includes(query);
        const matchRam = product.specs.ram.toLowerCase().includes(query);
        const matchLocation =
          product.location.city.toLowerCase().includes(query) ||
          product.location.country.toLowerCase().includes(query);
        const matchCategory = product.categoryLabel.toLowerCase().includes(query);
        if (!matchName && !matchCpu && !matchRam && !matchLocation && !matchCategory) {
          return false;
        }
      }
      return true;
    });
  }, [selectedCategory, selectedLocation, searchQuery]);

  const isTwoGridStyle =
    activeStyle === 'm_two_grid_ryusan' ||
    activeStyle === 'm_two_grid_nobtn' ||
    activeStyle === 'm_two_grid' ||
    activeStyle === 'm_two_grid_cyber' ||
    activeStyle === 'm_two_grid_ecom' ||
    activeStyle === 'm_two_grid_slate' ||
    activeStyle === 'm_two_grid_scarcity';

  const effectiveShowButton =
    activeStyle === 'm_two_grid_nobtn' ||
    activeStyle === 'thumb_top_nobtn' ||
    activeStyle === 'thumb_ecom_nobtn'
      ? false
      : showOrderButton;

  const isLightTheme = themeMode === 'ryusan_light';

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        isLightTheme ? 'bg-ryusan-light text-ryusan-dark' : 'bg-[#0a1628] text-slate-100'
      }`}
    >
      {/* Top Navbar — Fused Ryusan.id Clean Header + NodeKPT Controls */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b transition-colors ${
          isLightTheme
            ? 'bg-white/95 border-gray-100 shadow-sm'
            : 'bg-[#0a1628]/95 border-white/10'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5">
          {/* Brand Logo (Ryusan.id x NodeKPT) */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('catalog');
              }}
              className="flex items-center space-x-2.5 whitespace-nowrap"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-ryusan-blue to-ryusan-blue-dark text-white font-extrabold flex items-center justify-center text-base shadow-md shadow-ryusan-blue/25">
                N
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <span
                    className={`text-lg font-extrabold tracking-tight leading-none ${
                      isLightTheme ? 'text-ryusan-dark' : 'text-white'
                    }`}
                  >
                    NodeKPT
                  </span>
                  <span className="text-xs font-bold text-ryusan-orange">.com</span>
                </div>
                <span
                  className={`text-[10px] font-medium ${
                    isLightTheme ? 'text-ryusan-gray' : 'text-slate-400'
                  }`}
                >
                  Ryusan.id Fusion Edition
                </span>
              </div>
            </a>
          </div>

          {/* Center Navigation Links (Ryusan.id style hover-orange/blue) */}
          <nav className="hidden lg:flex items-center space-x-1 text-sm font-medium">
            <button
              onClick={() => setActiveTab('catalog')}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'catalog'
                  ? 'bg-ryusan-blue text-white shadow-md shadow-ryusan-blue/25 font-semibold'
                  : isLightTheme
                  ? 'text-ryusan-gray hover:text-ryusan-orange hover:bg-orange-50/60'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              Beranda & Katalog
            </button>
            <button
              onClick={() => setActiveTab('proxy_marketplace')}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'proxy_marketplace'
                  ? 'bg-ryusan-blue text-white shadow-md shadow-ryusan-blue/25 font-semibold'
                  : isLightTheme
                  ? 'text-ryusan-gray hover:text-ryusan-orange hover:bg-orange-50/60'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>Marketplace Proxy</span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-cyan-500 text-white">
                9proxy & 711
              </span>
            </button>
            <button
              onClick={() => setActiveTab('popups')}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'popups'
                  ? 'bg-ryusan-blue text-white shadow-md shadow-ryusan-blue/25 font-semibold'
                  : isLightTheme
                  ? 'text-ryusan-gray hover:text-ryusan-orange hover:bg-orange-50/60'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Bell className="w-4 h-4 text-ryusan-orange" />
              <span>Popup & Notifikasi</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-ryusan-orange text-white">
                8
              </span>
            </button>
            <button
              onClick={() => setActiveTab('comparison')}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'comparison'
                  ? 'bg-ryusan-blue text-white shadow-md shadow-ryusan-blue/25 font-semibold'
                  : isLightTheme
                  ? 'text-ryusan-gray hover:text-ryusan-orange hover:bg-orange-50/60'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Bandingkan Kartu</span>
            </button>
            <button
              onClick={() => setActiveTab('mobile')}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'mobile'
                  ? 'bg-ryusan-blue text-white shadow-md shadow-ryusan-blue/25 font-semibold'
                  : isLightTheme
                  ? 'text-ryusan-gray hover:text-ryusan-orange hover:bg-orange-50/60'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Simulator HP</span>
            </button>
            <button
              onClick={() => setActiveTab('customizer')}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'customizer'
                  ? 'bg-ryusan-blue text-white shadow-md shadow-ryusan-blue/25 font-semibold'
                  : isLightTheme
                  ? 'text-ryusan-gray hover:text-ryusan-orange hover:bg-orange-50/60'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Card Studio</span>
            </button>
            <button
              onClick={() => {
                setActiveTab('catalog');
                setTimeout(() => {
                  document.getElementById('section-use-cases')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer text-xs font-bold ${
                isLightTheme
                  ? 'bg-gradient-to-r from-orange-500/10 to-amber-500/10 text-ryusan-orange hover:from-orange-500/20 hover:to-amber-500/20 border border-orange-200'
                  : 'bg-gradient-to-r from-orange-500/20 to-amber-500/20 text-amber-300 hover:from-orange-500/30 hover:to-amber-500/30 border border-orange-500/30'
              }`}
            >
              <Sparkles className="w-4 h-4 text-ryusan-orange" />
              <span>Redesain 5 Bagian NodeKPT</span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-ryusan-orange text-white">
                Baru
              </span>
            </button>
          </nav>

          {/* Right Controls: Theme Mode, Currency, Billing & Orange Action Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Light / Dark Ryusan Theme Switcher */}
            <button
              onClick={() => {
                const next = isLightTheme ? 'ryusan_dark' : 'ryusan_light';
                setThemeMode(next);
                if (activeStyle === 'ryusan_light' && next === 'ryusan_dark') {
                  setActiveStyle('ryusan_dark');
                } else if (activeStyle === 'ryusan_dark' && next === 'ryusan_light') {
                  setActiveStyle('ryusan_light');
                }
              }}
              title="Ganti Mode Terang Ryusan / Gelap Navy"
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                isLightTheme
                  ? 'bg-ryusan-light border-gray-200 text-ryusan-dark hover:border-ryusan-blue'
                  : 'bg-[#0f2341] border-white/15 text-white hover:border-ryusan-blue-light'
              }`}
            >
              {isLightTheme ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-ryusan-orange" />
                  <span className="hidden sm:inline">Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-ryusan-blue-light" />
                  <span className="hidden sm:inline">Mode Navy</span>
                </>
              )}
            </button>

            {/* Currency Toggle */}
            <div
              className={`flex items-center p-0.5 rounded-xl border text-xs font-mono ${
                isLightTheme
                  ? 'bg-gray-100 border-gray-200'
                  : 'bg-[#0f2341] border-white/15'
              }`}
            >
              <button
                onClick={() => setCurrency('IDR')}
                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                  currency === 'IDR'
                    ? 'bg-ryusan-blue text-white font-bold'
                    : isLightTheme
                    ? 'text-ryusan-gray'
                    : 'text-slate-400'
                }`}
              >
                IDR
              </button>
              <button
                onClick={() => setCurrency('USD')}
                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                  currency === 'USD'
                    ? 'bg-ryusan-blue text-white font-bold'
                    : isLightTheme
                    ? 'text-ryusan-gray'
                    : 'text-slate-400'
                }`}
              >
                USD
              </button>
            </div>

            {/* Ryusan Signature Orange CTA */}
            <a
              href="#katalog-produk"
              onClick={(e) => {
                if (activeTab !== 'catalog') {
                  e.preventDefault();
                  setActiveTab('catalog');
                }
              }}
              className="hidden sm:inline-flex bg-ryusan-orange hover:bg-orange-600 text-white font-semibold px-4 py-2 rounded-xl text-xs transition-colors shadow-sm"
            >
              Order Cepat
            </a>
          </div>
        </div>

        {/* Mobile Secondary Navigation Bar */}
        <div
          className={`flex lg:hidden items-center gap-1.5 px-4 py-2 border-t overflow-x-auto text-xs ${
            isLightTheme ? 'bg-gray-50 border-gray-100' : 'bg-[#0f2341] border-white/10'
          }`}
        >
          <button
            onClick={() => setActiveTab('catalog')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-semibold ${
              activeTab === 'catalog' ? 'bg-ryusan-blue text-white' : 'text-ryusan-gray'
            }`}
          >
            Beranda & Katalog
          </button>
          <button
            onClick={() => setActiveTab('popups')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-semibold flex items-center gap-1 ${
              activeTab === 'popups' ? 'bg-ryusan-blue text-white' : 'text-ryusan-gray'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-ryusan-orange" />
            <span>Popup (8)</span>
          </button>
          <button
            onClick={() => setActiveTab('comparison')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-semibold ${
              activeTab === 'comparison' ? 'bg-ryusan-blue text-white' : 'text-ryusan-gray'
            }`}
          >
            Bandingkan Kartu
          </button>
          <button
            onClick={() => setActiveTab('mobile')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-semibold ${
              activeTab === 'mobile' ? 'bg-ryusan-blue text-white' : 'text-ryusan-gray'
            }`}
          >
            Simulator HP
          </button>
          <button
            onClick={() => setActiveTab('customizer')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-semibold ${
              activeTab === 'customizer' ? 'bg-ryusan-blue text-white' : 'text-ryusan-gray'
            }`}
          >
            Card Studio
          </button>
        </div>
      </header>

      {/* VIEW 1: FULL RYUSAN.ID x NODEKPT FUSION LANDING & CATALOG */}
      {activeTab === 'catalog' && (
        <div>
          {/* HERO SECTION — Multi-Model Left Content Showcase + 3D Character / World Map + Geometric Divider */}
          <section
            id="hero"
            aria-label="Hero - NodeKPT Cloud Infrastructure"
            className={`relative overflow-hidden pt-8 pb-24 lg:pt-12 lg:pb-32 transition-colors duration-500 ${
              heroBackdrop === 'cyber_navy'
                ? 'bg-gradient-to-br from-[#061021] via-[#0c2142] to-[#040b17]'
                : heroBackdrop === 'teal_matrix'
                ? 'bg-gradient-to-br from-[#062c38] via-[#094152] to-[#051a24]'
                : heroBackdrop === 'indigo_core'
                ? 'bg-gradient-to-br from-[#171b4a] via-[#1e2761] to-[#0d112b]'
                : 'bg-gradient-to-br from-ryusan-blue via-ryusan-blue-dark to-ryusan-navy'
            }`}
          >
            {/* Animated Background Rings & Orbs */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div className="absolute top-1/4 -right-20 w-96 h-96 bg-white/5 rounded-full blur-3xl animate-float" />
              <div className="absolute bottom-1/4 -left-20 w-72 h-72 bg-ryusan-blue-light/10 rounded-full blur-3xl animate-float-delay-1" />
              <div className="absolute top-12 right-16 w-64 h-64 border border-white/10 rounded-full animate-rotate-slow" />
              <div
                className="absolute bottom-24 left-10 w-32 h-32 border border-white/10 rounded-full animate-rotate-slow"
                style={{ animationDirection: 'reverse' }}
              />
              <div className="absolute top-1/3 left-1/4 w-3 h-3 bg-white/30 rounded-full animate-bounce-soft" />
              <div className="absolute top-2/3 right-1/3 w-2 h-2 bg-ryusan-blue-light/40 rounded-full animate-bounce-soft" />
            </div>

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
                {/* Left Column: 6 Selectable Hero Content Design Models */}
                <HeroLeftContentShowcase
                  activeModel={heroLeftModel}
                  onSelectModel={setHeroLeftModel}
                  onOpenPopups={() => setActiveTab('popups')}
                  onQuickFilterCategory={(cat) => setSelectedCategory(cat)}
                  onQuickFilterLocation={(locCode) => setSelectedLocation(locCode)}
                  onQuickSearch={(q) => setSearchQuery(q)}
                />

                {/* Right Column: Interactive Male/Female Character Showcase */}
                <div className="relative flex flex-col items-center justify-center order-1 lg:order-2 space-y-3">
                  <HeroCharacterShowcase autoRotate={true} />

                  {/* Bottom Hero Divider Pattern & Backdrop Color Switcher */}
                  <div className="w-full max-w-xl space-y-2">
                    <div className="flex flex-wrap items-center justify-center gap-1.5 bg-[#07152b]/75 backdrop-blur-md border border-white/15 px-3 py-2 rounded-2xl text-[11px] text-white/90 shadow-lg">
                      <span className="font-bold text-cyan-300 mr-1">Pemisah Hero:</span>
                      {HERO_DIVIDER_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHeroDividerPattern(opt.id)}
                          title={opt.desc}
                          className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                            heroDividerPattern === opt.id
                              ? 'bg-ryusan-orange text-white font-bold shadow-sm'
                              : 'text-white/80 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-1.5 bg-white/10 backdrop-blur-sm border border-white/15 px-3 py-1.5 rounded-xl text-[11px] text-white/90">
                      <span className="font-semibold text-amber-300">Warna Latar Hero:</span>
                      {[
                        { id: 'royal_blue', label: 'Royal Blue' },
                        { id: 'cyber_navy', label: 'Cyber Navy' },
                        { id: 'teal_matrix', label: 'Teal Matrix' },
                        { id: 'indigo_core', label: 'Indigo Core' },
                      ].map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setHeroBackdrop(bg.id as any)}
                          className={`px-2 py-0.5 rounded-lg font-medium transition-all cursor-pointer ${
                            heroBackdrop === bg.id
                              ? 'bg-white text-ryusan-dark font-bold shadow-sm'
                              : 'text-white/75 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {bg.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Redesigned Hero Bottom Divider (Clouds & Rain, Colorful Waves, Aurora Clouds, Smooth Arch, etc.) */}
            <HeroBottomDivider pattern={heroDividerPattern} isLightTheme={isLightTheme} />
          </section>

          {/* MAIN WORKSPACE: SERVICE HUB SHOWCASE, GLOBAL WORLD MAP, POPUP LAUNCHER, CARD OPTIONS SWITCHER & PRODUCT CATALOG */}
          <div id="katalog-produk" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
            {/* 0A. Redesigned 4-Pillar Service Hub & Live Deal Ticker (7 Selectable Models: Classic Upgraded, Simulator, Live Notifications, List, Visual Images, Bento, Console) */}
            <ServiceHubShowcase
              isLightTheme={isLightTheme}
              onSelectCategory={(cat) => setSelectedCategory(cat)}
              onSelectLocation={(loc) => setSelectedLocation(loc)}
              onQuickSearch={(q) => setSearchQuery(q)}
            />

            {/* 1. Quick Live Popup & Notification Tester Bar (9 Variants including No-BG Character) */}
            <PopupShowcase
              mode="catalog_bar"
              defaultShowButton={effectiveShowButton}
              onOpenFullStudio={() => setActiveTab('popups')}
              isLightTheme={isLightTheme}
            />

            {/* 2. Interactive Design Switcher Panel (Preserving ALL Card Styles + Ryusan Fusion Styles + No-Button Toggle) */}
            <section
              className={`p-5 sm:p-6 rounded-3xl border shadow-sm space-y-5 transition-colors ${
                isLightTheme
                  ? 'bg-white border-gray-200/80 text-ryusan-dark'
                  : 'bg-[#0f2341] border-white/10 text-white'
              }`}
            >
              {/* Top Row: Active Style Indicator + Global "Pesan / Beli" Button Switch + Billing Switch */}
              <div
                className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b ${
                  isLightTheme ? 'border-gray-100' : 'border-white/10'
                }`}
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-ryusan-blue uppercase tracking-wider">
                    <BadgeCheck className="w-4 h-4 text-ryusan-blue" />
                    <span>Panel Pilihan Desain Kotak Produk (Tetap Ada Semua Opsi)</span>
                  </div>
                  <div className="text-sm font-semibold mt-1">
                    Gaya Aktif:{' '}
                    <span className="text-ryusan-orange font-bold">
                      {CARD_STYLES.find((s) => s.id === activeStyle)?.name}
                    </span>
                  </div>
                </div>

                {/* Controls: Tanpa Tombol vs Pakai Tombol & Billing Period */}
                <div className="flex flex-wrap items-center gap-3">
                  {/* Toggle: Tanpa Tombol Pesan vs Pakai Tombol Pesan */}
                  <div
                    className={`flex items-center p-1 rounded-xl border text-xs ${
                      isLightTheme
                        ? 'bg-ryusan-light border-gray-200'
                        : 'bg-[#0a1628] border-white/15'
                    }`}
                  >
                    <button
                      onClick={() => setShowOrderButton(false)}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                        !effectiveShowButton
                          ? 'bg-ryusan-blue text-white shadow-sm'
                          : isLightTheme
                          ? 'text-ryusan-gray hover:text-ryusan-dark'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {!effectiveShowButton && <Check className="w-3.5 h-3.5" />}
                      <span>Tanpa Tombol "Pesan"</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowOrderButton(true);
                        if (activeStyle === 'm_two_grid_nobtn') setActiveStyle('m_two_grid_ryusan');
                        if (activeStyle === 'thumb_top_nobtn') setActiveStyle('ryusan_light');
                        if (activeStyle === 'thumb_ecom_nobtn') setActiveStyle('ryusan_light');
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                        effectiveShowButton
                          ? 'bg-ryusan-blue text-white shadow-sm'
                          : isLightTheme
                          ? 'text-ryusan-gray hover:text-ryusan-dark'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {effectiveShowButton && <Check className="w-3.5 h-3.5" />}
                      <span>Pakai Tombol "Beli / Pesan"</span>
                    </button>
                  </div>

                  {/* Billing Period Switcher */}
                  <div
                    className={`flex items-center p-1 rounded-xl border text-xs ${
                      isLightTheme
                        ? 'bg-ryusan-light border-gray-200'
                        : 'bg-[#0a1628] border-white/15'
                    }`}
                  >
                    <button
                      onClick={() => setBillingPeriod('monthly')}
                      className={`px-2.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        billingPeriod === 'monthly'
                          ? 'bg-white text-ryusan-dark shadow-sm'
                          : isLightTheme
                          ? 'text-ryusan-gray'
                          : 'text-slate-400'
                      }`}
                    >
                      Bulanan
                    </button>
                    <button
                      onClick={() => setBillingPeriod('yearly')}
                      className={`px-2.5 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
                        billingPeriod === 'yearly'
                          ? 'bg-white text-ryusan-dark shadow-sm'
                          : isLightTheme
                          ? 'text-ryusan-gray'
                          : 'text-slate-400'
                      }`}
                    >
                      <span>Tahunan</span>
                      <span className="text-[10px] font-bold text-ryusan-orange">-20%</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 1: Fused Ryusan.id Styles + Preset Tanpa Tombol + Mobile 2-Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Col 1: Perpaduan Desain Ryusan.id x NodeKPT */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    isLightTheme
                      ? 'bg-ryusan-blue-pale/50 border-ryusan-blue/25'
                      : 'bg-[#0a1628]/90 border-ryusan-blue/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ryusan-blue">
                      Desain Perpaduan Ryusan.id x NodeKPT
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-ryusan-orange text-white">
                      Utama
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      {
                        id: 'ryusan_light',
                        label: 'Ryusan Clean White & Trust Blue (Terang)',
                        theme: 'ryusan_light' as const,
                      },
                      {
                        id: 'ryusan_dark',
                        label: 'Ryusan Royal Navy Dark (Gelap)',
                        theme: 'ryusan_dark' as const,
                      },
                      {
                        id: 'm_two_grid_ryusan',
                        label: 'Mobile 2-Grid Ryusan.id (2-Kolom HP)',
                        theme: themeMode,
                      },
                    ].map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => {
                          setActiveStyle(preset.id as typeof activeStyle);
                          setThemeMode(preset.theme);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-all truncate cursor-pointer ${
                          activeStyle === preset.id
                            ? 'bg-ryusan-blue border-ryusan-blue text-white shadow-sm'
                            : isLightTheme
                            ? 'bg-white border-gray-200 text-ryusan-dark hover:border-ryusan-blue'
                            : 'bg-[#0f2341] border-white/10 text-slate-200 hover:border-ryusan-blue-light'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Col 2: Preset Khusus Tanpa Tombol "Pesan" */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    isLightTheme
                      ? 'bg-ryusan-light border-gray-200'
                      : 'bg-[#0a1628]/80 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold ${
                        isLightTheme ? 'text-ryusan-dark' : 'text-white'
                      }`}
                    >
                      Preset Tanpa Tombol "Pesan" (Full Tap)
                    </span>
                    <span className="text-[10px] font-mono text-ryusan-gray">HP & Desktop</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { id: 'm_two_grid_nobtn', label: 'Mobile 2-Grid: Tanpa Tombol (HP)' },
                      { id: 'thumb_top_nobtn', label: 'Desktop Top Banner: Tanpa Tombol' },
                      { id: 'thumb_ecom_nobtn', label: 'Desktop E-Commerce: Tanpa Tombol' },
                    ].map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => {
                          setActiveStyle(preset.id as typeof activeStyle);
                          setShowOrderButton(false);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-medium text-left border transition-all truncate cursor-pointer ${
                          activeStyle === preset.id
                            ? 'bg-ryusan-blue border-ryusan-blue text-white font-semibold shadow-sm'
                            : isLightTheme
                            ? 'bg-white border-gray-200 text-ryusan-gray hover:text-ryusan-dark'
                            : 'bg-[#0f2341] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Col 3: Mobile 2-Grid Options */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    isLightTheme
                      ? 'bg-ryusan-light border-gray-200'
                      : 'bg-[#0a1628]/80 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold ${
                        isLightTheme ? 'text-ryusan-dark' : 'text-white'
                      }`}
                    >
                      Opsi Mobile 2-Kolom Lainnya (HP)
                    </span>
                    <button
                      onClick={() => setActiveTab('mobile')}
                      className="text-[11px] font-semibold text-ryusan-blue hover:underline cursor-pointer"
                    >
                      Simulator HP →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'm_two_grid_cyber', label: '1. Cyber Slate' },
                      { id: 'm_two_grid_ecom', label: '2. E-Commerce' },
                      { id: 'm_two_grid_slate', label: '3. Minimalist' },
                      { id: 'm_two_grid_scarcity', label: '4. Scarcity' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setActiveStyle(item.id as typeof activeStyle)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-medium text-left border transition-all truncate cursor-pointer ${
                          activeStyle === item.id ||
                          (activeStyle === 'm_two_grid' && item.id === 'm_two_grid_cyber')
                            ? 'bg-ryusan-blue border-ryusan-blue text-white font-semibold shadow-sm'
                            : isLightTheme
                            ? 'bg-white border-gray-200 text-ryusan-gray hover:text-ryusan-dark'
                            : 'bg-[#0f2341] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: 12 Desktop Card Options (8 Thumbnail + 4 Technical) */}
              <div
                className={`p-3.5 rounded-2xl border space-y-2.5 ${
                  isLightTheme
                    ? 'bg-ryusan-light border-gray-200'
                    : 'bg-[#0a1628]/80 border-white/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      isLightTheme ? 'text-ryusan-dark' : 'text-white'
                    }`}
                  >
                    12 Varian Kartu Desktop NodeKPT Lainnya (Tetap Bisa Dipilih Kapan Saja):
                  </span>
                  <button
                    onClick={() => setActiveTab('comparison')}
                    className="text-[11px] font-semibold text-ryusan-blue hover:underline cursor-pointer"
                  >
                    Bandingkan Semua Berdampingan →
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                  {[
                    { id: 'thumb_top', label: '01. Top Banner' },
                    { id: 'thumb_bento', label: '02. Bento Grid' },
                    { id: 'thumb_cyber_hud', label: '03. Telemetry HUD' },
                    { id: 'thumb_clean_ent', label: '04. Enterprise Clean' },
                    { id: 'thumb_gaming_rdp', label: '05. Gaming & RDP' },
                    { id: 'thumb_split', label: '06. Horizontal Split' },
                    { id: 'thumb_floating', label: '07. Floating Frame' },
                    { id: 'thumb_ecommerce', label: '08. Square Toko' },
                    { id: 'style1', label: '09. Tanpa Foto (Slate)' },
                    { id: 'style2', label: '10. Full Photo Rack' },
                    { id: 'style3', label: '11. Tabel Checklist' },
                    { id: 'style4', label: '12. Compact Urgency' },
                  ].map((style) => (
                    <button
                      key={style.id}
                      onClick={() => setActiveStyle(style.id as typeof activeStyle)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-medium text-left border transition-all truncate cursor-pointer ${
                        activeStyle === style.id
                          ? 'bg-ryusan-blue border-ryusan-blue text-white font-semibold shadow-sm'
                          : isLightTheme
                          ? 'bg-white border-gray-200 text-ryusan-gray hover:text-ryusan-dark'
                          : 'bg-[#0f2341] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 4: Fitur Notifikasi & Info Diskon di Kartu Produk (6 Model + 1-Click Voucher Claim) */}
              <div
                className={`pt-4 border-t ${
                  isLightTheme ? 'border-gray-100' : 'border-white/10'
                } space-y-3`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ryusan-orange flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-ryusan-orange" />
                      <span>Fitur Notifikasi & Info Diskon di Kartu:</span>
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-ryusan-orange/15 text-ryusan-orange font-bold">
                      Promo & Flash Sale
                    </span>
                  </div>

                  {/* Quick voucher claim / reset helper */}
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        const newVouchers: Record<string, string> = {};
                        filteredProducts.forEach((p) => {
                          newVouchers[p.id] = 'DISKON20';
                        });
                        setClaimedVouchers(newVouchers);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-500/20 transition-colors cursor-pointer"
                    >
                      🎟️ Pasang Kupon DISKON20 ke Semua
                    </button>
                    {Object.keys(claimedVouchers).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setClaimedVouchers({})}
                        className="px-2 py-1 rounded-lg bg-red-500/10 text-red-500 font-medium hover:bg-red-500/20 transition-colors cursor-pointer"
                      >
                        Reset Kupon ({Object.keys(claimedVouchers).length})
                      </button>
                    )}
                  </div>
                </div>

                {/* Discount Style Buttons Grid (10 Models) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {DISCOUNT_NOTIFICATION_STYLES.map((dst) => (
                    <button
                      key={dst.id}
                      type="button"
                      onClick={() => setDiscountNotificationStyle(dst.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        discountNotificationStyle === dst.id
                          ? 'bg-ryusan-orange text-white border-transparent shadow-md shadow-orange-500/25 scale-[1.02]'
                          : isLightTheme
                          ? 'bg-white hover:bg-gray-50 border-gray-200 text-slate-800'
                          : 'bg-[#0a1628] hover:bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-base">{dst.icon}</span>
                        <strong className="text-[11px] font-bold truncate">
                          {dst.name.split('(')[0]}
                        </strong>
                      </div>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.2 rounded w-fit ${
                          discountNotificationStyle === dst.id
                            ? 'bg-black/20 text-white'
                            : 'bg-ryusan-blue/10 text-ryusan-blue dark:text-cyan-300'
                        }`}
                      >
                        {dst.badge}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Active discount description */}
                <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-[11px] flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span>
                    <strong>Keterangan:</strong>{' '}
                    {
                      DISCOUNT_NOTIFICATION_STYLES.find(
                        (d) => d.id === discountNotificationStyle
                      )?.desc
                    }
                  </span>
                  <span className="font-mono text-emerald-500 font-bold shrink-0 ml-3">
                    {discountNotificationStyle !== 'none' ? '● Aktif' : '○ Nonaktif'}
                  </span>
                </div>
              </div>
            </section>

            {/* 3. Section Header & Category Filter Pills (Exact Ryusan.id Marketplace Filter Style) */}
            <section className="space-y-6">
              <div className="text-center max-w-3xl mx-auto">
                <div className="inline-flex items-center space-x-2 bg-ryusan-blue/10 text-ryusan-blue rounded-full px-4 py-1.5 mb-3">
                  <Server className="w-4 h-4" />
                  <span className="text-xs sm:text-sm font-semibold">Marketplace Infrastruktur</span>
                </div>
                <h2
                  className={`text-2xl sm:text-4xl font-extrabold tracking-tight mb-3 ${
                    isLightTheme ? 'text-ryusan-dark' : 'text-white'
                  }`}
                >
                  Temukan Server yang{' '}
                  <span className="text-ryusan-blue">Kamu Cari</span>
                </h2>
                <p
                  className={`text-sm sm:text-base ${
                    isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'
                  }`}
                >
                  Pilih paket Cloud VPS, Bare Metal Dedicated, atau Residential Proxy dengan aktivasi instan dan perlindungan penuh.
                </p>
              </div>

              {/* Ryusan.id Category Buttons + Location & Search */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                  {[
                    { id: 'all', label: 'Semua', count: PRODUCTS_DATA.length },
                    {
                      id: 'vps',
                      label: 'Cloud VPS & RDP',
                      count: PRODUCTS_DATA.filter((p) => p.category === 'vps').length,
                    },
                    {
                      id: 'baremetal',
                      label: 'Bare Metal',
                      count: PRODUCTS_DATA.filter((p) => p.category === 'baremetal').length,
                    },
                    {
                      id: 'proxy',
                      label: 'Residential Proxy',
                      count: PRODUCTS_DATA.filter((p) => p.category === 'proxy').length,
                    },
                    {
                      id: 'gpu',
                      label: 'Cloud GPU',
                      count: PRODUCTS_DATA.filter((p) => p.category === 'gpu').length,
                    },
                  ].map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-ryusan-blue text-white shadow-lg shadow-ryusan-blue/25'
                            : isLightTheme
                            ? 'bg-white text-ryusan-gray hover:bg-ryusan-blue/10 hover:text-ryusan-blue border border-gray-200'
                            : 'bg-[#0f2341] text-slate-300 hover:bg-white/10 border border-white/10'
                        }`}
                      >
                        <span>{cat.label}</span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : isLightTheme
                              ? 'bg-gray-100 text-ryusan-gray'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Location & Search Input (Ryusan.id rounded-xl focus:ring-ryusan-orange) */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    aria-label="Filter Lokasi Server"
                    className={`px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ryusan-orange ${
                      isLightTheme
                        ? 'bg-white border-gray-200 text-ryusan-dark'
                        : 'bg-[#0f2341] border-white/15 text-white'
                    }`}
                  >
                    <option value="all">Semua Lokasi Data Center</option>
                    <option value="ID">🇮🇩 Indonesia (Jakarta)</option>
                    <option value="SG">🇸🇬 Singapore (Equinix)</option>
                    <option value="US">🇺🇸 United States (Dallas)</option>
                    <option value="NL">🇳🇱 Netherlands (Amsterdam)</option>
                    <option value="GLOBAL">🌐 Global Pool</option>
                  </select>

                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-ryusan-gray absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari paket, CPU, lokasi..."
                      className={`w-full pl-9 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-ryusan-orange ${
                        isLightTheme
                          ? 'bg-white border-gray-200 text-ryusan-dark placeholder-ryusan-gray'
                          : 'bg-[#0f2341] border-white/15 text-white placeholder-slate-400'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Product Grid Rendering */}
            <div id="katalog-grid-utama" />
            {filteredProducts.length === 0 ? (
              <div
                className={`p-12 rounded-3xl border text-center space-y-3 ${
                  isLightTheme
                    ? 'bg-white border-gray-200 text-ryusan-dark'
                    : 'bg-[#0f2341] border-white/10 text-white'
                }`}
              >
                <Server className="w-10 h-10 text-ryusan-blue mx-auto" />
                <h3 className="text-lg font-bold">Produk Tidak Ditemukan</h3>
                <p className="text-sm text-ryusan-gray max-w-md mx-auto">
                  Tidak ada konfigurasi server yang cocok dengan filter pencarian Anda.
                </p>
                <button
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedLocation('all');
                    setSearchQuery('');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-ryusan-blue text-white font-semibold text-xs"
                >
                  Reset Filter
                </button>
              </div>
            ) : isTwoGridStyle ? (
              /* 2-Column Mobile Grid Preview Container */
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isLightTheme
                      ? 'bg-white border-gray-200 text-ryusan-dark'
                      : 'bg-[#0f2341] border-white/10 text-white'
                  }`}
                >
                  <div>
                    <div className="text-xs sm:text-sm font-bold">
                      Pratinjau Layout Mobile 2-Kolom ({CARD_STYLES.find((s) => s.id === activeStyle)?.name})
                    </div>
                    <p className="text-xs text-ryusan-gray mt-0.5">
                      Menampilkan 2 kotak produk bersebelahan untuk layar HP.
                    </p>
                  </div>

                  <div className="flex items-center gap-1 bg-ryusan-blue/10 p-1 rounded-xl text-xs self-start sm:self-auto shrink-0">
                    <button
                      onClick={() => setMobileGridPreviewMode('phone')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1.5 ${
                        mobileGridPreviewMode === 'phone'
                          ? 'bg-ryusan-blue text-white'
                          : 'text-ryusan-blue hover:bg-ryusan-blue/10'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Ukuran HP (380px)</span>
                    </button>
                    <button
                      onClick={() => setMobileGridPreviewMode('wide')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1.5 ${
                        mobileGridPreviewMode === 'wide'
                          ? 'bg-ryusan-blue text-white'
                          : 'text-ryusan-blue hover:bg-ryusan-blue/10'
                      }`}
                    >
                      <Grid className="w-3.5 h-3.5" />
                      <span>Lebar Penuh</span>
                    </button>
                  </div>
                </div>

                <div
                  className={
                    mobileGridPreviewMode === 'phone'
                      ? `max-w-[390px] mx-auto p-3.5 rounded-[30px] border-2 shadow-2xl ${
                          isLightTheme
                            ? 'bg-ryusan-light border-gray-300'
                            : 'bg-[#0B0C0E] border-zinc-800'
                        }`
                      : ''
                  }
                >
                  {mobileGridPreviewMode === 'phone' && (
                    <div className="flex items-center justify-between px-2 pb-3 mb-3 border-b border-gray-300/30 text-[11px] font-mono text-ryusan-gray">
                      <span>nodekpt.com (2-Kolom HP)</span>
                      <span className="text-ryusan-blue font-bold">
                        {effectiveShowButton ? 'Pakai Tombol' : 'Tanpa Tombol'}
                      </span>
                    </div>
                  )}

                  <div
                    className={`grid gap-2.5 ${
                      mobileGridPreviewMode === 'phone'
                        ? 'grid-cols-2'
                        : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                    }`}
                  >
                    {filteredProducts.map((product) => {
                      const cardVariant = isLightTheme ? 'light' : 'dark';
                      let cardNode: React.ReactNode = null;

                      if (activeStyle === 'm_two_grid_ryusan') {
                        cardNode = (
                          <MobileTwoGridRyusanCard
                            product={product}
                            billingPeriod={billingPeriod}
                            currency={currency}
                            onOrder={setOrderModalProduct}
                            showOrderButton={effectiveShowButton}
                            variant={cardVariant}
                          />
                        );
                      } else if (activeStyle === 'm_two_grid_nobtn') {
                        cardNode = (
                          <MobileTwoGridNoButtonCard
                            product={product}
                            billingPeriod={billingPeriod}
                            currency={currency}
                            onOrder={setOrderModalProduct}
                            variant={cardVariant}
                          />
                        );
                      } else if (activeStyle === 'm_two_grid_ecom') {
                        cardNode = (
                          <MobileTwoGridEcommerceCard
                            product={product}
                            billingPeriod={billingPeriod}
                            currency={currency}
                            onOrder={setOrderModalProduct}
                            showOrderButton={effectiveShowButton}
                            variant={cardVariant}
                          />
                        );
                      } else if (activeStyle === 'm_two_grid_slate') {
                        cardNode = (
                          <MobileTwoGridSlateCard
                            product={product}
                            billingPeriod={billingPeriod}
                            currency={currency}
                            onOrder={setOrderModalProduct}
                            showOrderButton={effectiveShowButton}
                            variant={cardVariant}
                          />
                        );
                      } else if (activeStyle === 'm_two_grid_scarcity') {
                        cardNode = (
                          <MobileTwoGridScarcityCard
                            product={product}
                            billingPeriod={billingPeriod}
                            currency={currency}
                            onOrder={setOrderModalProduct}
                            showOrderButton={effectiveShowButton}
                            variant={cardVariant}
                          />
                        );
                      } else {
                        cardNode = (
                          <MobileTwoGridCyberCard
                            product={product}
                            billingPeriod={billingPeriod}
                            currency={currency}
                            onOrder={setOrderModalProduct}
                            showOrderButton={effectiveShowButton}
                            variant={cardVariant}
                          />
                        );
                      }

                      return renderCardWithDiscount(product, cardNode);
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* Standard Desktop Grid — Synchronized with Light Mode / Dark Mode */
              <div
                className={`grid gap-6 ${
                  activeStyle === 'thumb_split'
                    ? 'grid-cols-1 lg:grid-cols-2'
                    : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {filteredProducts.map((product) => {
                  const cardVariant = isLightTheme ? 'light' : 'dark';
                  let cardNode: React.ReactNode = null;

                  if (activeStyle === 'ryusan_light') {
                    cardNode = (
                      <RyusanCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                        discountStyle={discountNotificationStyle}
                        claimedVoucher={claimedVouchers[product.id]}
                        onClaimVoucher={(pId, vCode) => {
                          setClaimedVouchers((prev) => ({ ...prev, [pId]: vCode }));
                        }}
                      />
                    );
                  } else if (activeStyle === 'ryusan_dark') {
                    cardNode = (
                      <RyusanCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={isLightTheme ? 'light' : 'dark'}
                        discountStyle={discountNotificationStyle}
                        claimedVoucher={claimedVouchers[product.id]}
                        onClaimVoucher={(pId, vCode) => {
                          setClaimedVouchers((prev) => ({ ...prev, [pId]: vCode }));
                        }}
                      />
                    );
                  } else if (activeStyle === 'thumb_top' || activeStyle === 'thumb_top_nobtn') {
                    cardNode = (
                      <ThumbnailTopBannerCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={
                          activeStyle === 'thumb_top_nobtn' ? false : showOrderButton
                        }
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'thumb_bento') {
                    cardNode = (
                      <ThumbnailBentoGridCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'thumb_cyber_hud') {
                    cardNode = (
                      <ThumbnailCyberHudCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'thumb_clean_ent') {
                    cardNode = (
                      <ThumbnailCleanEnterpriseCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'thumb_gaming_rdp') {
                    cardNode = (
                      <ThumbnailGamingRdpCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'thumb_split') {
                    cardNode = (
                      <ThumbnailSplitCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'thumb_floating') {
                    cardNode = (
                      <ThumbnailFloatingCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'thumb_ecommerce' || activeStyle === 'thumb_ecom_nobtn') {
                    cardNode = (
                      <ThumbnailEcommerceCard
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={
                          activeStyle === 'thumb_ecom_nobtn' ? false : showOrderButton
                        }
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'style1') {
                    cardNode = (
                      <Style1CyberSlate
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'style2') {
                    cardNode = (
                      <Style2ImmersiveBackdrop
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else if (activeStyle === 'style3') {
                    cardNode = (
                      <Style3EnterpriseSpec
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  } else {
                    cardNode = (
                      <Style4CompactMarketplace
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={setOrderModalProduct}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    );
                  }

                  return renderCardWithDiscount(product, cardNode);
                })}
              </div>
            )}

            {/* 4.2 NEW: PILIHAN DESAIN KONTEN DI BAWAH KARTU PRODUK (6 KONSEP + TAMPILKAN SEMUA) */}
            <BelowCatalogContentShowcase
              isLightTheme={isLightTheme}
              onOrderProduct={setOrderModalProduct}
              onNavigateTab={(tab) => setActiveTab(tab as any)}
              onFilterCategory={(cat) => setSelectedCategory(cat)}
            />

            {/* 4.5 REDESIGNED 5 CORE SECTIONS OF NODEKPT.COM (Use Cases, Features, 4 Steps, Seller Hub, Payment Gateways) with Anime/Webtoon, 3D, 2.5D, and Minimalist art styles */}
            <NodeKPTExtendedSectionsShowcase
              isLightTheme={isLightTheme}
              onFilterCategory={(cat) => setSelectedCategory(cat)}
              onFilterSearch={(query) => setSearchQuery(query)}
              onOpenOrderModal={() => setOrderModalProduct(PRODUCTS_DATA[0])}
            />
          </div>

          {/* 5. RYUSAN.ID CATEGORIES & FEATURES SECTION FUSED WITH NODEKPT */}
          <section
            className={`py-16 lg:py-24 mt-12 border-t transition-colors ${
              isLightTheme ? 'bg-white border-gray-100' : 'bg-[#0f2341]/50 border-white/10'
            }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
              {/* 3 Blue Gradient Category Cards (Exact ryusan.id Categories layout) */}
              <div>
                <div className="text-center max-w-3xl mx-auto mb-12">
                  <div className="inline-flex items-center space-x-2 bg-ryusan-blue/10 text-ryusan-blue rounded-full px-4 py-1.5 mb-3">
                    <span className="text-xs sm:text-sm font-semibold">Layanan Unggulan</span>
                  </div>
                  <h2
                    className={`text-2xl sm:text-4xl font-extrabold mb-3 ${
                      isLightTheme ? 'text-ryusan-dark' : 'text-white'
                    }`}
                  >
                    Ekosistem Infrastruktur{' '}
                    <span className="text-ryusan-blue">NodeKPT</span>
                  </h2>
                  <p className={isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'}>
                    Tiga pilar layanan utama kami dengan dukungan teknis 24/7 dan jaminan perangkat keras enterprise.
                  </p>
                </div>

                <div className="grid md:grid-cols-3 gap-8">
                  {[
                    {
                      id: 'vps',
                      title: 'Cloud VPS & RDP',
                      desc: 'Instance NVMe Gen4 berkecepatan tinggi dengan akses Full Root & Administrator Windows.',
                      count: '850+ Node Aktif',
                      icon: Cpu,
                    },
                    {
                      id: 'baremetal',
                      title: 'Bare Metal Dedicated',
                      desc: 'Server fisik dedicated 100% tanpa pembagian resource untuk beban kerja ekstrem.',
                      count: '120+ Rak Dedicated',
                      icon: Server,
                    },
                    {
                      id: 'proxy',
                      title: 'Residential ISP Proxy',
                      desc: 'IP statis ISP murni Indonesia & Global untuk automasi, manajemen akun, dan riset.',
                      count: '10.000+ IP Bersih',
                      icon: Globe,
                    },
                  ].map((item) => {
                    const IconComp = item.icon;
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedCategory(item.id);
                          document
                            .getElementById('katalog-produk')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="group relative bg-gradient-to-br from-ryusan-blue to-ryusan-blue-dark rounded-3xl p-8 overflow-hidden cursor-pointer hover:scale-[1.02] transition-transform duration-300 shadow-lg shadow-ryusan-blue/15"
                      >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2" />

                        <div className="relative mb-6">
                          <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                            <IconComp className="w-8 h-8 text-white" />
                          </div>
                        </div>

                        <div className="relative">
                          <h3 className="text-xl font-bold text-white mb-2">{item.title}</h3>
                          <p className="text-white/75 text-sm mb-5 leading-relaxed">{item.desc}</p>
                          <div className="flex items-center justify-between">
                            <span className="text-white/70 text-xs font-mono">{item.count}</span>
                            <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center group-hover:bg-white/30 transition-colors">
                              <ArrowRight className="w-4 h-4 text-white" />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Ryusan.id Feature Split Row with /ryusan/onboarding-2.png & /ryusan/onboarding-3.png */}
              <div className="grid lg:grid-cols-2 gap-12 items-center pt-6">
                <div className="relative flex items-center justify-center">
                  <img
                    src="/ryusan/onboarding-2.png"
                    alt="Keamanan & Transparansi NodeKPT"
                    className="w-60 h-60 sm:w-72 sm:h-72 object-contain animate-float drop-shadow-xl"
                  />
                  <div className="absolute top-2 right-4 bg-ryusan-blue text-white px-4 py-2 rounded-xl shadow-lg flex items-center space-x-2 animate-bounce-soft">
                    <ShieldCheck className="w-5 h-5 text-white" />
                    <span className="font-bold text-xs sm:text-sm">100% SLA Protected</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3
                    className={`text-2xl font-extrabold ${
                      isLightTheme ? 'text-ryusan-dark' : 'text-white'
                    }`}
                  >
                    Kenapa Memilih Infrastruktur NodeKPT?
                  </h3>
                  {[
                    {
                      title: 'Aktivasi Otomatis < 45 Detik',
                      desc: 'Begitu pembayaran QRIS / Virtual Account terverifikasi, detail IP dan kredensial root langsung dikirim otomatis.',
                    },
                    {
                      title: 'Proteksi Anti-DDoS & Jaringan Tier-3/4',
                      desc: 'Seluruh node dilengkapi mitigasi serangan DDoS otomatis hingga 1.2 Tbps dan koneksi peering langsung OpenIXP.',
                    },
                    {
                      title: 'Garansi Uptime & Penggantian IP',
                      desc: 'Jaminan uang kembali atau pergantian unit baru apabila perangkat mengalami kendala perangkat keras.',
                    },
                  ].map((feat, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start space-x-4 p-4 rounded-2xl transition-colors ${
                        isLightTheme
                          ? 'bg-ryusan-light hover:bg-ryusan-blue/5'
                          : 'bg-[#0a1628] border border-white/10'
                      }`}
                    >
                      <div className="w-10 h-10 bg-ryusan-blue/10 rounded-xl flex items-center justify-center shrink-0 text-ryusan-blue font-bold">
                        0{idx + 1}
                      </div>
                      <div>
                        <h4
                          className={`font-bold text-sm mb-1 ${
                            isLightTheme ? 'text-ryusan-dark' : 'text-white'
                          }`}
                        >
                          {feat.title}
                        </h4>
                        <p
                          className={`text-xs leading-relaxed ${
                            isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'
                          }`}
                        >
                          {feat.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* OTHER STUDIO TABS (PROXY MARKETPLACE, POPUPS, COMPARISON, MOBILE SIMULATOR, CARD STUDIO) */}
      {activeTab !== 'catalog' && (
        <main
          className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 rounded-3xl my-6 border transition-colors ${
            activeTab === 'proxy_marketplace'
              ? isLightTheme
                ? 'bg-transparent border-transparent'
                : 'bg-transparent border-transparent'
              : activeTab === 'popups' || activeTab === 'mobile'
              ? isLightTheme
                ? 'bg-[#f5f9fc] text-ryusan-dark border-gray-200'
                : 'bg-[#0a1628] text-white border-white/10'
              : 'bg-[#090d16] text-zinc-100 border-zinc-800'
          }`}
        >
          {activeTab === 'proxy_marketplace' && (
            <ProxyMarketplacePage
              isLightTheme={isLightTheme}
              onBackToMainCatalog={() => setActiveTab('catalog')}
            />
          )}

          {activeTab === 'popups' && (
            <PopupShowcase
              defaultShowButton={showOrderButton}
              mode="studio"
              isLightTheme={isLightTheme}
            />
          )}

          {activeTab === 'comparison' && (
            <ComparisonView
              products={PRODUCTS_DATA}
              activeStyle={activeStyle}
              showOrderButton={showOrderButton}
              onToggleOrderButton={setShowOrderButton}
              billingPeriod={billingPeriod}
              currency={currency}
              onOrder={setOrderModalProduct}
              onSelectStyle={(styleId) => {
                setActiveStyle(styleId);
                if (styleId === 'ryusan_light') setThemeMode('ryusan_light');
                if (styleId === 'ryusan_dark') setThemeMode('ryusan_dark');
                if (
                  styleId === 'm_two_grid_nobtn' ||
                  styleId === 'thumb_top_nobtn' ||
                  styleId === 'thumb_ecom_nobtn'
                ) {
                  setShowOrderButton(false);
                }
                setActiveTab('catalog');
              }}
            />
          )}

          {activeTab === 'mobile' && (
            <MobileSimulator
              products={PRODUCTS_DATA}
              billingPeriod={billingPeriod}
              currency={currency}
              onOrder={setOrderModalProduct}
              showOrderButton={showOrderButton}
              onToggleOrderButton={setShowOrderButton}
              isLightTheme={isLightTheme}
            />
          )}

          {activeTab === 'customizer' && (
            <CardCustomizer
              product={PRODUCTS_DATA[0]}
              billingPeriod={billingPeriod}
              currency={currency}
              onOrder={setOrderModalProduct}
              showOrderButton={showOrderButton}
              onToggleOrderButton={setShowOrderButton}
            />
          )}
        </main>
      )}

      {/* Multi-Model Footer Showcase (6 Selectable Footer Architectures including Classic Original) */}
      <MultiModelFooterShowcase
        isLightTheme={isLightTheme}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
      />

      {/* Order / Configuration Modal with Claimed Voucher Support */}
      {orderModalProduct && (
        <OrderModal
          product={orderModalProduct}
          billingPeriod={billingPeriod}
          currency={currency}
          onClose={() => setOrderModalProduct(null)}
          isLightTheme={isLightTheme}
          claimedVoucherCode={
            orderModalProduct ? claimedVouchers[orderModalProduct.id] : undefined
          }
        />
      )}
    </div>
  );
}
