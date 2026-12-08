import React from 'react';
import {
  Globe,
  ShieldCheck,
  Zap,
  CheckCircle2,
  Copy,
  Clock,
  Terminal,
  QrCode,
  Tag,
  Star,
  ExternalLink,
  Flame,
  Layers,
  ArrowRight,
  Sparkles,
  Wifi,
  Lock,
  ChevronRight,
  KeyRound,
  Bot,
  Activity,
} from 'lucide-react';
import { ProxyPackage } from '../../ProxyMarketplacePage';

export type ProxyCardStyleId =
  | 'voucher_ticket'
  | 'cyber_hud'
  | 'glass_3d'
  | 'anime_agent'
  | 'compact_ecom'
  | 'enterprise_ledger'
  | 'split_dualtone';

export interface ProxyCardStyleOption {
  id: ProxyCardStyleId;
  name: string;
  badge: string;
  description: string;
  icon: string;
}

export const PROXY_CARD_STYLES: ProxyCardStyleOption[] = [
  {
    id: 'voucher_ticket',
    name: 'Model 1: Tiket Voucher & CDKey Scratch',
    badge: 'Paling Populer',
    description: 'Desain kupon digital bergaris sobekan putus-putus, lubang tiket, dan badge Auto-Reveal CDKey.',
    icon: '🎟️',
  },
  {
    id: 'cyber_hud',
    name: 'Model 2: Cyberpunk HUD & Matrix Terminal',
    badge: 'Gaya Hacker',
    description: 'Aksen sirkuit neon cyan/amber, monitor live ping & fraud score 0%, dan status telemetri.',
    icon: '⚡',
  },
  {
    id: 'glass_3d',
    name: 'Model 3: 3D Claymorphism & Kaca Translucent',
    badge: 'Modern Glass',
    description: 'Permukaan kaca melengkung dengan bayangan lembut, badge 3D mengambang, dan pendar hijau.',
    icon: '🔮',
  },
  {
    id: 'anime_agent',
    name: 'Model 4: Anime Webtoon Stealth Agent',
    badge: 'Anime & Manga',
    description: 'Dilengkapi avatar agen rahasia, quote unik per provider, dan lencana Stealth Ghost Mode.',
    icon: '🥷',
  },
  {
    id: 'compact_ecom',
    name: 'Model 5: Compact Marketplace Grid (2-Kolom)',
    badge: 'Ringkas Cepat',
    description: 'Tata letak padat ala e-commerce modern dengan diskon coret, rating bintang, dan tombol instan.',
    icon: '🛒',
  },
  {
    id: 'enterprise_ledger',
    name: 'Model 6: Technical Spec Ledger & Matrix',
    badge: 'Enterprise SaaS',
    description: 'Daftar matriks spesifikasi mendalam (ASN, rotasi sticky, concurrency, dan protokol SOCKS5).',
    icon: '📐',
  },
  {
    id: 'split_dualtone',
    name: 'Model 7: Split Dual-Tone Brand Showcase',
    badge: 'Dual Tone',
    description: 'Pembagian 2 sisi: Sisi kiri berlatar warna brand provider, sisi kanan harga & fitur.',
    icon: '🎨',
  },
];

interface ProxyCardProps {
  pkg: ProxyPackage;
  currency: 'IDR' | 'USD';
  onOrder: (pkg: ProxyPackage) => void;
  showOrderButton?: boolean;
  isLightTheme: boolean;
}

