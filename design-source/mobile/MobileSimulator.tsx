import React, { useState } from 'react';
import { Product } from '../data/products';
import {
  MobileTwoGridRyusanCard,
  MobileTwoGridNoButtonCard,
  MobileTwoGridCyberCard,
  MobileTwoGridEcommerceCard,
  MobileTwoGridSlateCard,
  MobileTwoGridScarcityCard,
} from './cards/mobile/MobileTwoGridCards';
import { MobileTapRowCard } from './cards/mobile/MobileTapRowCard';
import { MobileBentoCard } from './cards/mobile/MobileBentoCard';
import { MobileSwipeCard } from './cards/mobile/MobileSwipeCard';
import { MobileQuickAddCard } from './cards/mobile/MobileQuickAddCard';
import {
  Wifi,
  Battery,
  Search,
  Server,
  Layers,
  ShoppingBag,
  Sparkles,
  Copy,
  Check,
  Grid,
  List,
  MousePointerClick,
  Sun,
  Moon,
} from 'lucide-react';

interface MobileSimulatorProps {
  products: Product[];
  onOrder: (product: Product) => void;
  currency: 'IDR' | 'USD';
  billingPeriod: 'monthly' | 'yearly';
  showOrderButton: boolean;
  onToggleOrderButton: (show: boolean) => void;
  isLightTheme?: boolean;
}

