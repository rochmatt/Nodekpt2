import React, { useState } from 'react';
import {
  Cpu,
  Server,
  Globe,
  ShieldCheck,
  Zap,
  Check,
  X,
  ArrowRight,
  Terminal,
  Activity,
  Star,
  BadgeCheck,
  HelpCircle,
  ChevronDown,
  Copy,
  Sparkles,
  Layers,
  HardDrive,
  RefreshCw,
  Power,
  Monitor,
  Gift,
  Users,
  MessageSquare,
  CreditCard,
  Clock,
  Sliders,
  Award,
  Send,
  ExternalLink,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { Product, PRODUCTS_DATA } from '../data/products';

export type BelowCatalogDesignMode =
  | 'all_combined'
  | 'calculator_compare'
  | 'network_benchmark'
  | 'os_control_panel'
  | 'social_proof_wall'
  | 'faq_sla_guarantee'
  | 'promo_affiliate_cta';

export type FooterDesignMode =
  | 'enterprise_mega'
  | 'cyber_bento_footer'
  | 'floating_island_footer'
  | 'anime_mascot_footer'
  | 'minimal_trust_footer'
  | 'classic_original';

export const BELOW_CATALOG_MODES: {
  id: BelowCatalogDesignMode;
  name: string;
  badge: string;
  desc: string;
}[] = [
  {
    id: 'all_combined',
    name: 'Tampilkan Semua Konten Bawah (Lengkap)',
    badge: 'Full Landing Page',
    desc: 'Menampilkan seluruh rangkaian seksi di bawah kartu produk secara berurutan sampai ke bagian footer.',
  },
  {
    id: 'calculator_compare',
    name: '1. Kalkulator Server & Tabel Vs Kompetitor',
    badge: 'Interaktif & Konversi',
    desc: 'Simulasi rekomendasi spesifikasi sesuai kebutuhan + tabel perbandingan head-to-head NodeKPT vs provider lain.',
  },
  {
    id: 'network_benchmark',
    name: '2. Looking Glass, Ping & NVMe Benchmark',
    badge: 'Teknis & Datacenter',
    desc: 'Tes ping interaktif ke 5 lokasi datacenter, grafik kecepatan NVMe Gen4 7.400 MB/s, dan peering jaringan.',
  },
  {
    id: 'os_control_panel',
    name: '3. Katalog 1-Click OS & Preview Panel Kontrol',
    badge: 'Demo Fitur Panel',
    desc: 'Pilihan 16+ template OS/Aplikasi (Windows RDP, Ubuntu, Docker) dan simulasi tombol panel kontrol instan.',
  },
  {
    id: 'social_proof_wall',
    name: '4. Wall of Love (Review) & Live Order Feed',
    badge: 'Kepercayaan Pembeli',
    desc: 'Ulasan pembeli terverifikasi dengan nomor invoice asli, filter kategori, dan feed aktivasi server real-time.',
  },
  {
    id: 'faq_sla_guarantee',
    name: '5. Pusat FAQ Interaktif & Sertifikat Garansi SLA',
    badge: 'Edukasi & Jaminan',
    desc: 'Tanya-jawab lengkap dengan filter kategori serta rincian jaminan uptime 99.9% & penggantian IP gratis.',
  },
  {
    id: 'promo_affiliate_cta',
    name: '6. Paket Bundling, Kalkulator Afiliasi & Banner Penutup',
    badge: 'Promo & Kemitraan',
    desc: 'Paket bundling hemat VPS + Proxy, simulasi komisi afiliasi hingga Rp 15 Juta/bln, dan CTA penutup.',
  },
];

export const FOOTER_DESIGN_MODES: {
  id: FooterDesignMode;
  name: string;
  badge: string;
}[] = [
  {
    id: 'enterprise_mega',
    name: 'Model 1: Enterprise Mega Footer + Metode Pembayaran',
    badge: 'Rekomendasi Utama',
  },
  {
    id: 'cyber_bento_footer',
    name: 'Model 2: Cyber-Tech Bento Footer + Live Status Server',
    badge: 'Modern Tech',
  },
  {
    id: 'floating_island_footer',
    name: 'Model 3: Floating Island Gradient Footer (Ryusan Style)',
    badge: 'Clean & Elegan',
  },
  {
    id: 'anime_mascot_footer',
    name: 'Model 4: Anime / 2.5D Mascot Interactive Footer',
    badge: 'Visual & Kupon',
  },
  {
    id: 'minimal_trust_footer',
    name: 'Model 5: Minimalist Architectural & SLA Credentials',
    badge: 'Ringkas Profesional',
  },
  {
    id: 'classic_original',
    name: 'Model 6: Footer Klasik Awal (Opsi Lama Tetap Ada)',
    badge: 'Original',
  },
];

interface BelowCatalogShowcaseProps {
  isLightTheme: boolean;
  onOrderProduct: (product: Product) => void;
  onNavigateTab: (tab: string) => void;
  onFilterCategory: (category: string) => void;
}

export const BelowCatalogContentShowcase: React.FC<BelowCatalogShowcaseProps> = ({
  isLightTheme,
  onOrderProduct,
  onNavigateTab,
  onFilterCategory,
}) => {
  const [activeMode, setActiveMode] = useState<BelowCatalogDesignMode>('all_combined');

  // --- State for Section 1: Server Calculator ---
  const [workloadType, setWorkloadType] = useState<
    'bot_rdp' | 'forex' | 'web_saas' | 'game_server' | 'proxy_scraper'
  >('bot_rdp');
  const [instanceScale, setInstanceScale] = useState<number>(2); // 1 = Starter, 2 = Pro, 3 = Enterprise

  // --- State for Section 2: Datacenter Looking Glass ---
  const [selectedDc, setSelectedDc] = useState<'id' | 'sg' | 'us' | 'nl' | 'jp'>('id');
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [copiedIp, setCopiedIp] = useState<boolean>(false);

  // --- State for Section 3: 1-Click OS & Control Panel ---
  const [osTab, setOsTab] = useState<'windows' | 'linux' | 'apps'>('windows');
  const [selectedOs, setSelectedOs] = useState<string>('Windows Server 2022 Datacenter');
  const [panelActionStatus, setPanelActionStatus] = useState<string>(
    'Status Node: RUNNING (Uptime 42 Hari 18 Jam)'
  );

  // --- State for Section 4: Reviews Filter ---
  const [reviewCategory, setReviewCategory] = useState<'all' | 'rdp' | 'vps' | 'proxy'>('all');

  // --- State for Section 5: FAQ Accordion ---
  const [faqCategory, setFaqCategory] = useState<'all' | 'order' | 'tech' | 'billing'>('all');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // --- State for Section 6: Affiliate Slider & Promo Copy ---
  const [referralCount, setReferralCount] = useState<number>(25);
  const [copiedPromoCode, setCopiedPromoCode] = useState<boolean>(false);

  // Workload recommendation mapping
  const WORKLOAD_CONFIG = {
    bot_rdp: {
      label: 'Bot Automasi / Emulator / Browser Multi-Login',
      icon: Monitor,
      desc: 'Butuh CPU single-thread kencang, RAM lega, dan akses Administrator Windows RDP 24/7.',
      recommendedIdx: instanceScale === 1 ? 0 : instanceScale === 2 ? 1 : 3,
      estInstances: instanceScale === 1 ? '3–5 Bot Tab' : instanceScale === 2 ? '10–18 Bot Tab' : '35+ Bot / Emulator',
    },
    forex: {
      label: 'Forex EA MT4 / MT5 Non-Stop 24/7',
      icon: Activity,
      desc: 'Prioritas latensi ultra-rendah (<2ms ke broker) dan jaminan uptime 99.99% tanpa restart.',
      recommendedIdx: instanceScale === 1 ? 0 : 1,
      estInstances: instanceScale === 1 ? '2–4 Terminal MT4/5' : instanceScale === 2 ? '6–10 Terminal MT4/5' : '20+ Terminal Dedicated',
    },
    web_saas: {
      label: 'Website Produksi, API Backend & Database',
      icon: Server,
      desc: 'NVMe Gen4 IOPS tinggi dengan bandwidth hingga 10 Gbps untuk trafik pengunjung padat.',
      recommendedIdx: instanceScale === 1 ? 0 : instanceScale === 2 ? 1 : 2,
      estInstances: instanceScale === 1 ? 'Hingga 50.000 Visit/bln' : instanceScale === 2 ? 'Hingga 250.000 Visit/bln' : '1 Juta+ Request/hari',
    },
    game_server: {
      label: 'Game Server (FiveM, Minecraft, Rust, Roblox)',
      icon: Zap,
      desc: 'Dilengkapi proteksi Anti-DDoS 1.2 Tbps L3/L4/L7 otomatis dan prosesor frekuensi tinggi.',
      recommendedIdx: instanceScale === 3 ? 2 : 1,
      estInstances: instanceScale === 1 ? '20–40 Slot Pemain' : instanceScale === 2 ? '64–120 Slot Pemain' : '250+ Slot Dedicated',
    },
    proxy_scraper: {
      label: 'Multi-Account Management & Data Scraping',
      icon: Globe,
      desc: 'Kombinasi Cloud RDP dengan IP Residential ISP murni anti-detect & bebas captcha.',
      recommendedIdx: 4,
      estInstances: instanceScale === 1 ? '10 Akun / IP Bersih' : instanceScale === 2 ? '50 Akun / Rotasi IP' : '200+ Akun Skala Agensi',
    },
  };

  const currentWorkload = WORKLOAD_CONFIG[workloadType];
  const recommendedProduct =
    PRODUCTS_DATA[currentWorkload.recommendedIdx] || PRODUCTS_DATA[0];

  // Datacenter Looking Glass Data
  const DATACENTERS = {
    id: {
      code: 'id',
      name: 'Jakarta (Cyber 1 / OpenIXP)',
      flag: '🇮🇩',
      testIp: '103.178.152.10',
      ping: '4 ms',
      isp: 'NodeKPT Nusantara Core AS149882',
      peering: 'OpenIXP, IIX-APJII, Telkom, Biznet, Cloudflare',
      nvmeRead: '7.420 MB/s',
      nvmeWrite: '6.850 MB/s',
      uptime: '99.99%',
    },
    sg: {
      code: 'sg',
      name: 'Singapore (Equinix SG1)',
      flag: '🇸🇬',
      testIp: '45.118.133.24',
      ping: '12 ms',
      isp: 'Equinix APAC Backbone Tier-4',
      peering: 'SGIX, Equinix IX, NTT, Singtel, Google Cloud',
      nvmeRead: '7.380 MB/s',
      nvmeWrite: '6.790 MB/s',
      uptime: '99.99%',
    },
    us: {
      code: 'us',
      name: 'Los Angeles (CoreSite LA1)',
      flag: '🇺🇸',
      testIp: '198.55.111.88',
      ping: '148 ms',
      isp: 'CoreSite Any2Exchange US-West',
      peering: 'Any2West, Hurricane Electric, Cogent, GTT',
      nvmeRead: '7.150 MB/s',
      nvmeWrite: '6.500 MB/s',
      uptime: '99.98%',
    },
    nl: {
      code: 'nl',
      name: 'Amsterdam (AMS-IX Europe)',
      flag: '🇳🇱',
      testIp: '185.209.176.41',
      ping: '162 ms',
      isp: 'Digital Realty AMS17 EU',
      peering: 'AMS-IX, DE-CIX, Telia Carrier, Voxility Anti-DDoS',
      nvmeRead: '7.290 MB/s',
      nvmeWrite: '6.640 MB/s',
      uptime: '99.99%',
    },
    jp: {
      code: 'jp',
      name: 'Tokyo (Equinix TY2)',
      flag: '🇯🇵',
      testIp: '103.214.168.19',
      ping: '68 ms',
      isp: 'Equinix Tokyo Metro Core',
      peering: 'JPIX, JPNAP, IIJ, NTT Global, SoftBank',
      nvmeRead: '7.450 MB/s',
      nvmeWrite: '6.910 MB/s',
      uptime: '100%',
    },
  };

  const activeDc = DATACENTERS[selectedDc];

  const showSection = (sectionId: BelowCatalogDesignMode) =>
    activeMode === 'all_combined' || activeMode === sectionId;

  return (
    <div className="space-y-12 pt-8">
      {/* =====================================================================
          CONTROL PANEL: PILIHAN DESAIN KONTEN DI BAWAH KARTU PRODUK
      ===================================================================== */}
      <div
        className={`p-5 sm:p-6 rounded-3xl border shadow-sm transition-colors ${
          isLightTheme
            ? 'bg-white border-blue-200/80 text-ryusan-dark'
            : 'bg-[#0f2341] border-white/10 text-white'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-200/60 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-ryusan-orange uppercase tracking-wider">
              <Layers className="w-4 h-4" />
              <span>Eksplorasi Desain Konten di Bawah Kartu Produk (6 Konsep + Mode Gabungan)</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold mt-1">
              Pilih Tata Letak Seksi Pendukung Katalog hingga Sebelum Footer
            </h3>
            <p className={`text-xs mt-0.5 ${isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'}`}>
              Seluruh seksi yang sudah ada sebelumnya tetap dipertahankan. Anda dapat menampilkan semua konsep sekaligus atau memilih salah satu fokus di bawah ini:
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono px-3 py-1.5 rounded-xl bg-ryusan-blue/10 text-ryusan-blue dark:text-cyan-300 font-bold">
              Mode Aktif: {BELOW_CATALOG_MODES.find((m) => m.id === activeMode)?.badge}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-4">
          {BELOW_CATALOG_MODES.map((mode) => {
            const isActive = activeMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setActiveMode(mode.id)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isActive
                    ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-md shadow-ryusan-blue/20'
                    : isLightTheme
                    ? 'bg-slate-50/80 hover:bg-white border-slate-200/90 text-ryusan-dark'
                    : 'bg-[#0a1628]/80 hover:bg-white/5 border-white/10 text-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                        isActive ? 'text-amber-300' : 'text-ryusan-orange'
                      }`}
                    >
                      {mode.badge}
                    </span>
                    {isActive && <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                  </div>
                  <div className="text-xs font-bold leading-snug">{mode.name}</div>
                </div>
                <p
                  className={`text-[11px] mt-1.5 line-clamp-2 leading-relaxed ${
                    isActive ? 'text-blue-100' : isLightTheme ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {mode.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          KONSEP 1: KALKULATOR REKOMENDASI SERVER & TABEL PERBANDINGAN KOMPETITOR
      ===================================================================== */}
      {showSection('calculator_compare') && (
        <section
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-colors ${
            isLightTheme
              ? 'bg-white border-gray-200/80 text-ryusan-dark'
              : 'bg-[#0f2341] border-white/10 text-white'
          }`}
        >
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 Cols: Interactive Workload Configurator */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="text-xs font-bold text-ryusan-blue uppercase tracking-wider mb-1">
                  01. Asisten Pemilihan Spesifikasi
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Bingung Pilih Paket? Hitung Kebutuhan Server Anda
                </h2>
                <p className={`text-sm mt-1 ${isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'}`}>
                  Pilih jenis penggunaan dan skala beban kerja Anda untuk melihat rekomendasi spesifikasi paling efisien.
                </p>
              </div>

              {/* Step 1: Select Workload */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                  Langkah 1 — Pilih Tujuan Penggunaan Utama:
                </label>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {(
                    Object.keys(WORKLOAD_CONFIG) as Array<keyof typeof WORKLOAD_CONFIG>
                  ).map((key) => {
                    const item = WORKLOAD_CONFIG[key];
                    const IconComp = item.icon;
                    const active = workloadType === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setWorkloadType(key)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                          active
                            ? 'bg-ryusan-blue/10 border-ryusan-blue text-ryusan-blue dark:text-white'
                            : isLightTheme
                            ? 'bg-slate-50 hover:bg-white border-slate-200 text-slate-700'
                            : 'bg-[#0a1628] hover:bg-white/5 border-white/10 text-slate-300'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-ryusan-blue text-white'
                              : 'bg-ryusan-blue/10 text-ryusan-blue'
                          }`}
                        >
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-snug">{item.label}</div>
                          <div className="text-[11px] opacity-75 line-clamp-1 mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Select Scale */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Langkah 2 — Skala Beban Kerja / Jumlah Instance:
                  </label>
                  <span className="text-xs font-extrabold text-ryusan-orange">
                    Kapasitas: {currentWorkload.estInstances}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { level: 1, title: 'Personal / Starter', sub: 'Beban Ringan–Menengah' },
                    { level: 2, title: 'Pro / Multi-Tasking', sub: 'Paling Banyak Dipilih' },
                    { level: 3, title: 'Enterprise / Heavy', sub: 'Performa Maksimal 100%' },
                  ].map((sc) => (
                    <button
                      key={sc.level}
                      type="button"
                      onClick={() => setInstanceScale(sc.level)}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        instanceScale === sc.level
                          ? 'bg-ryusan-orange text-white border-ryusan-orange shadow-md shadow-orange-500/20'
                          : isLightTheme
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                          : 'bg-[#0a1628] border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="text-xs font-bold">{sc.title}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          instanceScale === sc.level ? 'text-orange-100' : 'text-slate-400'
                        }`}
                      >
                        {sc.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recommendation Result Card */}
              <div
                className={`p-5 rounded-2xl border-2 transition-all ${
                  isLightTheme
                    ? 'bg-gradient-to-br from-blue-50/80 via-white to-emerald-50/40 border-ryusan-blue/30'
                    : 'bg-gradient-to-br from-[#0a1930] to-[#0d223f] border-ryusan-blue/40'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <BadgeCheck className="w-4 h-4" />
                      <span>Rekomendasi Terbaik untuk {currentWorkload.estInstances}</span>
                    </div>
                    <h4 className="text-xl font-extrabold">{recommendedProduct.name}</h4>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-500 dark:text-slate-300">
                      <span>{recommendedProduct.specs.cpu}</span>
                      <span>·</span>
                      <span>{recommendedProduct.specs.ram}</span>
                      <span>·</span>
                      <span>{recommendedProduct.specs.storage}</span>
                      <span>·</span>
                      <span>{recommendedProduct.location.flag} {recommendedProduct.location.city}</span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200/60 dark:border-white/10">
                    <div className="text-left sm:text-right">
                      <div className="text-[11px] text-slate-400 line-through font-mono">
                        Rp {(recommendedProduct.pricing.strikeMonthlyIdr || 350000).toLocaleString('id-ID')}
                      </div>
                      <div className="text-xl font-black text-ryusan-blue dark:text-cyan-300">
                        Rp {recommendedProduct.pricing.monthlyIdr.toLocaleString('id-ID')}
                        <span className="text-xs font-normal text-slate-400">/bln</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOrderProduct(recommendedProduct)}
                      className="px-4 py-2.5 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-ryusan-blue/25 cursor-pointer"
                    >
                      <span>Pesan Paket Ini</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Head-to-Head Comparison Matrix */}
            <div
              className={`lg:col-span-5 p-5 sm:p-6 rounded-2xl border ${
                isLightTheme
                  ? 'bg-slate-50/70 border-slate-200/90'
                  : 'bg-[#0a1628] border-white/10'
              }`}
            >
              <div className="mb-4">
                <div className="text-xs font-bold text-ryusan-orange uppercase tracking-wider">
                  Perbandingan Transparan
                </div>
                <h3 className="text-lg font-extrabold mt-0.5">
                  NodeKPT vs Cloud Global & Reseller Biasa
                </h3>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    feature: 'Waktu Aktivasi Server',
                    nodekpt: 'Instan < 45 Detik',
                    others: 'Manual 1–24 Jam',
                  },
                  {
                    feature: 'Metode Pembayaran Lokal',
                    nodekpt: 'QRIS, VA Bank, E-Wallet',
                    others: 'Wajib Kartu Kredit / PayPal',
                  },
                  {
                    feature: 'Media Penyimpanan Utama',
                    nodekpt: '100% Enterprise NVMe Gen4',
                    others: 'Rata-rata SSD SATA Biasa',
                  },
                  {
                    feature: 'Proteksi Anti-DDoS',
                    nodekpt: 'Gratis 1.2 Tbps Always-On',
                    others: 'Berbayar Tambahan ($20+/bln)',
                  },
                  {
                    feature: 'Akses Full Root / Admin RDP',
                    nodekpt: 'Penuh + VNC Emergency Console',
                    others: 'Terbatas / Tanpa Panel',
                  },
                  {
                    feature: 'Garansi Penggantian IP Bermasalah',
                    nodekpt: 'Gratis Tukar IP Baru (Guard SLA)',
                    others: 'Tidak Ada Garansi IP',
                  },
                ].map((row, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      isLightTheme
                        ? 'bg-white border-slate-200/70'
                        : 'bg-[#0f2341]/70 border-white/5'
                    }`}
                  >
                    <div className="font-semibold text-slate-600 dark:text-slate-300">
                      {row.feature}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-1">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>{row.nodekpt}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center justify-end gap-1 mt-0.5">
                        <X className="w-3 h-3 text-rose-400" />
                        <span>Lainnya: {row.others}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          KONSEP 2: DATACENTER LOOKING GLASS, PING TESTER & NVME BENCHMARK
      ===================================================================== */}
      {showSection('network_benchmark') && (
        <section
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-colors ${
            isLightTheme
              ? 'bg-gradient-to-br from-[#0b1d36] via-[#0e2442] to-[#081528] text-white border-blue-900/40'
              : 'bg-gradient-to-br from-[#081324] via-[#0d1f3a] to-[#060f1d] text-white border-white/10'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider mb-1">
                02. Network Looking Glass & Hardware Benchmark
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                Uji Latensi Datacenter & Performa Disk NVMe Gen4
              </h2>
              <p className="text-sm text-slate-300 mt-1 max-w-2xl">
                Pilih lokasi server di bawah ini untuk menguji latensi jaringan secara langsung, menyalin Test IP, dan melihat hasil benchmark baca/tulis penyimpanan kami.
              </p>
            </div>

            {/* Region Selector Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 bg-white/5 p-1.5 rounded-2xl border border-white/10">
              {(Object.keys(DATACENTERS) as Array<keyof typeof DATACENTERS>).map((dcKey) => {
                const dc = DATACENTERS[dcKey];
                const active = selectedDc === dcKey;
                return (
                  <button
                    key={dcKey}
                    type="button"
                    onClick={() => {
                      setSelectedDc(dcKey);
                      setIsPinging(true);
                      setTimeout(() => setIsPinging(false), 450);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-ryusan-blue text-white shadow-md'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>{dc.flag}</span>
                    <span>{dc.code.toUpperCase()}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left 6 Cols: Interactive Looking Glass Console */}
            <div className="lg:col-span-6 p-6 rounded-2xl bg-[#060e1a]/90 border border-white/10 font-mono space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-xs text-cyan-300 font-bold">
                  <Terminal className="w-4 h-4" />
                  <span>Looking Glass — {activeDc.flag} {activeDc.name}</span>
                </div>
                <span className="text-[11px] text-emerald-400">● BGP ROUTING ONLINE</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                  <div className="text-slate-400 text-[10px]">TEST IPv4 ADDRESS</div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-white">{activeDc.testIp}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(activeDc.testIp);
                        setCopiedIp(true);
                        setTimeout(() => setCopiedIp(false), 1800);
                      }}
                      className="text-[10px] text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedIp ? 'Tersalin!' : 'Salin IP'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                  <div className="text-slate-400 text-[10px]">RATA-RATA LATENSI PING</div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-lg font-extrabold text-emerald-400">
                      {isPinging ? 'Mengukur...' : activeDc.ping}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPinging(true);
                        setTimeout(() => setIsPinging(false), 500);
                      }}
                      className="text-[10px] text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isPinging ? 'animate-spin' : ''}`} />
                      <span>Tes Ulang</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-black/50 border border-white/5 text-[11px] text-slate-300 space-y-1.5">
                <div className="text-slate-500">
                  $ mtr --report {activeDc.testIp} ({activeDc.isp})
                </div>
                <div>
                  1. core-edge-01.nodekpt.net — <span className="text-emerald-400">0.0% Loss</span> · Avg {activeDc.ping}
                </div>
                <div>
                  2. Direct Peering: <span className="text-cyan-300">{activeDc.peering}</span>
                </div>
                <div>
                  3. SLA Uptime 90 Hari Terakhir: <span className="text-emerald-400 font-bold">{activeDc.uptime}</span>
                </div>
              </div>
            </div>

            {/* Right 6 Cols: NVMe Gen4 & Uplink Speed Benchmark Bars */}
            <div className="lg:col-span-6 p-6 rounded-2xl bg-white/5 border border-white/10 flex flex-col justify-between space-y-5">
              <div>
                <h3 className="text-base font-bold text-white mb-1">
                  Perbandingan Kecepatan Disk I/O (FIO Benchmark)
                </h3>
                <p className="text-xs text-slate-300">
                  NodeKPT menggunakan Enterprise NVMe PCIe 4.0 RAID-10 yang hingga 14x lebih cepat dibandingkan SSD SATA standar.
                </p>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <div className="flex justify-between font-bold mb-1">
                    <span className="text-cyan-300">NodeKPT Enterprise NVMe Gen4</span>
                    <span className="font-mono text-emerald-400">{activeDc.nvmeRead}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-[96%] bg-gradient-to-r from-ryusan-blue via-cyan-400 to-emerald-400 rounded-full" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>VPS NVMe Gen3 Provider Lain</span>
                    <span className="font-mono">3.200 MB/s</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-[44%] bg-slate-500 rounded-full" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>VPS SSD SATA Standar</span>
                    <span className="font-mono">520 MB/s</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-[12%] bg-slate-600 rounded-full" />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-slate-300">
                  Ingin filter produk khusus lokasi <strong>{activeDc.name}</strong>?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    document.getElementById('katalog-produk')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-cyan-300 hover:text-white font-bold flex items-center gap-1 cursor-pointer"
                >
                  <span>Lihat Server {activeDc.code.toUpperCase()}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          KONSEP 3: KATALOG 1-CLICK OS & PREVIEW PANEL KONTROL INSTAN
      ===================================================================== */}
      {showSection('os_control_panel') && (
        <section
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-colors ${
            isLightTheme
              ? 'bg-white border-gray-200/80 text-ryusan-dark'
              : 'bg-[#0f2341] border-white/10 text-white'
          }`}
        >
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* Left 7 Cols: 16+ OS & 1-Click Application Templates */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <div className="text-xs font-bold text-ryusan-blue uppercase tracking-wider mb-1">
                  03. Sistem Operasi & 1-Click Apps
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Bebas Pilih OS Windows RDP, Linux, atau Aplikasi Siap Pakai
                </h2>
                <p className={`text-sm mt-1 ${isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'}`}>
                  Reinstall atau ganti OS kapan saja secara mandiri dari dashboard tanpa biaya tambahan.
                </p>
              </div>

              {/* Segmented OS Category Tabs */}
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#0a1628] border border-slate-200 dark:border-white/10 text-xs font-bold">
                {[
                  { id: 'windows', label: '🪟 Windows Server & RDP' },
                  { id: 'linux', label: '🐧 Distro Linux LTS' },
                  { id: 'apps', label: '⚡ 1-Click Panel & Bot Apps' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOsTab(tab.id as 'windows' | 'linux' | 'apps')}
                    className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                      osTab === tab.id
                        ? 'bg-ryusan-blue text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-ryusan-blue'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* OS Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(osTab === 'windows'
                  ? [
                      { name: 'Windows Server 2022 Datacenter', ver: '64-Bit · Lisensi Aktif', icon: '🪟' },
                      { name: 'Windows Server 2019 Standard', ver: 'Ringan & Stabil 24/7', icon: '🪟' },
                      { name: 'Windows 10 Pro Lite (RDP Bot)', ver: 'Optimal Emulator/Chrome', icon: '💻' },
                      { name: 'Windows 11 Pro Enterprise', ver: 'Support GUI Modern', icon: '✨' },
                      { name: 'Windows Server 2016 Lite', ver: 'Hemat RAM (Mulai 2GB)', icon: '⚡' },
                      { name: 'Custom ISO Windows Sendiri', ver: 'Mount via Virtual CD', icon: '💿' },
                    ]
                  : osTab === 'linux'
                  ? [
                      { name: 'Ubuntu 24.04 / 22.04 LTS', ver: 'Kernel Cloud-Init Cepat', icon: '🟠' },
                      { name: 'Debian 12 (Bookworm)', ver: 'Super Stabil & Ringan', icon: '🌀' },
                      { name: 'AlmaLinux 9 / Rocky 9', ver: 'RHEL Enterprise Ready', icon: '🛡️' },
                      { name: 'CentOS Stream 9', ver: 'Kompatibel cPanel/WHM', icon: '🔷' },
                      { name: 'Kali Linux Cloud GUI', ver: 'Pentest & Security Lab', icon: '🐉' },
                      { name: 'Mikrotik RouterOS CHR', ver: 'Tunneling & VPN Server', icon: '📡' },
                    ]
                  : [
                      { name: 'Docker CE + Portainer GUI', ver: 'Siap Deploy Container', icon: '🐳' },
                      { name: 'aaPanel / CyberPanel Web', ver: 'Hosting Website + SSL', icon: '🌐' },
                      { name: 'n8n Workflow Automation', ver: 'Self-Hosted AI & Webhook', icon: '⚙️' },
                      { name: 'WireGuard / OpenVPN Private', ver: 'Server VPN Pribadi', icon: '🔒' },
                      { name: 'Node.js + PM2 + Nginx Stack', ver: 'Production Bot & API', icon: '🟢' },
                      { name: 'MetaTrader 4/5 Pre-Installed', ver: 'Siap Trading Forex EA', icon: '📈' },
                    ]
                ).map((osItem) => {
                  const isSelected = selectedOs === osItem.name;
                  return (
                    <button
                      key={osItem.name}
                      type="button"
                      onClick={() => {
                        setSelectedOs(osItem.name);
                        setPanelActionStatus(`Template dipilih: ${osItem.name} (Siap Deploy < 45 dtk)`);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-ryusan-blue/10 border-ryusan-blue text-ryusan-blue dark:text-white'
                          : isLightTheme
                          ? 'bg-slate-50 hover:bg-white border-slate-200 text-slate-800'
                          : 'bg-[#0a1628] hover:bg-white/5 border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="text-xl mb-1.5">{osItem.icon}</div>
                      <div className="text-xs font-bold leading-snug line-clamp-1">{osItem.name}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{osItem.ver}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right 5 Cols: Interactive Cloud Control Panel Simulator */}
            <div className="lg:col-span-5 p-6 rounded-3xl bg-[#091526] text-white border border-white/10 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <span className="text-[10px] font-mono text-cyan-400 uppercase">
                    Simulasi Client Area NodeKPT
                  </span>
                  <h3 className="text-sm font-bold text-white">
                    Panel Kendali Mandiri 24/7
                  </h3>
                </div>
                <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  ACTIVE
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-400">OS Terpasang:</span>
                  <span className="text-cyan-300 font-bold truncate max-w-[200px]">{selectedOs}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">IPv4 Dedicated:</span>
                  <span className="text-white">103.178.152.88:3389</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Bebas Reinstall:</span>
                  <span className="text-emerald-400">Tak Terbatas (Gratis)</span>
                </div>
              </div>

              {/* Interactive Control Buttons */}
              <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() =>
                    setPanelActionStatus('⚡ Perintah Hard Reboot berhasil dikirim ke node!')
                  }
                  className="p-3 rounded-xl bg-white/10 hover:bg-ryusan-blue text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Power className="w-4 h-4 text-amber-300" />
                  <span>Restart / Reboot</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPanelActionStatus(`🔄 Memulai instalasi ulang otomatis: ${selectedOs}...`)
                  }
                  className="p-3 rounded-xl bg-white/10 hover:bg-ryusan-blue text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-cyan-300" />
                  <span>1-Click Reinstall</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPanelActionStatus('🖥️ Membuka HTML5 NoVNC Emergency Console di browser...')
                  }
                  className="p-3 rounded-xl bg-white/10 hover:bg-ryusan-blue text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Monitor className="w-4 h-4 text-emerald-300" />
                  <span>Buka Layar VNC</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOrderProduct(PRODUCTS_DATA[0])}
                  className="p-3 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Coba Deploy</span>
                </button>
              </div>

              <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-[11px] font-mono text-amber-300">
                {panelActionStatus}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          KONSEP 4: WALL OF LOVE (ULASAN PEMBELI TERVERIFIKASI) & LIVE FEED
      ===================================================================== */}
      {showSection('social_proof_wall') && (
        <section
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-colors ${
            isLightTheme
              ? 'bg-white border-gray-200/80 text-ryusan-dark'
              : 'bg-[#0f2341] border-white/10 text-white'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-xs font-bold text-ryusan-orange uppercase tracking-wider mb-1">
                04. Ulasan Pelanggan & Aktivitas Real-Time
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Dipercaya oleh 4.800+ Developer, Trader & Agensi Digital
              </h2>
              <p className={`text-sm mt-1 ${isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'}`}>
                Rating kepuasan rata-rata <strong>4.9 / 5.0</strong> dari ribuan transaksi otomatis di ekosistem NodeKPT.
              </p>
            </div>

            {/* Filter Reviews */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#0a1628] p-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold">
              {[
                { id: 'all', label: 'Semua Ulasan (4.9★)' },
                { id: 'rdp', label: 'Windows RDP & Bot' },
                { id: 'vps', label: 'Cloud VPS & Bare Metal' },
                { id: 'proxy', label: 'Proxy 9proxy & 711' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReviewCategory(tab.id as 'all' | 'rdp' | 'vps' | 'proxy')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    reviewCategory === tab.id
                      ? 'bg-ryusan-blue text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-ryusan-blue'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                name: 'Dimas Pratama',
                role: 'Automation & Airdrop Hunter',
                cat: 'rdp',
                invoice: 'INV-2026-9104',
                product: 'FlexsCloud RDP NVMe 8GB',
                comment:
                  'Sudah jalan 5 bulan non-stop buat 15 profil Chrome & bot automasi tanpa pernah mati mendadak. Begitu bayar pakai QRIS langsung muncul IP dan password RDP-nya kurang dari semenit.',
                duration: 'Berlangganan 5 Bulan',
              },
              {
                name: 'Kevin Wijaya',
                role: 'Full-Stack SaaS Engineer',
                cat: 'vps',
                invoice: 'INV-2026-8421',
                product: 'Ryzen 9 7950X Extreme VPS',
                comment:
                  'Kecepatan baca tulis NVMe Gen4 di NodeKPT benar-benar tembus 7.000 MB/s saat saya benchmark. Build Docker image dan query PostgreSQL jadi jauh lebih ngebut dibanding VPS lama saya.',
                duration: 'Berlangganan 1 Tahun',
              },
              {
                name: 'Nadia Putri',
                role: 'E-Commerce & Ads Specialist',
                cat: 'proxy',
                invoice: 'INV-2026-9388',
                product: '9Proxy Residential 400 IPs',
                comment:
                  'Beli kode share 9Proxy dan 711Proxy di sini paling praktis karena harganya lebih murah dari web resminya dan bisa langsung bayar pakai BCA/Dana tanpa ribet crypto.',
                duration: 'Repeat Order 8x',
              },
            ]
              .filter((r) => reviewCategory === 'all' || r.cat === reviewCategory)
              .map((rev, idx) => (
                <div
                  key={idx}
                  className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 ${
                    isLightTheme
                      ? 'bg-slate-50/70 border-slate-200/80'
                      : 'bg-[#0a1628] border-white/10'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5 text-yellow-400">
                        {[...Array(5)].map((_, s) => (
                          <Star key={s} className="w-4 h-4 fill-yellow-400" />
                        ))}
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">
                        {rev.invoice} · Terverifikasi
                      </span>
                    </div>

                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isLightTheme ? 'text-slate-700' : 'text-slate-200'
                      }`}
                    >
                      "{rev.comment}"
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1">
                        <span>{rev.name}</span>
                        <BadgeCheck className="w-3.5 h-3.5 text-ryusan-blue" />
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {rev.role} · {rev.duration}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-ryusan-blue dark:text-cyan-300 font-semibold">
                      {rev.product}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* =====================================================================
          KONSEP 5: PUSAT BANTUAN FAQ INTERAKTIF & SERTIFIKAT GARANSI SLA 99.9%
      ===================================================================== */}
      {showSection('faq_sla_guarantee') && (
        <section
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-colors ${
            isLightTheme
              ? 'bg-white border-gray-200/80 text-ryusan-dark'
              : 'bg-[#0f2341] border-white/10 text-white'
          }`}
        >
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left 5 Cols: SLA Guarantee & Support Card */}
            <div className="lg:col-span-5 space-y-5">
              <div>
                <div className="text-xs font-bold text-ryusan-blue uppercase tracking-wider mb-1">
                  05. Jaminan Layanan & Tanya Jawab
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Garansi Uptime 99.9% & Pertanyaan Umum (FAQ)
                </h2>
                <p className={`text-sm mt-1 ${isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'}`}>
                  Seluruh layanan dilindungi oleh kesepakatan tingkat layanan (Guard SLA) otomatis.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-gradient-to-br from-ryusan-blue to-ryusan-blue-dark text-white space-y-4 shadow-lg shadow-ryusan-blue/20">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6 text-amber-300" />
                  </div>
                  <span className="text-xs font-mono text-blue-100">
                    SERTIFIKAT GUARD SLA
                  </span>
                </div>

                <h3 className="text-xl font-extrabold">
                  Jaminan Uang Kembali & Ganti IP Gratis
                </h3>
                <p className="text-xs text-blue-100 leading-relaxed">
                  Apabila server yang Anda pesan gagal aktif atau IP awal bermasalah saat pertama kali diterima, tim NOC kami mengganti unit/IP baru secara instan tanpa biaya.
                </p>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15 text-xs">
                  <div>
                    <div className="text-blue-200 text-[10px]">RESPON TIKET & WA</div>
                    <div className="font-extrabold text-sm">&lt; 5 Menit (24/7)</div>
                  </div>
                  <div>
                    <div className="text-blue-200 text-[10px]">KOMPENSASI DOWNTIME</div>
                    <div className="font-extrabold text-sm">Kredit Saldo 10x Lipat</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Interactive FAQ Accordion */}
            <div className="lg:col-span-7 space-y-3">
              {[
                {
                  q: 'Berapa lama proses aktivasi VPS, RDP, dan kode Proxy setelah saya membayar?',
                  a: 'Sistem provisioning NodeKPT bekerja 100% otomatis 24 jam. Untuk Share Code Proxy (9proxy & 711Proxy) aktif dalam 5 detik setelah QRIS terverifikasi. Untuk Cloud VPS & Windows RDP selesai dideploy dalam 30–60 detik lengkap dengan detail IP & password di dashboard dan email.',
                },
                {
                  q: 'Apakah saya mendapatkan akses Full Administrator (RDP) dan Full Root (Linux)?',
                  a: 'Ya, 100% akses penuh. Anda mendapatkan kredensial Administrator untuk Windows Server/RDP dan akses root penuh untuk Linux, ditambah akses HTML5 VNC Console darurat langsung dari browser.',
                },
                {
                  q: 'Apakah perpanjangan bulan berikutnya menggunakan harga yang sama & IP tetap sama?',
                  a: 'Benar! IPv4 yang Anda dapatkan bersifat statis (tetap sama selama masa sewa diperpanjang) dan kode promo berulang yang Anda klaim berlaku sesuai siklus tagihan yang dipilih.',
                },
                {
                  q: 'Apakah diperbolehkan untuk menjalankan Bot, Emulator Android, atau Trading Forex 24 Jam?',
                  a: 'Sangat diperbolehkan. Infrastruktur kami memang dioptimalkan untuk beban kerja 24/7 non-stop seperti MetaTrader 4/5, browser automation, Docker container, maupun server produksi.',
                },
                {
                  q: 'Bagaimana jika saya ingin upgrade RAM atau CPU di tengah masa berlangganan?',
                  a: 'Anda dapat melakukan upgrade spesifikasi kapan saja melalui menu Client Area hanya dengan membayar selisih harga prorata tanpa kehilangan data yang sudah ada di dalam server.',
                },
              ].map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border transition-all ${
                      isLightTheme
                        ? isOpen
                          ? 'bg-blue-50/40 border-ryusan-blue/40'
                          : 'bg-slate-50/70 border-slate-200/80'
                        : isOpen
                        ? 'bg-[#0a1930] border-ryusan-blue/50'
                        : 'bg-[#0a1628] border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <span className="text-sm font-bold leading-snug">{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-ryusan-blue' : 'text-slate-400'
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div
                        className={`px-4 sm:px-5 pb-4 sm:pb-5 text-xs sm:text-sm leading-relaxed border-t pt-3 ${
                          isLightTheme
                            ? 'text-slate-600 border-slate-200/60'
                            : 'text-slate-300 border-white/10'
                        }`}
                      >
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          KONSEP 6: PAKET BUNDLING HEMAT, KALKULATOR AFILIASI & PRE-FOOTER CTA
      ===================================================================== */}
      {showSection('promo_affiliate_cta') && (
        <section className="space-y-8">
          {/* Row A: Paket Bundling VPS/RDP + Proxy + Affiliate Calculator */}
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left 7 Cols: Paket Bundling Spesial */}
            <div
              className={`lg:col-span-7 p-6 sm:p-8 rounded-3xl border flex flex-col justify-between ${
                isLightTheme
                  ? 'bg-white border-gray-200/80 text-ryusan-dark'
                  : 'bg-[#0f2341] border-white/10 text-white'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-ryusan-orange uppercase tracking-wider mb-1">
                  06. Paket Bundling Eksklusif (VPS + Proxy)
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold">
                  Lebih Hemat 25% dengan Paket Bundling Automasi
                </h3>
                <p className={`text-xs sm:text-sm mt-1 ${isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'}`}>
                  Kombinasi server RDP/VPS NVMe dengan paket IP Residential murni dalam satu kali checkout.
                </p>

                <div className="grid sm:grid-cols-2 gap-4 mt-5">
                  <div
                    className={`p-4 rounded-2xl border space-y-3 ${
                      isLightTheme
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-[#0a1628] border-white/10'
                    }`}
                  >
                    <div className="text-xs font-bold text-ryusan-blue dark:text-cyan-300">
                      BUNDLE STARTER BOT
                    </div>
                    <div className="text-base font-extrabold">
                      RDP 4GB NVMe + 200 IP 9Proxy
                    </div>
                    <ul className="text-xs space-y-1 text-slate-500 dark:text-slate-300">
                      <li>• 1x Cloud RDP 2 vCPU / 4 GB RAM</li>
                      <li>• 1x Kode Voucher 200 IP 9Proxy</li>
                      <li>• Gratis Setup Proxifier & Browser</li>
                    </ul>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] line-through text-red-400 block">
                          Rp 395.000
                        </span>
                        <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                          Rp 299.000
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOrderProduct(PRODUCTS_DATA[0])}
                        className="px-3.5 py-2 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white text-xs font-bold cursor-pointer"
                      >
                        Ambil Bundle
                      </button>
                    </div>
                  </div>

                  <div
                    className={`p-4 rounded-2xl border space-y-3 ${
                      isLightTheme
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-[#0a1628] border-white/10'
                    }`}
                  >
                    <div className="text-xs font-bold text-ryusan-orange">
                      BUNDLE SULTAN AGENCY
                    </div>
                    <div className="text-base font-extrabold">
                      Ryzen 8GB NVMe + 1.000 IP 9Proxy
                    </div>
                    <ul className="text-xs space-y-1 text-slate-500 dark:text-slate-300">
                      <li>• 1x Ryzen 9 NVMe 4 vCPU / 8 GB RAM</li>
                      <li>• 1x Kode Voucher 1.000 IP 9Proxy</li>
                      <li>• Prioritas Support Engineer VIP</li>
                    </ul>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] line-through text-red-400 block">
                          Rp 980.000
                        </span>
                        <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                          Rp 749.000
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOrderProduct(PRODUCTS_DATA[1])}
                        className="px-3.5 py-2 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Ambil Bundle
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Interactive Affiliate Earnings Simulator */}
            <div
              className={`lg:col-span-5 p-6 sm:p-8 rounded-3xl border flex flex-col justify-between ${
                isLightTheme
                  ? 'bg-gradient-to-br from-emerald-50/70 via-white to-blue-50/50 border-emerald-200 text-ryusan-dark'
                  : 'bg-gradient-to-br from-[#07221c] via-[#0a192f] to-[#0f2341] border-emerald-500/30 text-white'
              }`}
            >
              <div className="space-y-4">
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  Program Partner & Afiliasi NodeKPT
                </div>
                <h3 className="text-xl font-extrabold">
                  Dapatkan Komisi Berulang 20% Setiap Bulan
                </h3>
                <p className={`text-xs leading-relaxed ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
                  Bagikan link referral Anda ke komunitas atau grup. Setiap kali teman memperpanjang VPS/RDP, komisi langsung cair ke saldo/rekening Anda.
                </p>

                <div className="space-y-2 pt-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span>Simulasi User Aktif yang Anda Ajak:</span>
                    <span className="text-ryusan-blue dark:text-cyan-300 font-mono">
                      {referralCount} Pelanggan Aktif
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={150}
                    step={5}
                    value={referralCount}
                    onChange={(e) => setReferralCount(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-emerald-600 text-white flex items-center justify-between">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-emerald-100">
                      ESTIMASI PENGHASILAN PASIF / BULAN
                    </div>
                    <div className="text-2xl font-black font-mono">
                      Rp {(referralCount * 75000).toLocaleString('id-ID')}
                    </div>
                  </div>
                  <Award className="w-8 h-8 text-amber-300 shrink-0" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('proxy_marketplace')}
                className="mt-4 w-full py-3 rounded-xl bg-ryusan-dark dark:bg-white text-white dark:text-ryusan-dark font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer"
              >
                Gabung Program Afiliasi & Reseller Gratis →
              </button>
            </div>
          </div>

          {/* Row B: Pre-Footer Closing Banner with Mascot & Instant Voucher */}
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#0a1d37] via-[#00529c] to-[#08182e] text-white p-8 sm:p-12 border border-white/15 shadow-xl">
            <div className="grid lg:grid-cols-12 gap-8 items-center relative z-10">
              <div className="lg:col-span-8 space-y-4">
                <div className="text-xs font-mono text-amber-300 uppercase tracking-wider">
                  Siap Mengaktifkan Infrastruktur Anda Hari Ini?
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
                  Deploy Server Cloud VPS, RDP & Proxy Instan dalam 45 Detik
                </h2>
                <p className="text-sm text-blue-100 max-w-2xl leading-relaxed">
                  Gunakan kode voucher <strong className="text-amber-300 font-mono">DISKON20</strong> saat pemesanan untuk klaim potongan harga 20% langsung di seluruh produk katalog.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById('katalog-produk')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-6 py-3 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-sm shadow-lg shadow-orange-500/30 cursor-pointer flex items-center gap-2"
                  >
                    <span>Pilih Paket Server Sekarang</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('DISKON20');
                      setCopiedPromoCode(true);
                      setTimeout(() => setCopiedPromoCode(false), 2000);
                    }}
                    className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-mono font-bold text-xs cursor-pointer flex items-center gap-2"
                  >
                    <Copy className="w-3.5 h-3.5 text-amber-300" />
                    <span>{copiedPromoCode ? '✓ Kode DISKON20 Tersalin!' : 'Salin Kode: DISKON20'}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4 flex justify-center">
                <img
                  src="/ryusan/onboarding-3.png"
                  alt="NodeKPT Cloud Deployment"
                  className="w-44 h-44 sm:w-52 sm:h-52 object-contain drop-shadow-2xl animate-float"
                />
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

/* ============================================================================
   MULTI-MODEL FOOTER ARCHITECTURE SHOWCASE ("SAMPAI KE FOOTER PALING BAWAH")
============================================================================ */
interface MultiModelFooterProps {
  isLightTheme: boolean;
  onNavigateTab: (tab: any) => void;
  onSelectCategory: (cat: string) => void;
}

export const MultiModelFooterShowcase: React.FC<MultiModelFooterProps> = ({
  isLightTheme,
  onNavigateTab,
  onSelectCategory,
}) => {
  const [footerStyle, setFooterStyle] = useState<FooterDesignMode>('enterprise_mega');
  const [newsletterEmail, setNewsletterEmail] = useState<string>('');
  const [subscribed, setSubscribed] = useState<boolean>(false);
  const [claimedFooterCoupon, setClaimedFooterCoupon] = useState<boolean>(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail.trim()) {
      setSubscribed(true);
      setNewsletterEmail('');
      setTimeout(() => setSubscribed(false), 3500);
    }
  };

  const scrollToCatalog = (cat?: string) => {
    if (cat) onSelectCategory(cat);
    onNavigateTab('catalog');
    setTimeout(() => {
      document.getElementById('katalog-produk')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  return (
    <div className="mt-auto">
      {/* =====================================================================
          SWITCHER PILIHAN DESAIN FOOTER PALING BAWAH (6 MODEL)
      ===================================================================== */}
      <div
        className={`border-t transition-colors ${
          isLightTheme
            ? 'bg-slate-100/90 border-slate-200 text-ryusan-dark'
            : 'bg-[#081221] border-white/10 text-white'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Sliders className="w-4 h-4 text-ryusan-orange shrink-0" />
              <span>Pilihan Desain Footer Paling Bawah (6 Model):</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {FOOTER_DESIGN_MODES.map((fm) => (
                <button
                  key={fm.id}
                  type="button"
                  onClick={() => setFooterStyle(fm.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    footerStyle === fm.id
                      ? 'bg-ryusan-blue text-white shadow-sm'
                      : isLightTheme
                      ? 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200'
                      : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                  }`}
                >
                  {fm.name.split(':')[1] || fm.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MODEL 1: ENTERPRISE MEGA FOOTER + METODE PEMBAYARAN LENGKAP
      ===================================================================== */}
      {footerStyle === 'enterprise_mega' && (
        <footer className="bg-[#071324] text-slate-300 border-t border-white/10">
          {/* Top Newsletter & Quick Support Strip */}
          <div className="border-b border-white/10 bg-[#0a192f]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-1">
                <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
                  Buletin Promo & Status Jaringan NodeKPT
                </div>
                <h3 className="text-xl font-extrabold text-white">
                  Dapatkan Info Flash Sale VPS & Voucher Proxy Setiap Minggu
                </h3>
                <p className="text-xs text-slate-400">
                  Kami hanya mengirimkan kode kupon eksklusif dan pembaruan lokasi datacenter baru.
                </p>
              </div>

              <form onSubmit={handleSubscribe} className="lg:col-span-5 flex gap-2">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Masukkan alamat email Anda..."
                  className="flex-1 px-4 py-3 rounded-xl bg-black/30 border border-white/15 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="px-5 py-3 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-xs shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{subscribed ? 'Terdaftar!' : 'Langganan'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Main 5-Column Sitemap */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            {/* Col 1 (4 cols): Brand Info & Datacenter Status */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-ryusan-blue to-ryusan-blue-dark text-white font-extrabold flex items-center justify-center text-base shadow-md">
                  N
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="text-xl font-extrabold text-white">NodeKPT</span>
                    <span className="text-xs font-bold text-ryusan-orange">.com</span>
                  </div>
                  <span className="text-[11px] text-slate-400 block">
                    Enterprise Cloud VPS, RDP, Bare Metal & Proxy
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Platform penyedia infrastruktur komputasi awan berkecepatan tinggi dengan penyimpanan 100% NVMe Gen4, mitigasi DDoS 1.2 Tbps, dan integrasi pembayaran otomatis 24/7.
              </p>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Status Seluruh Node
                  </span>
                  <span className="font-mono text-emerald-400 font-bold">99.99% ONLINE</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Jakarta · Singapore · Los Angeles · Amsterdam · Tokyo
                </div>
              </div>
            </div>

            {/* Col 2 (2 cols): Infrastruktur Cloud */}
            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Layanan Cloud
              </h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button onClick={() => scrollToCatalog('vps')} className="hover:text-white cursor-pointer">
                    Cloud VPS NVMe
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToCatalog('rdp')} className="hover:text-white cursor-pointer">
                    Windows RDP Bot
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToCatalog('baremetal')} className="hover:text-white cursor-pointer">
                    Bare Metal Dedicated
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToCatalog('all')} className="hover:text-white cursor-pointer">
                    Forex Trading VPS
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToCatalog('all')} className="hover:text-white cursor-pointer">
                    Server Emulator Android
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 3 (2 cols): Marketplace Proxy */}
            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Marketplace Proxy
              </h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-white cursor-pointer">
                    9Proxy Residential IP
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-white cursor-pointer">
                    711Proxy Rotating Traffic
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToCatalog('proxy')} className="hover:text-white cursor-pointer">
                    Static ISP Proxy Indo
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-white cursor-pointer">
                    Cek Skor Fraud IP
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-white cursor-pointer">
                    Panduan Redeem Kode
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 4 (2 cols): Studio & Alat Desain */}
            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Fitur & Studio
              </h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button onClick={() => onNavigateTab('catalog')} className="hover:text-white cursor-pointer">
                    Beranda & Katalog
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigateTab('popups')} className="hover:text-white cursor-pointer">
                    Studio Popup Promo
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigateTab('comparison')} className="hover:text-white cursor-pointer">
                    Bandingkan Model Kartu
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigateTab('mobile')} className="hover:text-white cursor-pointer">
                    Simulator Tampilan HP
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigateTab('customizer')} className="hover:text-white cursor-pointer">
                    Card Customizer
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 5 (2 cols): Bantuan & Legal */}
            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Dukungan & SLA
              </h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <span className="hover:text-white cursor-pointer">Tiket NOC 24/7</span>
                </li>
                <li>
                  <span className="hover:text-white cursor-pointer">Status Looking Glass</span>
                </li>
                <li>
                  <span className="hover:text-white cursor-pointer">Jaminan Guard SLA</span>
                </li>
                <li>
                  <span className="hover:text-white cursor-pointer">Ketentuan Layanan (ToS)</span>
                </li>
                <li>
                  <span className="hover:text-white cursor-pointer">Kebijakan Privasi</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Payment Gateways & Bottom Copyright Bar */}
          <div className="border-t border-white/10 bg-[#050d1a]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
                <span className="text-xs text-slate-400 font-medium">
                  Metode Pembayaran Otomatis Terintegrasi:
                </span>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-300">
                  {['QRIS Instan', 'BCA VA', 'Mandiri VA', 'BRI VA', 'BNI VA', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'USDT TRC20'].map(
                    (pay) => (
                      <span
                        key={pay}
                        className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10"
                      >
                        {pay}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
                <div>
                  © 2026 <strong className="text-white">nodekpt.com</strong> — Seluruh Hak Cipta Dilindungi. Fused with Ryusan.id Design System.
                </div>
                <div className="flex items-center gap-4">
                  <span>AS149882 Network</span>
                  <span>·</span>
                  <span>Tier-3 & Tier-4 Datacenter</span>
                  <span>·</span>
                  <span className="text-emerald-400">ISO/IEC 27001 Certified</span>
                </div>
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* =====================================================================
          MODEL 2: CYBER-TECH BENTO FOOTER + LIVE STATUS SERVER
      ===================================================================== */}
      {footerStyle === 'cyber_bento_footer' && (
        <footer className="bg-[#050b14] text-slate-200 border-t border-cyan-500/20 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="grid lg:grid-cols-12 gap-4">
              {/* Bento Box 1: Brand + Terminal Status */}
              <div className="lg:col-span-5 p-6 rounded-3xl bg-[#0a1526] border border-white/10 flex flex-col justify-between space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500 text-slate-950 font-black flex items-center justify-center text-base">
                      N
                    </div>
                    <div>
                      <span className="text-lg font-black text-white">NODEKPT.COM</span>
                      <span className="text-[11px] font-mono text-cyan-400 block">
                        HIGH-FREQUENCY CLOUD INFRASTRUCTURE
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-black/50 border border-cyan-500/20 font-mono text-xs space-y-1.5">
                  <div className="text-emerald-400 font-bold">
                    ● ALL 6 DATACENTER REGIONS OPERATIONAL
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Mitigasi Anti-DDoS Aktif: 1.2 Tbps · Uplink: 10 Gbps
                  </div>
                </div>

                <div className="text-xs text-slate-400">
                  © 2026 NodeKPT Infrastructure. Instant NVMe Provisioning.
                </div>
              </div>

              {/* Bento Box 2: Quick Navigation Grid */}
              <div className="lg:col-span-4 p-6 rounded-3xl bg-[#0a1526] border border-white/10 grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-2.5">
                  <div className="font-mono text-cyan-400 font-bold uppercase">Produk Utama</div>
                  <ul className="space-y-2 text-slate-300">
                    <li><button onClick={() => scrollToCatalog('vps')} className="hover:text-cyan-300 cursor-pointer">Cloud VPS NVMe</button></li>
                    <li><button onClick={() => scrollToCatalog('rdp')} className="hover:text-cyan-300 cursor-pointer">Windows RDP 2022</button></li>
                    <li><button onClick={() => scrollToCatalog('baremetal')} className="hover:text-cyan-300 cursor-pointer">Bare Metal Server</button></li>
                    <li><button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-cyan-300 cursor-pointer">9Proxy & 711Proxy</button></li>
                  </ul>
                </div>
                <div className="space-y-2.5">
                  <div className="font-mono text-cyan-400 font-bold uppercase">Navigasi</div>
                  <ul className="space-y-2 text-slate-300">
                    <li><button onClick={() => onNavigateTab('catalog')} className="hover:text-cyan-300 cursor-pointer">Katalog Server</button></li>
                    <li><button onClick={() => onNavigateTab('popups')} className="hover:text-cyan-300 cursor-pointer">Notifikasi Promo</button></li>
                    <li><button onClick={() => onNavigateTab('comparison')} className="hover:text-cyan-300 cursor-pointer">Bandingkan Kartu</button></li>
                    <li><button onClick={() => onNavigateTab('mobile')} className="hover:text-cyan-300 cursor-pointer">Simulator Mobile</button></li>
                  </ul>
                </div>
              </div>

              {/* Bento Box 3: 24/7 Engineer Support Card */}
              <div className="lg:col-span-3 p-6 rounded-3xl bg-gradient-to-br from-ryusan-blue to-indigo-900 text-white flex flex-col justify-between">
                <div className="space-y-2">
                  <MessageSquare className="w-7 h-7 text-amber-300" />
                  <h4 className="text-base font-extrabold">Butuh Konsultasi Rakitan Server?</h4>
                  <p className="text-xs text-blue-100 leading-relaxed">
                    Tim NOC Engineer kami siap membantu memilihkan spesifikasi VPS/Proxy 24/7.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToCatalog('all')}
                  className="mt-4 w-full py-2.5 rounded-xl bg-white text-ryusan-dark font-bold text-xs cursor-pointer hover:bg-blue-50"
                >
                  Hubungi Tim Teknis →
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* =====================================================================
          MODEL 3: FLOATING ISLAND GRADIENT FOOTER (RYUSAN.ID FUSION)
      ===================================================================== */}
      {footerStyle === 'floating_island_footer' && (
        <footer
          className={`py-10 px-4 sm:px-6 lg:px-8 ${
            isLightTheme ? 'bg-ryusan-light' : 'bg-[#0a1628]'
          }`}
        >
          <div className="max-w-7xl mx-auto rounded-[32px] bg-gradient-to-br from-[#0d2240] via-[#09182e] to-[#061020] text-white p-8 sm:p-12 shadow-2xl border border-white/10 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-white/10">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-ryusan-blue text-white font-extrabold flex items-center justify-center">
                    N
                  </div>
                  <span className="text-2xl font-extrabold">NodeKPT.com</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
                  Solusi Cloud VPS, Windows RDP, Bare Metal, dan Residential Proxy tercepat dengan desain antarmuka modern.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => scrollToCatalog('all')}
                  className="px-5 py-2.5 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-xs cursor-pointer"
                >
                  Eksplorasi Katalog Server
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('proxy_marketplace')}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs cursor-pointer"
                >
                  Buka Marketplace Proxy
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-xs">
              <div className="space-y-2">
                <div className="font-bold text-amber-300 uppercase">Kategori Server</div>
                <ul className="space-y-1.5 text-slate-300">
                  <li><button onClick={() => scrollToCatalog('vps')} className="hover:text-white cursor-pointer">Cloud VPS Linux</button></li>
                  <li><button onClick={() => scrollToCatalog('rdp')} className="hover:text-white cursor-pointer">Windows RDP NVMe</button></li>
                  <li><button onClick={() => scrollToCatalog('baremetal')} className="hover:text-white cursor-pointer">Dedicated Bare Metal</button></li>
                </ul>
              </div>
              <div className="space-y-2">
                <div className="font-bold text-amber-300 uppercase">Layanan Proxy</div>
                <ul className="space-y-1.5 text-slate-300">
                  <li><button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-white cursor-pointer">9Proxy Share Code</button></li>
                  <li><button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-white cursor-pointer">711Proxy CDKey</button></li>
                  <li><button onClick={() => scrollToCatalog('proxy')} className="hover:text-white cursor-pointer">ISP Static Proxy</button></li>
                </ul>
              </div>
              <div className="space-y-2">
                <div className="font-bold text-amber-300 uppercase">Lokasi Datacenter</div>
                <ul className="space-y-1.5 text-slate-300">
                  <li>🇮🇩 Jakarta (OpenIXP)</li>
                  <li>🇸🇬 Singapore (Equinix)</li>
                  <li>🇺🇸 Los Angeles & 🇳🇱 Amsterdam</li>
                </ul>
              </div>
              <div className="space-y-2">
                <div className="font-bold text-amber-300 uppercase">Jaminan Layanan</div>
                <ul className="space-y-1.5 text-slate-300">
                  <li>✓ Aktivasi Otomatis QRIS</li>
                  <li>✓ Anti-DDoS 1.2 Tbps</li>
                  <li>✓ Garansi Guard SLA 99.9%</li>
                </ul>
              </div>
            </div>

            <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
              <span>© 2026 NodeKPT.com · Ryusan.id Fusion Edition</span>
              <span>All Systems Operational · 100% Enterprise NVMe</span>
            </div>
          </div>
        </footer>
      )}

      {/* =====================================================================
          MODEL 4: ANIME / 2.5D MASCOT INTERACTIVE FOOTER + KLAIM VOUCHER
      ===================================================================== */}
      {footerStyle === 'anime_mascot_footer' && (
        <footer className="bg-gradient-to-b from-[#0b192e] to-[#050c17] text-white border-t border-white/10 pt-12 pb-8 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="grid lg:grid-cols-12 gap-8 items-center">
              {/* Mascot Illustration + Interactive Footer Voucher Box */}
              <div className="lg:col-span-5 flex items-center gap-5 p-5 rounded-3xl bg-white/5 border border-white/10">
                <img
                  src="/ryusan/onboarding-1.png"
                  alt="NodeKPT Mascot"
                  className="w-24 h-24 sm:w-28 sm:h-28 object-contain shrink-0 drop-shadow-xl"
                />
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-amber-300 uppercase">
                    Hadiah Pengunjung Setia
                  </div>
                  <h4 className="text-sm sm:text-base font-extrabold leading-snug">
                    Klaim Kupon Rahasia Footer Hemat 20%!
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('DISKON20');
                      setClaimedFooterCoupon(true);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      claimedFooterCoupon
                        ? 'bg-emerald-500 text-white'
                        : 'bg-ryusan-orange hover:bg-orange-600 text-white'
                    }`}
                  >
                    {claimedFooterCoupon ? '✓ Kode DISKON20 Tersalin!' : '🎁 Klaim Kode DISKON20'}
                  </button>
                </div>
              </div>

              {/* Navigation & Community Links */}
              <div className="lg:col-span-7 grid sm:grid-cols-3 gap-6 text-xs">
                <div className="space-y-2">
                  <div className="font-bold text-cyan-300 uppercase">Katalog Cepat</div>
                  <ul className="space-y-1.5 text-slate-300">
                    <li><button onClick={() => scrollToCatalog('vps')} className="hover:text-white cursor-pointer">Cloud VPS NVMe</button></li>
                    <li><button onClick={() => scrollToCatalog('rdp')} className="hover:text-white cursor-pointer">Windows RDP Bot</button></li>
                    <li><button onClick={() => scrollToCatalog('baremetal')} className="hover:text-white cursor-pointer">Bare Metal Server</button></li>
                    <li><button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-white cursor-pointer">Marketplace Proxy</button></li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <div className="font-bold text-cyan-300 uppercase">Komunitas Resmi</div>
                  <ul className="space-y-1.5 text-slate-300">
                    <li>💬 Discord NodeKPT (14.5k Member)</li>
                    <li>📢 Channel Info Promo Telegram</li>
                    <li>📚 Dokumentasi & Tutorial Bot</li>
                    <li>🛡️ Status Uptime Real-Time</li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <div className="font-bold text-cyan-300 uppercase">Studio Desain</div>
                  <ul className="space-y-1.5 text-slate-300">
                    <li><button onClick={() => onNavigateTab('popups')} className="hover:text-white cursor-pointer">Popup & Notifikasi</button></li>
                    <li><button onClick={() => onNavigateTab('comparison')} className="hover:text-white cursor-pointer">Perbandingan Kartu</button></li>
                    <li><button onClick={() => onNavigateTab('mobile')} className="hover:text-white cursor-pointer">Simulator HP</button></li>
                    <li><button onClick={() => onNavigateTab('customizer')} className="hover:text-white cursor-pointer">Card Studio</button></li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
              <span>© 2026 nodekpt.com — Cloud VPS, Bare Metal & Proxy Marketplace</span>
              <span>Dibangun untuk Kecepatan, Stabilitas & Kemudahan Transaksi</span>
            </div>
          </div>
        </footer>
      )}

      {/* =====================================================================
          MODEL 5: MINIMALIST ARCHITECTURAL & SLA CREDENTIALS FOOTER
      ===================================================================== */}
      {footerStyle === 'minimal_trust_footer' && (
        <footer
          className={`py-14 border-t transition-colors ${
            isLightTheme
              ? 'bg-white border-slate-200 text-ryusan-dark'
              : 'bg-[#071120] border-white/10 text-white'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200 dark:border-white/10">
              <div>
                <div className="text-3xl sm:text-5xl font-black tracking-tight">
                  NodeKPT<span className="text-ryusan-orange">.com</span>
                </div>
                <p className={`text-xs sm:text-sm mt-2 ${isLightTheme ? 'text-slate-500' : 'text-slate-400'}`}>
                  Infrastruktur Komputasi Awan, Bare Metal & Jaringan Proxy Presisi Tinggi.
                </p>
              </div>

              <div className="flex flex-wrap gap-6 text-xs font-semibold">
                <button onClick={() => onNavigateTab('catalog')} className="hover:text-ryusan-blue cursor-pointer">
                  Katalog Server
                </button>
                <button onClick={() => onNavigateTab('proxy_marketplace')} className="hover:text-ryusan-blue cursor-pointer">
                  Marketplace Proxy
                </button>
                <button onClick={() => onNavigateTab('popups')} className="hover:text-ryusan-blue cursor-pointer">
                  Studio Popup
                </button>
                <button onClick={() => onNavigateTab('comparison')} className="hover:text-ryusan-blue cursor-pointer">
                  Perbandingan Kartu
                </button>
                <button onClick={() => onNavigateTab('mobile')} className="hover:text-ryusan-blue cursor-pointer">
                  Simulator HP
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
              <div>© 2026 NodeKPT · Ryusan.id Design System</div>
              <div>Jakarta · Singapore · Los Angeles · Amsterdam · Tokyo</div>
            </div>
          </div>
        </footer>
      )}

      {/* =====================================================================
          MODEL 6: CLASSIC ORIGINAL FOOTER (OPSI AWAL TETAP DIPERTAHANKAN)
      ===================================================================== */}
      {footerStyle === 'classic_original' && (
        <footer className="bg-ryusan-dark text-white py-12 border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-xl bg-ryusan-blue text-white font-extrabold flex items-center justify-center text-sm">
                N
              </div>
              <div>
                <span className="font-bold text-white">nodekpt.com</span>
                <span className="text-xs text-slate-400 block">
                  Fused with Ryusan.id Design System · Cloud VPS, Bare Metal & Proxy
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <button
                onClick={() => onNavigateTab('catalog')}
                className="hover:text-ryusan-orange transition-colors cursor-pointer"
              >
                Beranda & Katalog
              </button>
              <button
                onClick={() => onNavigateTab('popups')}
                className="hover:text-ryusan-orange transition-colors cursor-pointer"
              >
                Popup & Pemberitahuan (8)
              </button>
              <button
                onClick={() => onNavigateTab('comparison')}
                className="hover:text-ryusan-orange transition-colors cursor-pointer"
              >
                Perbandingan Kartu
              </button>
              <button
                onClick={() => onNavigateTab('mobile')}
                className="hover:text-ryusan-orange transition-colors cursor-pointer"
              >
                Simulator HP
              </button>
              <button
                onClick={() => onNavigateTab('customizer')}
                className="hover:text-ryusan-orange transition-colors cursor-pointer"
              >
                Card Studio
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};