// =============================================================================
// 1. MODEL 1: VOUCHER TICKET & CDKEY SCRATCH CARD
// =============================================================================
export const ProxyVoucherTicketCard: React.FC<ProxyCardProps> = ({
  pkg,
  currency,
  onOrder,
  showOrderButton = true,
  isLightTheme,
}) => {
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${pkg.priceIdr.toLocaleString('id-ID')}`
      : `$ ${pkg.priceUsd.toFixed(2)}`;

  const formattedStrike =
    currency === 'IDR'
      ? `Rp ${pkg.strikePriceIdr.toLocaleString('id-ID')}`
      : `$ ${(pkg.priceUsd * 1.25).toFixed(2)}`;

  return (
    <div
      className={`relative rounded-3xl border transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 flex flex-col justify-between overflow-hidden ${
        isLightTheme
          ? 'bg-white border-slate-200 text-ryusan-dark'
          : 'bg-[#0f2341] border-white/10 text-white'
      }`}
    >
      {/* Top Voucher Stub Header */}
      <div className="p-6 pb-5 relative">
        <div className="flex items-center justify-between mb-3">
          <div
            className={`px-3 py-1 rounded-xl text-xs font-mono font-extrabold text-white bg-gradient-to-r ${pkg.providerBadgeColor} shadow-sm`}
          >
            {pkg.providerLogoText}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-500 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full">
            <KeyRound className="w-3 h-3" />
            <span>Instant Auto-Code</span>
          </div>
        </div>

        <h3 className="text-lg font-extrabold tracking-tight mb-1">{pkg.name}</h3>
        <span className="text-xs text-slate-500 dark:text-slate-400 block">{pkg.type}</span>

        {/* Big IP Capacity Banner */}
        <div
          className={`mt-4 p-3.5 rounded-2xl border flex items-center justify-between ${
            isLightTheme
              ? 'bg-gradient-to-r from-orange-50 to-amber-50 border-orange-200/80 text-ryusan-dark'
              : 'bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-orange-500/20 text-white'
          }`}
        >
          <div>
            <span className="text-[10px] uppercase font-mono text-ryusan-orange font-bold block">
              Alokasi Kuota IP
            </span>
            <strong className="text-base font-extrabold font-mono text-ryusan-orange">
              {pkg.ipPoolSize}
            </strong>
          </div>
          <span className="text-xs font-mono px-2 py-1 rounded-lg bg-white/70 dark:bg-black/30 text-slate-600 dark:text-slate-300 font-bold">
            {pkg.validity.split('(')[0]}
          </span>
        </div>
      </div>

      {/* Perforated Dashed Line with Notches */}
      <div className="relative flex items-center my-1">
        <div
          className={`w-4 h-8 rounded-r-full -ml-2 border-y border-r ${
            isLightTheme ? 'bg-[#f5f9fc] border-slate-200' : 'bg-[#0a1628] border-white/10'
          }`}
        />
        <div className="flex-1 border-b-2 border-dashed border-slate-300 dark:border-white/20 mx-2" />
        <div
          className={`w-4 h-8 rounded-l-full -mr-2 border-y border-l ${
            isLightTheme ? 'bg-[#f5f9fc] border-slate-200' : 'bg-[#0a1628] border-white/10'
          }`}
        />
      </div>

      {/* Bottom Voucher Stub */}
      <div className="p-6 pt-3 space-y-4">
        {/* Sample Code Format Mock */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/5 dark:bg-black/40 border border-black/10 dark:border-white/5 font-mono text-xs">
          <span className="text-slate-400 text-[10px]">Format Kode:</span>
          <span className="text-ryusan-blue dark:text-cyan-300 font-bold tracking-wider">
            {pkg.sampleCodeFormat}
          </span>
        </div>

        {/* Pricing */}
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-[10px] text-slate-400 block font-mono">Harga Voucher Bersih:</span>
            <div className="flex items-baseline gap-2">
              <strong className="text-2xl font-extrabold text-ryusan-orange font-mono">
                {formattedPrice}
              </strong>
              {pkg.strikePriceIdr > 0 && (
                <span className="text-xs line-through text-slate-400 font-mono">
                  {formattedStrike}
                </span>
              )}
            </div>
          </div>
          <span className="text-[11px] font-mono text-slate-400">{pkg.soldCount} Terjual</span>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={() => onOrder(pkg)}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-ryusan-orange to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-orange-500/25 flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.01]"
          >
            <QrCode className="w-4 h-4" />
            <span>Klaim Voucher Instan</span>
          </button>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 2. MODEL 2: CYBERPUNK HUD & MATRIX TERMINAL
// =============================================================================
export const ProxyCyberHudCard: React.FC<ProxyCardProps> = ({
  pkg,
  currency,
  onOrder,
  showOrderButton = true,
  isLightTheme,
}) => {
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${pkg.priceIdr.toLocaleString('id-ID')}`
      : `$ ${pkg.priceUsd.toFixed(2)}`;

  return (
    <div
      className={`relative rounded-3xl border transition-all duration-300 hover:shadow-2xl flex flex-col justify-between overflow-hidden font-mono ${
        isLightTheme
          ? 'bg-gradient-to-b from-white to-slate-50 border-cyan-400/50 text-slate-900 shadow-cyan-500/5'
          : 'bg-[#091526] border-cyan-500/30 text-white shadow-[0_0_20px_rgba(6,182,212,0.1)]'
      }`}
    >
      {/* Top HUD Telemetry Bar */}
      <div className="p-5 pb-3 border-b border-cyan-500/20 bg-cyan-500/5 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-bold text-cyan-500 dark:text-cyan-400 tracking-wider">
            [GATEWAY::{pkg.providerLogoText}]
          </span>
        </div>
        <span className="text-[10px] text-slate-400">FRAUD_SCORE: 0/100</span>
      </div>

      {/* Main HUD Body */}
      <div className="p-6 space-y-4">
        <div>
          <span className="text-[10px] text-slate-400 uppercase tracking-widest block">
            TARGET // POOL
          </span>
          <h3 className="text-lg font-extrabold tracking-tight text-cyan-600 dark:text-cyan-300 font-sans">
            {pkg.name}
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
            {pkg.type}
          </span>
        </div>

        {/* Matrix Terminal Specs */}
        <div className="p-3.5 rounded-xl bg-black/80 border border-cyan-500/20 text-xs text-cyan-300 space-y-1.5 font-mono">
          <div className="flex justify-between">
            <span className="text-slate-500">&gt; POOL_SIZE:</span>
            <strong className="text-emerald-400">{pkg.ipPoolSize}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">&gt; PROTOCOL:</span>
            <strong className="text-amber-400">{pkg.protocol.split(' ')[0]} / SOCKS5</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">&gt; DELIVERY:</span>
            <strong className="text-cyan-400">AUTO_INSTANT</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">&gt; VALIDITY:</span>
            <strong className="text-white">NON_EXPIRING</strong>
          </div>
        </div>

        {/* Key Features */}
        <ul className="space-y-1.5 text-xs font-sans">
          {pkg.features.slice(0, 3).map((f, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="text-cyan-500 font-bold">»</span>
              <span className={isLightTheme ? 'text-slate-700' : 'text-slate-300'}>{f}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom Pricing & Terminal Execute */}
      <div className="p-6 pt-3 border-t border-cyan-500/20 space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400 font-mono">HARGA_FIX:</span>
          <strong className="text-xl font-extrabold text-cyan-500 dark:text-cyan-400 font-mono">
            {formattedPrice}
          </strong>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={() => onOrder(pkg)}
            className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-cyan-500/30"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>&gt;_ GENERATE_SHARE_CODE</span>
          </button>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 3. MODEL 3: 3D CLAYMORPHISM & TRANSLUCENT GLASS
// =============================================================================
export const Proxy3DGlassCard: React.FC<ProxyCardProps> = ({
  pkg,
  currency,
  onOrder,
  showOrderButton = true,
  isLightTheme,
}) => {
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${pkg.priceIdr.toLocaleString('id-ID')}`
      : `$ ${pkg.priceUsd.toFixed(2)}`;

  return (
    <div
      className={`relative rounded-3xl border transition-all duration-300 hover:shadow-2xl hover:scale-[1.02] flex flex-col justify-between overflow-hidden backdrop-blur-xl ${
        isLightTheme
          ? 'bg-white/80 border-blue-200/80 shadow-lg shadow-blue-500/5 text-ryusan-dark'
          : 'bg-white/5 border-white/15 shadow-2xl text-white'
      }`}
    >
      <div className="p-7 space-y-5">
        {/* Top 3D Floating Provider Emblem */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-white/40 to-white/5 border border-white/40 shadow-inner flex items-center justify-center text-3xl">
              {pkg.provider === '9proxy' && '🔮'}
              {pkg.provider === '711proxy' && '⚡'}
              {pkg.provider === 'isp_dedicated' && '🌐'}
              {pkg.provider === 'mobile_4g' && '📱'}
              {pkg.provider === 'datacenter' && '🏢'}
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-ryusan-blue block">
                {pkg.providerName}
              </span>
              <h3 className="text-base font-extrabold leading-snug">{pkg.name}</h3>
            </div>
          </div>

          <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]" />
        </div>

        {/* 3D Glass Pill Stats */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10">
            <span className="text-[10px] text-slate-400 block">Kapasitas IP</span>
            <strong className="text-sm font-bold text-emerald-500 font-mono">
              {pkg.ipPoolSize}
            </strong>
          </div>
          <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10">
            <span className="text-[10px] text-slate-400 block">Masa Aktif</span>
            <strong className="text-sm font-bold text-amber-500 font-mono">
              {pkg.validity.split(' ')[0]} Selamanya
            </strong>
          </div>
        </div>

        {/* Feature Check */}
        <p className={`text-xs leading-relaxed ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
          {pkg.features[0]}
        </p>
      </div>

      {/* Bottom Pricing & CTA */}
      <div className="p-7 pt-3 border-t border-black/5 dark:border-white/10 space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400">Harga Paket:</span>
          <strong className="text-2xl font-extrabold text-ryusan-orange font-mono">
            {formattedPrice}
          </strong>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={() => onOrder(pkg)}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-ryusan-blue to-ryusan-blue-dark hover:from-blue-700 hover:to-blue-900 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer transition-transform"
          >
            <Sparkles className="w-4 h-4 text-cyan-300" />
            <span>Pesan Instan Sekarang</span>
          </button>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 4. MODEL 4: ANIME WEBTOON CYBER STEALTH AGENT
// =============================================================================
export const ProxyAnimeAgentCard: React.FC<ProxyCardProps> = ({
  pkg,
  currency,
  onOrder,
  showOrderButton = true,
  isLightTheme,
}) => {
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${pkg.priceIdr.toLocaleString('id-ID')}`
      : `$ ${pkg.priceUsd.toFixed(2)}`;

  // Distinct anime agent persona per package
  const agentPersonas: Record<string, { name: string; avatar: string; quote: string }> = {
    '9proxy-100-ips': {
      name: 'Agent 09 · Stealth Ghost',
      avatar: '🥷',
      quote: 'Koneksi residensial tak terlacak, scrap data secepat kilat!',
    },
    '9proxy-200-ips': {
      name: 'Cyber Fox · Multi-Thread',
      avatar: '🦊',
      quote: '200 IP bersih siap bypass sistem proteksi terketat.',
    },
    '9proxy-500-ips': {
      name: 'Overlord Zero · Studio Boss',
      avatar: '👑',
      quote: 'Paket sultan kuota monster tanpa takut limit!',
    },
    '711proxy-5gb': {
      name: 'Chibi Bot · Dynamic Runner',
      avatar: '🤖',
      quote: 'Ganti IP otomatis setiap request dengan miliaran pool!',
    },
    '711proxy-20gb': {
      name: 'Aoi Ninja · Traffic Master',
      avatar: '⚡',
      quote: '20 GB lancar jaya untuk automasi medsos & ads verify.',
    },
    'isp-dedicated-indo-1': {
      name: 'Garuda Shield · Indo ISP',
      avatar: '🦅',
      quote: 'IP asli Telkom/Biznet, 0% fraud score dijamin tembus.',
    },
    'mobile-4g-indo-rotasi': {
      name: 'LTE Ronin · Real Modem',
      avatar: '📱',
      quote: 'SIM card asli berotasi, mustahil kena suspend akun!',
    },
  };

  const persona = agentPersonas[pkg.id] || {
    name: 'Cyber Phantom',
    avatar: '👾',
    quote: 'Protokol SOCKS5 kecepatan tinggi aktif 24/7.',
  };

  return (
    <div
      className={`relative rounded-3xl border-2 transition-all duration-300 hover:shadow-2xl flex flex-col justify-between overflow-hidden ${
        isLightTheme
          ? 'bg-white border-orange-200 text-ryusan-dark shadow-orange-500/5'
          : 'bg-[#0f1e36] border-orange-500/30 text-white'
      }`}
    >
      {/* Top Anime Character Strip */}
      <div className="p-5 pb-3 bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-transparent border-b border-orange-500/20 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl">{persona.avatar}</span>
          <div>
            <strong className="text-xs text-ryusan-orange font-bold uppercase tracking-wider block">
              {persona.name}
            </strong>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              "{persona.quote}"
            </span>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-6 space-y-4">
        <div>
          <span className="text-[10px] font-mono text-cyan-500 font-bold uppercase tracking-wider">
            {pkg.providerName}
          </span>
          <h3 className="text-lg font-extrabold">{pkg.name}</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">{pkg.type}</span>
        </div>

        {/* Feature Tags */}
        <div className="flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-orange-500/15 text-ryusan-orange">
            {pkg.ipPoolSize}
          </span>
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/15 text-ryusan-blue dark:text-cyan-300">
            SOCKS5 / HTTPS
          </span>
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-500">
            Non-Expiring
          </span>
        </div>

        <p className={`text-xs leading-relaxed ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
          {pkg.features[0]}
        </p>
      </div>

      {/* Bottom Pricing & Order */}
      <div className="p-6 pt-3 border-t border-black/5 dark:border-white/10 space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400">Harga Spesial:</span>
          <strong className="text-2xl font-extrabold text-ryusan-orange font-mono">
            {formattedPrice}
          </strong>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={() => onOrder(pkg)}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-ryusan-orange to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-orange-500/25 flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.01]"
          >
            <span>Kirim Kode Agen Sekarang</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 5. MODEL 5: COMPACT MARKETPLACE GRID (2-KOLOM MOBILE OPTIMIZED)
// =============================================================================
export const ProxyCompactEcomCard: React.FC<ProxyCardProps> = ({
  pkg,
  currency,
  onOrder,
  showOrderButton = true,
  isLightTheme,
}) => {
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${pkg.priceIdr.toLocaleString('id-ID')}`
      : `$ ${pkg.priceUsd.toFixed(2)}`;

  return (
    <div
      className={`rounded-2xl border transition-all duration-200 hover:shadow-lg flex flex-col justify-between overflow-hidden p-4 sm:p-5 ${
        isLightTheme
          ? 'bg-white border-slate-200 text-ryusan-dark'
          : 'bg-[#0f2341] border-white/10 text-white'
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md text-white bg-gradient-to-r ${pkg.providerBadgeColor}`}
          >
            {pkg.providerLogoText}
          </span>
          <div className="flex items-center text-amber-500 text-xs font-bold gap-0.5">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            <span>{pkg.rating}</span>
          </div>
        </div>

        <div>
          <h3 className="font-bold text-sm line-clamp-1">{pkg.name}</h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
            {pkg.ipPoolSize} · {pkg.validity.split('(')[0]}
          </span>
        </div>

        <div className="text-[11px] font-mono text-emerald-500 font-bold flex items-center gap-1">
          <Zap className="w-3 h-3" />
          <span>Auto-Kirim &lt; 10s</span>
        </div>
      </div>

      <div className="pt-3 border-t border-black/5 dark:border-white/10 mt-3 space-y-2">
        <div className="flex items-baseline justify-between">
          <strong className="text-base sm:text-lg font-extrabold text-ryusan-orange font-mono">
            {formattedPrice}
          </strong>
          <span className="text-[10px] text-slate-400 font-mono">{pkg.soldCount} Terjual</span>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={() => onOrder(pkg)}
            className="w-full py-2 rounded-xl bg-ryusan-orange text-white font-bold text-xs hover:bg-orange-600 transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-sm"
          >
            <span>Beli</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 6. MODEL 6: TECHNICAL SPEC LEDGER & MATRIX
// =============================================================================
export const ProxyEnterpriseLedgerCard: React.FC<ProxyCardProps> = ({
  pkg,
  currency,
  onOrder,
  showOrderButton = true,
  isLightTheme,
}) => {
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${pkg.priceIdr.toLocaleString('id-ID')}`
      : `$ ${pkg.priceUsd.toFixed(2)}`;

  return (
    <div
      className={`rounded-3xl border transition-all duration-300 hover:shadow-xl flex flex-col justify-between overflow-hidden p-6 ${
        isLightTheme
          ? 'bg-slate-50 border-slate-200 text-ryusan-dark'
          : 'bg-[#0d1e38] border-white/10 text-white'
      }`}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-black/5 dark:border-white/10">
          <div>
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block">
              ENTERPRISE_ASSET // {pkg.providerLogoText}
            </span>
            <h3 className="text-base font-extrabold">{pkg.name}</h3>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-500 px-2.5 py-1 rounded-lg bg-emerald-500/10">
            SLA 99.9%
          </span>
        </div>

        {/* Spec Ledger Table */}
        <div className="space-y-2 text-xs font-mono">
          <div className="flex justify-between py-1 border-b border-black/5 dark:border-white/5">
            <span className="text-slate-400">Total IP Pool:</span>
            <strong className="text-emerald-500">{pkg.ipPoolSize}</strong>
          </div>
          <div className="flex justify-between py-1 border-b border-black/5 dark:border-white/5">
            <span className="text-slate-400">Protocol Support:</span>
            <strong>{pkg.protocol}</strong>
          </div>
          <div className="flex justify-between py-1 border-b border-black/5 dark:border-white/5">
            <span className="text-slate-400">Delivery SLA:</span>
            <strong className="text-cyan-400">{pkg.deliveryMethod}</strong>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-400">Targetting Region:</span>
            <strong className="truncate max-w-[180px]">{pkg.locations}</strong>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-black/5 dark:border-white/10 mt-4 space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400 font-mono">Total Invoice:</span>
          <strong className="text-xl font-extrabold text-ryusan-blue dark:text-cyan-300 font-mono">
            {formattedPrice}
          </strong>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={() => onOrder(pkg)}
            className="w-full py-2.5 rounded-xl bg-ryusan-blue text-white font-bold text-xs hover:bg-ryusan-blue-dark transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <span>Proses Order Enterprise</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 7. MODEL 7: SPLIT DUAL-TONE BRAND SHOWCASE
// =============================================================================
export const ProxySplitDualToneCard: React.FC<ProxyCardProps> = ({
  pkg,
  currency,
  onOrder,
  showOrderButton = true,
  isLightTheme,
}) => {
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${pkg.priceIdr.toLocaleString('id-ID')}`
      : `$ ${pkg.priceUsd.toFixed(2)}`;

  return (
    <div
      className={`rounded-3xl border transition-all duration-300 hover:shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 ${
        isLightTheme
          ? 'bg-white border-slate-200 text-ryusan-dark'
          : 'bg-[#0f2341] border-white/10 text-white'
      }`}
    >
      {/* Left Dual-Tone Brand Header (5 Cols) */}
      <div
        className={`md:col-span-5 p-6 flex flex-col justify-between text-white bg-gradient-to-br ${pkg.providerBadgeColor}`}
      >
        <div className="space-y-3">
          <span className="text-xs font-mono font-bold bg-white/20 px-2.5 py-1 rounded-lg backdrop-blur-sm inline-block">
            {pkg.providerLogoText}
          </span>
          <h3 className="text-xl font-extrabold leading-snug">{pkg.name}</h3>
          <span className="text-xs text-white/80 block">{pkg.type}</span>
        </div>

        <div className="pt-4 border-t border-white/20">
          <span className="text-[10px] uppercase font-mono text-white/70 block">
            Alokasi Kuota
          </span>
          <strong className="text-xl font-mono font-extrabold text-white">
            {pkg.ipPoolSize}
          </strong>
        </div>
      </div>

      {/* Right Feature & Order Panel (7 Cols) */}
      <div className="md:col-span-7 p-6 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-emerald-500 font-bold">
            <span>{pkg.deliveryMethod}</span>
            <span>{pkg.validity.split('(')[0]}</span>
          </div>

          <ul className="space-y-1.5 text-xs">
            {pkg.features.slice(0, 3).map((f, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span className={isLightTheme ? 'text-slate-600' : 'text-slate-300'}>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-3 border-t border-black/5 dark:border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 block font-mono">Harga Resmi:</span>
            <strong className="text-xl font-extrabold text-ryusan-orange font-mono">
              {formattedPrice}
            </strong>
          </div>

          {showOrderButton && (
            <button
              type="button"
              onClick={() => onOrder(pkg)}
              className="px-5 py-2.5 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-xs shadow-md transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <span>Beli</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