export const MobileSimulator: React.FC<MobileSimulatorProps> = ({
  products,
  onOrder,
  currency,
  billingPeriod,
  showOrderButton,
  onToggleOrderButton,
  isLightTheme = true,
}) => {
  // Mobile active style state (10 options including Ryusan 2-Grid)
  const [mobileStyle, setMobileStyle] = useState<
    | 'two_grid_ryusan'
    | 'two_grid_nobtn'
    | 'two_grid_cyber'
    | 'two_grid_ecom'
    | 'two_grid_slate'
    | 'two_grid_scarcity'
    | 'tap_row'
    | 'bento'
    | 'swipe'
    | 'quick_add'
  >('two_grid_ryusan');

  const [mobileCategory, setMobileCategory] = useState<string>('all');
  const [copied, setCopied] = useState<boolean>(false);

  // Local theme override so user can test Terang/Navy inside Simulator HP or follow global website theme
  const [themeOverride, setThemeOverride] = useState<'auto' | 'light' | 'navy'>('auto');
  const effectiveLight =
    themeOverride === 'auto' ? isLightTheme : themeOverride === 'light';
  const cardVariant: 'light' | 'dark' = effectiveLight ? 'light' : 'dark';

  const filtered = products.filter((p) => {
    if (mobileCategory === 'all') return true;
    return p.category === mobileCategory;
  });

  const isTwoGrid = mobileStyle.startsWith('two_grid');
  const effectiveShowButton = mobileStyle === 'two_grid_nobtn' ? false : showOrderButton;

  const surfaceCard = effectiveLight
    ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-sm'
    : 'bg-[#0f2341] border-white/10 text-white shadow-xl';

  const subBox = effectiveLight
    ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
    : 'bg-[#0a1628] border-white/10 text-slate-100';

  const mutedText = effectiveLight ? 'text-ryusan-gray' : 'text-slate-300';

  const getMobileTailwindCode = () => {
    const themeComment = effectiveLight ? 'Mode Terang (Light)' : 'Mode Navy (Dark)';
    const bgClass = effectiveLight
      ? 'bg-white border-slate-200 text-[#0a1628]'
      : 'bg-[#0f2341] border-white/10 text-white';
    const subBgClass = effectiveLight
      ? 'bg-[#f5f9fc] text-slate-700'
      : 'bg-[#0a1628] text-slate-200';

    if (mobileStyle === 'two_grid_nobtn' || !effectiveShowButton) {
      return `<!-- Mobile 2-Grid TANPA Tombol "Pesan" - ${themeComment} -->
<div class="grid grid-cols-2 gap-2.5">
  <a href="/order/flexscloud" class="group flex flex-col justify-between ${bgClass} border rounded-2xl p-2.5 hover:border-[#0064d2] active:scale-[0.98] transition-all shadow-sm">
    <div>
      <div class="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 mb-2">
        <img src="/image-rack.jpg" class="w-full h-full object-cover" />
        <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#0064d2] text-[9px] font-bold text-white">VPS</span>
        <span class="absolute bottom-1 right-1 px-1.5 bg-black/65 rounded text-[9px] text-emerald-400 font-mono">4ms</span>
      </div>
      <h3 class="text-xs font-extrabold line-clamp-2 leading-snug">FlexsCloud RDP / Linux</h3>
      <div class="grid grid-cols-2 gap-1 my-2 text-[10px] font-mono">
        <div class="p-1 ${subBgClass} rounded text-center font-bold">2 vCPU</div>
        <div class="p-1 ${subBgClass} rounded text-center font-bold">4 GB</div>
      </div>
    </div>
    <div class="pt-2 border-t ${effectiveLight ? 'border-slate-100' : 'border-white/10'}">
      <div class="flex items-baseline gap-1">
        <span class="text-xs font-extrabold font-mono text-[#0064d2]">Rp 250.000</span>
        <span class="text-[9px] opacity-60">/bln</span>
      </div>
    </div>
  </a>
</div>`;
    }

    return `<!-- Mobile Card (${mobileStyle}) - ${themeComment} -->
<div class="${bgClass} border rounded-2xl p-3 shadow-sm">
  <h3 class="text-xs font-extrabold">FlexsCloud RDP / Linux</h3>
  <div class="text-xs font-bold font-mono text-[#0064d2] mt-1">Rp 250.000/bln</div>
  <button class="mt-2 w-full py-1.5 rounded-xl bg-[#ff6b35] text-white font-bold text-xs">Pesan ↗</button>
</div>`;
  };

  return (
    <div className="space-y-8">
      {/* Intro Header — Synchronized with Mode Terang & Mode Navy */}
      <div className={`p-6 md:p-8 rounded-3xl border transition-colors ${surfaceCard}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-ryusan-blue uppercase tracking-wider mb-2">
              <Grid className="w-4 h-4 text-ryusan-orange" />
              <span>
                Simulator Mobile HP ({effectiveLight ? 'Mode Terang Aktif' : 'Mode Navy Aktif'})
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
              Desain Kotak Box Mobile (2 Kolom & 1 Kolom)
            </h2>
            <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
              Layar HP di bawah beserta seluruh <strong>10 model kartu mobile</strong> kini otomatis mengikuti <strong>Mode Terang</strong> (putih bersih & biru cerah) maupun <strong>Mode Navy</strong> (biru gelap elegan). Anda juga bisa menguji opsi <strong>Tanpa Tombol "Pesan"</strong> atau <strong>Dengan Tombol "Pesan"</strong>.
            </p>

            {/* Controls Row: Theme Mode + Button Mode Switcher */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {/* Theme Switcher inside Mobile Simulator */}
              <div className={`inline-flex items-center gap-1 p-1.5 rounded-xl border ${subBox}`}>
                <span className={`text-[11px] font-bold px-2 ${mutedText}`}>Tema Layar HP:</span>
                <button
                  type="button"
                  onClick={() => setThemeOverride('light')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    effectiveLight
                      ? 'bg-ryusan-blue text-white shadow-sm'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span>Mode Terang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setThemeOverride('navy')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    !effectiveLight
                      ? 'bg-ryusan-blue text-white shadow-sm'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Mode Navy</span>
                </button>
              </div>

              {/* Global Button Mode Switcher */}
              <div className={`inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl border ${subBox}`}>
                <span className={`text-[11px] font-bold px-2 flex items-center gap-1 ${mutedText}`}>
                  <MousePointerClick className="w-3.5 h-3.5 text-ryusan-orange" />
                  <span>Tombol:</span>
                </span>
                <button
                  type="button"
                  onClick={() => onToggleOrderButton(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    !showOrderButton
                      ? 'bg-ryusan-orange text-white shadow-sm'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  ✨ Tanpa Tombol "Pesan"
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleOrderButton(true);
                    if (mobileStyle === 'two_grid_nobtn') {
                      setMobileStyle('two_grid_ryusan');
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    showOrderButton && mobileStyle !== 'two_grid_nobtn'
                      ? 'bg-ryusan-blue text-white shadow-sm'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  🔘 Pakai Tombol "Pesan"
                </button>
              </div>
            </div>
          </div>

          {/* Quick Style Selector (10 Mobile Card Styles) */}
          <div className={`p-4 rounded-2xl border flex flex-col gap-2.5 shrink-0 w-full lg:w-[360px] ${subBox}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-ryusan-blue uppercase tracking-wider">
                Pilih Tampilan Kartu HP:
              </span>
              <span className={`text-[10px] font-mono ${mutedText}`}>10 Opsi Tersedia</span>
            </div>

            {/* 2-Grid Options Category */}
            <div>
              <div className={`text-[10px] font-bold uppercase mb-1.5 flex items-center gap-1 ${mutedText}`}>
                <Grid className="w-3 h-3 text-ryusan-orange" />
                <span>Pilihan 2 Kolom (2-Grid Mobile):</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-xs mb-1.5">
                <button
                  type="button"
                  onClick={() => setMobileStyle('two_grid_ryusan')}
                  className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${
                    mobileStyle === 'two_grid_ryusan'
                      ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                      : `${surfaceCard} hover:border-ryusan-blue/50`
                  }`}
                >
                  <div className="truncate">2-Grid: Ryusan ⭐</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Header biru + bersih
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileStyle('two_grid_nobtn');
                    onToggleOrderButton(false);
                  }}
                  className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${
                    mobileStyle === 'two_grid_nobtn'
                      ? 'bg-ryusan-orange text-white border-ryusan-orange shadow-sm'
                      : `${surfaceCard} hover:border-ryusan-orange/50`
                  }`}
                >
                  <div className="truncate">✨ 2-Grid: No-Btn</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Tanpa tombol pesan
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileStyle('two_grid_cyber')}
                  className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${
                    mobileStyle === 'two_grid_cyber'
                      ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                      : `${surfaceCard} hover:border-ryusan-blue/50`
                  }`}
                >
                  <div className="truncate">2-Grid: Cyber</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    16:10 Thumbnail + chips
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileStyle('two_grid_ecom')}
                  className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${
                    mobileStyle === 'two_grid_ecom'
                      ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                      : `${surfaceCard} hover:border-ryusan-blue/50`
                  }`}
                >
                  <div className="truncate">2-Grid: E-Comm</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Kotak 1:1 + diskon
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileStyle('two_grid_slate')}
                  className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${
                    mobileStyle === 'two_grid_slate'
                      ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                      : `${surfaceCard} hover:border-ryusan-blue/50`
                  }`}
                >
                  <div className="truncate">2-Grid: Minimal</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Spek padat & rapi
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileStyle('two_grid_scarcity')}
                  className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${
                    mobileStyle === 'two_grid_scarcity'
                      ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                      : `${surfaceCard} hover:border-ryusan-blue/50`
                  }`}
                >
                  <div className="truncate">2-Grid: Scarcity</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Bar stok & flash
                  </div>
                </button>
              </div>
            </div>

            {/* 1-Col & Swipe Options Category */}
            <div className={`pt-2 border-t ${effectiveLight ? 'border-slate-200' : 'border-white/10'}`}>
              <div className={`text-[10px] font-bold uppercase mb-1.5 flex items-center gap-1 ${mutedText}`}>
                <List className="w-3 h-3 text-ryusan-blue" />
                <span>Pilihan 1 Kolom & Carousel:</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {[
                  { id: 'tap_row', label: 'M1. Compact Row' },
                  { id: 'bento', label: 'M2. Bento Mobile' },
                  { id: 'swipe', label: 'M3. Swipe Carousel' },
                  { id: 'quick_add', label: 'M4. Quick E-Comm' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMobileStyle(m.id as any)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer border ${
                      mobileStyle === m.id
                        ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                        : `${surfaceCard} hover:border-ryusan-blue/50`
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Simulator Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Interactive Smartphone Device Mockup (7 Cols) */}
        <div className="lg:col-span-7 flex justify-center">
          {/* Outer Phone Bezel */}
          <div
            className={`relative w-full max-w-[396px] rounded-[50px] p-3 shadow-2xl border-4 transition-colors ${
              effectiveLight
                ? 'bg-slate-900 border-slate-300 shadow-[0_25px_70px_rgba(0,100,210,0.18)]'
                : 'bg-black border-slate-800 shadow-[0_25px_70px_rgba(0,0,0,0.75)]'
            }`}
          >
            {/* Dynamic Island Pill */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 w-28 h-6 bg-black rounded-full flex items-center justify-between px-3 border border-white/10">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-900" />
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </div>

            {/* Inner Phone Screen — Dynamically switches between Light (#f5f9fc) and Navy (#0a1628) */}
            <div
              className={`relative rounded-[38px] overflow-hidden flex flex-col h-[710px] select-none transition-colors duration-300 ${
                effectiveLight
                  ? 'bg-[#f5f9fc] text-ryusan-dark'
                  : 'bg-[#0a1628] text-white'
              }`}
            >
              {/* Phone Status Bar */}
              <div
                className={`sticky top-0 z-20 flex items-center justify-between px-6 pt-3 pb-2 text-[11px] font-bold backdrop-blur-md transition-colors ${
                  effectiveLight
                    ? 'bg-white/95 text-ryusan-dark'
                    : 'bg-[#0a1628]/95 text-slate-200'
                }`}
              >
                <span>09:41</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono text-ryusan-blue font-extrabold">5G</span>
                  <Wifi className="w-3.5 h-3.5" />
                  <Battery className="w-4 h-4 text-emerald-500" />
                </div>
              </div>

              {/* Mobile App Header */}
              <div
                className={`px-4 py-2.5 border-b flex items-center justify-between transition-colors ${
                  effectiveLight
                    ? 'bg-white border-slate-200/80'
                    : 'bg-[#0f2341] border-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-ryusan-blue to-ryusan-blue-dark text-white font-black flex items-center justify-center text-xs shadow-sm">
                    N
                  </span>
                  <div>
                    <span className="text-sm font-extrabold leading-none block">
                      NodeKPT<span className="text-ryusan-orange">.com</span>
                    </span>
                    <span className={`text-[9px] font-mono ${mutedText}`}>
                      {effectiveLight ? 'Tema Terang' : 'Tema Navy'}
                    </span>
                  </div>
                </div>

                {/* Quick Theme Toggle Inside Phone Screen */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setThemeOverride(effectiveLight ? 'navy' : 'light')
                    }
                    className={`p-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                      effectiveLight
                        ? 'bg-[#f5f9fc] border-slate-200 text-ryusan-dark'
                        : 'bg-[#0a1628] border-white/15 text-white'
                    }`}
                    title="Ganti Mode Terang / Navy di Layar HP"
                  >
                    {effectiveLight ? (
                      <Sun className="w-3 h-3 text-ryusan-orange" />
                    ) : (
                      <Moon className="w-3 h-3 text-cyan-300" />
                    )}
                    <span>{effectiveLight ? 'Terang' : 'Navy'}</span>
                  </button>
                </div>
              </div>

              {/* Mobile Category Scroller */}
              <div
                className={`px-3 py-2 border-b overflow-x-auto flex items-center gap-1.5 scrollbar-none transition-colors ${
                  effectiveLight
                    ? 'bg-white/80 border-slate-200/70'
                    : 'bg-[#0a1628] border-white/10'
                }`}
              >
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'vps', label: 'Cloud VPS' },
                  { id: 'baremetal', label: 'Bare Metal' },
                  { id: 'proxy', label: 'Proxy' },
                  { id: 'gpu', label: 'GPU AI' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setMobileCategory(c.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      mobileCategory === c.id
                        ? 'bg-ryusan-blue text-white shadow-sm'
                        : effectiveLight
                        ? 'bg-[#f5f9fc] text-ryusan-gray border border-slate-200'
                        : 'bg-[#0f2341] text-slate-300 border border-white/10'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* Active Layout Banner indicator */}
              <div
                className={`px-3 py-1.5 border-b flex items-center justify-between text-[10px] ${
                  effectiveLight
                    ? 'bg-sky-50/80 border-sky-100 text-ryusan-dark'
                    : 'bg-[#0f2341]/80 border-white/10 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1 font-semibold">
                  {isTwoGrid ? (
                    <Grid className="w-3 h-3 text-ryusan-blue" />
                  ) : (
                    <List className="w-3 h-3 text-ryusan-orange" />
                  )}
                  <span>
                    {isTwoGrid ? '2 Kolom · Tap Kartu' : '1 Kolom · Tap Kartu'}
                  </span>
                </span>
                <span className="font-extrabold text-ryusan-blue uppercase tracking-wider">
                  {mobileStyle === 'two_grid_ryusan' && 'Ryusan 2-Grid ⭐'}
                  {mobileStyle === 'two_grid_nobtn' && '2-Grid Tanpa Tombol'}
                  {mobileStyle === 'two_grid_cyber' && 'Cyber 2-Grid'}
                  {mobileStyle === 'two_grid_ecom' && 'E-Com 2-Grid'}
                  {mobileStyle === 'two_grid_slate' && 'Minimal 2-Grid'}
                  {mobileStyle === 'two_grid_scarcity' && 'Scarcity 2-Grid'}
                  {mobileStyle === 'tap_row' && 'M1: Compact Row'}
                  {mobileStyle === 'bento' && 'M2: Bento Mobile'}
                  {mobileStyle === 'swipe' && 'M3: Swipe Carousel'}
                  {mobileStyle === 'quick_add' && 'M4: Quick E-Comm'}
                </span>
              </div>

              {/* Scrollable Mobile Product Feed */}
              <div className="flex-1 overflow-y-auto p-3 scrollbar-none pb-20">
                {/* 0A. TWO-GRID RYUSAN */}
                {mobileStyle === 'two_grid_ryusan' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filtered.map((product) => (
                      <MobileTwoGridRyusanCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 0B. DEDICATED TWO-GRID NO BUTTON */}
                {mobileStyle === 'two_grid_nobtn' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filtered.map((product) => (
                      <MobileTwoGridNoButtonCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 1. TWO-GRID CYBER */}
                {mobileStyle === 'two_grid_cyber' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filtered.map((product) => (
                      <MobileTwoGridCyberCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 2. TWO-GRID E-COMMERCE */}
                {mobileStyle === 'two_grid_ecom' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filtered.map((product) => (
                      <MobileTwoGridEcommerceCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 3. TWO-GRID SLATE */}
                {mobileStyle === 'two_grid_slate' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filtered.map((product) => (
                      <MobileTwoGridSlateCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 4. TWO-GRID SCARCITY */}
                {mobileStyle === 'two_grid_scarcity' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filtered.map((product) => (
                      <MobileTwoGridScarcityCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 5. TAP ROW (1-COL) */}
                {mobileStyle === 'tap_row' && (
                  <div className="space-y-2.5">
                    {filtered.map((product) => (
                      <MobileTapRowCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 6. BENTO (1-COL TEGAK) */}
                {mobileStyle === 'bento' && (
                  <div className="space-y-3.5">
                    {filtered.map((product) => (
                      <MobileBentoCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}

                {/* 7. SWIPE CAROUSEL */}
                {mobileStyle === 'swipe' && (
                  <div className="space-y-4">
                    <div className="text-xs font-extrabold px-1">
                      Geser Menyamping (Swipe Horizontal):
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory scrollbar-none">
                      {filtered.map((product) => (
                        <MobileSwipeCard
                          key={product.id}
                          product={product}
                          billingPeriod={billingPeriod}
                          currency={currency}
                          onOrder={onOrder}
                          showOrderButton={showOrderButton}
                          variant={cardVariant}
                        />
                      ))}
                    </div>
                    <div className={`text-[11px] text-center ${mutedText}`}>
                      ← Geser kartu ke samping untuk melihat produk lain →
                    </div>
                  </div>
                )}

                {/* 8. QUICK ADD E-COMM (1-COL) */}
                {mobileStyle === 'quick_add' && (
                  <div className="space-y-2.5">
                    {filtered.map((product) => (
                      <MobileQuickAddCard
                        key={product.id}
                        product={product}
                        billingPeriod={billingPeriod}
                        currency={currency}
                        onOrder={onOrder}
                        showOrderButton={showOrderButton}
                        variant={cardVariant}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Mobile Fixed Bottom Tab Bar */}
              <div
                className={`absolute bottom-0 left-0 right-0 z-20 h-16 backdrop-blur-md border-t grid grid-cols-4 items-center px-2 transition-colors ${
                  effectiveLight
                    ? 'bg-white/95 border-slate-200 text-ryusan-gray'
                    : 'bg-[#0f2341]/95 border-white/10 text-slate-400'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setMobileCategory('all')}
                  className="flex flex-col items-center justify-center text-ryusan-blue cursor-pointer"
                >
                  <Server className="w-4 h-4" />
                  <span className="text-[9px] font-extrabold mt-1">Katalog</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileCategory('vps')}
                  className="flex flex-col items-center justify-center hover:text-ryusan-blue cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  <span className="text-[9px] font-semibold mt-1">Cloud VPS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileCategory('proxy')}
                  className="flex flex-col items-center justify-center hover:text-ryusan-blue cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span className="text-[9px] font-semibold mt-1">Proxy</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOrder(products[0])}
                  className="flex flex-col items-center justify-center text-ryusan-orange cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span className="text-[9px] font-bold mt-1">Order</span>
                </button>
              </div>

              {/* Home Indicator */}
              <div
                className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-32 h-1 rounded-full z-30 ${
                  effectiveLight ? 'bg-slate-300' : 'bg-slate-600'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Right Column: 2-Grid Design Principles & Tailwind Export (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className={`p-6 rounded-3xl border space-y-4 ${surfaceCard}`}>
            <h3 className="text-lg font-extrabold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-ryusan-orange" />
              <span>Keunggulan Tampilan Mobile Terang & Navy</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className={`p-3.5 rounded-2xl border space-y-1 ${subBox}`}>
                <div className="font-extrabold text-ryusan-blue">
                  1. Sinkron Penuh dengan Mode Terang & Mode Navy:
                </div>
                <p className={`leading-relaxed ${mutedText}`}>
                  Saat pengunjung membuka <code>nodekpt.com</code> di HP pada siang hari, <strong>Mode Terang</strong> menyajikan kartu putih bersih dengan kontras harga biru/oranye yang tajam. Pada malam hari, <strong>Mode Navy</strong> menjaga kenyamanan mata.
                </p>
              </div>

              <div className={`p-3.5 rounded-2xl border space-y-1 ${subBox}`}>
                <div className="font-extrabold text-ryusan-blue">
                  2. Seluruh Kartu Menjadi Area Sentuh (Full-Card Tap):
                </div>
                <p className={`leading-relaxed ${mutedText}`}>
                  Pada mode 2-kolom tanpa tombol, seluruh area kartu dapat langsung di-tap oleh ibu jari seperti aplikasi marketplace modern.
                </p>
              </div>

              <div className={`p-3.5 rounded-2xl border space-y-1 ${subBox}`}>
                <div className="font-extrabold text-ryusan-blue">
                  3. Ruang Harga & Stok Lebih Lega:
                </div>
                <p className={`leading-relaxed ${mutedText}`}>
                  Nominal harga (<code>Rp 250.000</code> atau <code>Rp 1.450.000</code>) tampil utuh dari kiri ke kanan tanpa terpotong di layar HP berukuran 360px–390px.
                </p>
              </div>
            </div>
          </div>

          {/* Copyable Mobile Tailwind Code */}
          <div className={`p-5 rounded-3xl border space-y-3 ${surfaceCard}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider">
                Kode Tailwind ({effectiveLight ? 'Tema Terang' : 'Tema Navy'}):
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(getMobileTailwindCode());
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white text-xs font-bold cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Tersalin!' : 'Salin Kode'}</span>
              </button>
            </div>

            <pre
              className={`p-3.5 rounded-2xl border text-[11px] font-mono overflow-x-auto max-h-56 scrollbar-thin ${subBox}`}
            >
              {getMobileTailwindCode()}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
