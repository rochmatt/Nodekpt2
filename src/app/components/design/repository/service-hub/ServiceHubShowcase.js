'use client';
/* eslint-disable -- Generated repository layout with production catalog bindings. */
import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, Terminal, RefreshCw, Sliders, Bell, CheckCircle2, Store, Sparkles, BadgeCheck, } from 'lucide-react';
import { CyberTigerSpeedNav } from './CyberTigerSpeedNav';
export const SERVICE_HUB_MODELS = [
    {
        id: 'cyber_tiger_speed_25d',
        code: '01',
        name: 'Harimau 2.5D Kejar Kecepatan Internet',
        badge: 'Harimau 2.5D · 60 FPS',
        desc: 'Animasi Harimau 2.5D transparan mengejar panah HTTP & NodeKPT 10 Gbps tanpa tag video.',
    },
    {
        id: 'cyber_cheetah_speed_25d',
        code: '02',
        name: 'Cheetah 2.5D Kejar Kecepatan Internet',
        badge: 'Cheetah 2.5D · 60 FPS',
        desc: 'Model karakter Cheetah 2.5D transparan (seperti Harimau) mengejar panah HTTP & NodeKPT 10 Gbps tanpa tag video agar web ringan.',
    },
    {
        id: 'classic_nodekpt_upgraded',
        code: '03',
        name: 'Klasik NodeKPT Presisi 4 Pilar',
        badge: 'Redesain Screenshot',
        desc: '4 kotak kategori menyatu (Cloud VPS, Bare Metal, Dedicated, Proxy) tanpa pita produk di bawahnya.',
    },
    {
        id: 'interactive_simulator',
        code: '04',
        name: 'Simulasi Kalkulator & Rak Live',
        badge: 'Mode Simulasi',
        desc: 'Simulasi geser spesifikasi vCPU/RAM, hitung biaya per jam vs bulanan, dan pratinjau rak server.',
    },
    {
        id: 'live_notification_feed',
        code: '05',
        name: 'Notifikasi Order & Restock Live',
        badge: 'Mode Notifikasi',
        desc: 'Gabungan kartu layanan dengan stream notifikasi pembelian & stok seller secara real-time.',
    },
    {
        id: 'spec_list_ledger',
        code: '06',
        name: 'Daftar Tabel & Perbandingan Cepat',
        badge: 'Mode Daftar / List',
        desc: 'Tampilan daftar terstruktur lengkap dengan harga per jam ({FOUR_PILLARS[1].hourlyPrice}), bulanan, & status seller.',
    },
    {
        id: 'visual_image_cards',
        code: '07',
        name: 'Visual Image Hardware & Galeri',
        badge: 'Mode Image Visual',
        desc: 'Kartu fotografi perangkat keras datacenter dengan efek sorotan spesifikasi & karusel produk.',
    },
    {
        id: 'bento_marketplace',
        code: '08',
        name: 'Bento Grid & Portal Jadi Seller',
        badge: 'Mode Bento Modern',
        desc: 'Tata letak Bento asimetris dengan sorotan khusus fitur Jual VPS (Seller Marketplace) & Proxy.',
    },
    {
        id: 'hourly_cloud_console',
        code: '09',
        name: 'Simulasi Panel Console & Reinstall OS',
        badge: 'Mode Panel Interaktif',
        desc: 'Dilengkapi simulasi tombol Console, Restart, dan Reinstall OS seperti di kanan atas screenshot.',
    },
];
// Core 4 Pillars from the screenshot
const PILLAR_DESIGNS = [
    {
        id: 'vps',
        filterKey: 'vps',
        title: 'Cloud VPS',
        desc: 'Server virtual dengan akses root penuh & NVMe Gen4',
        pricePrefix: 'Mulai',
        priceMain: 'Rp 50rb',
        priceUnit: '/bln',
        hourlyPrice: 'Rp 800/jam',
        badge: 'Instan <45 dtk',
        image: '/src/assets/images/nodekpt_cloud_processor_1792410155865.jpg',
        accent: 'from-sky-500 to-blue-600',
        stocks: '142 Node Ready',
    },
    {
        id: 'baremetal',
        filterKey: 'baremetal',
        title: 'Bare Metal',
        desc: 'Server fisik utuh 100%, disediakan resmi oleh NodeKPT',
        pricePrefix: 'Mulai',
        priceMain: 'Rp 600rb',
        priceUnit: '/bln',
        hourlyPrice: 'Rp 2.5rb/jam',
        badge: 'Official Hardware',
        image: '/src/assets/images/nodekpt_baremetal_server_1792407944554.jpg',
        accent: 'from-indigo-500 to-blue-700',
        stocks: '18 Rak Ready',
    },
    {
        id: 'dedicated',
        filterKey: 'baremetal',
        title: 'Dedicated',
        desc: 'Server fisik milik seller terverifikasi di marketplace',
        pricePrefix: 'Mulai',
        priceMain: 'Rp 900rb',
        priceUnit: '/bln',
        hourlyPrice: '{FOUR_PILLARS[1].hourlyPrice}',
        badge: 'Verified Seller',
        image: '/src/assets/images/nodekpt_datacenter_rack_1792407943243.jpg',
        accent: 'from-amber-500 to-orange-600',
        stocks: '34 Unit Seller',
    },
    {
        id: 'proxy',
        filterKey: 'proxy',
        title: 'Proxy',
        desc: 'Proxy residential ISP Indonesia & Global, sekali bayar',
        pricePrefix: 'Mulai',
        priceMain: '{FOUR_PILLARS[3].priceMain}{FOUR_PILLARS[3].priceUnit}',
        priceUnit: '· sekali bayar',
        hourlyPrice: 'Sekali Bayar',
        badge: 'Clean ISP IP',
        image: '/src/assets/images/nodekpt_proxy_network_1792407944117.jpg',
        accent: 'from-emerald-500 to-teal-600',
        stocks: '10.000+ IP Aktif',
    },
];
// Custom 3D-style SVG illustrations matching the 4 icons in the screenshot (Cloud Mascot, Blue Building, Engineer Server, Green Globe)
const PillarIllustration = ({ type, className = 'w-12 h-12', }) => {
    if (type === 'vps') {
        return (<svg viewBox="0 0 64 64" className={className} fill="none">
        <circle cx="32" cy="32" r="28" fill="#E0F2FE"/>
        {/* Cloud */}
        <path d="M20 26C20 19.5 25.5 15 32 15C37.5 15 42 18.5 43.5 23.5C47.5 24 50 27 50 31C50 35 46.5 38 42.5 38H21.5C17.5 38 14 35 14 31C14 27.5 16.8 25.2 20 26Z" fill="#38BDF8"/>
        {/* Cute Server Bot Body */}
        <rect x="22" y="28" width="20" height="22" rx="5" fill="#FACC15" stroke="#0284C7" strokeWidth="2"/>
        <rect x="25" y="32" width="14" height="8" rx="2" fill="#0F172A"/>
        <circle cx="29" cy="36" r="1.8" fill="#38BDF8"/>
        <circle cx="35" cy="36" r="1.8" fill="#38BDF8"/>
        <path d="M27 45H37" stroke="#0F172A" strokeWidth="2" strokeLinecap="round"/>
      </svg>);
    }
    if (type === 'baremetal') {
        return (<svg viewBox="0 0 64 64" className={className} fill="none">
        <circle cx="32" cy="32" r="28" fill="#EEF2FF"/>
        {/* Isometric Datacenter Towers */}
        <rect x="16" y="18" width="16" height="32" rx="2" fill="#4F46E5"/>
        <rect x="30" y="24" width="18" height="26" rx="2" fill="#3730A3"/>
        {/* Server LED Windows */}
        <rect x="19" y="22" width="10" height="3" rx="1" fill="#A5B4FC"/>
        <rect x="19" y="28" width="10" height="3" rx="1" fill="#A5B4FC"/>
        <rect x="19" y="34" width="10" height="3" rx="1" fill="#38BDF8"/>
        <rect x="19" y="40" width="10" height="3" rx="1" fill="#A5B4FC"/>
        <rect x="34" y="28" width="10" height="3" rx="1" fill="#818CF8"/>
        <rect x="34" y="34" width="10" height="3" rx="1" fill="#34D399"/>
        <rect x="34" y="40" width="10" height="3" rx="1" fill="#818CF8"/>
      </svg>);
    }
    if (type === 'dedicated') {
        return (<svg viewBox="0 0 64 64" className={className} fill="none">
        <circle cx="32" cy="32" r="28" fill="#FFF7ED"/>
        {/* Black Dedicated Rack */}
        <rect x="30" y="14" width="20" height="36" rx="3" fill="#1E293B" stroke="#475569" strokeWidth="1.5"/>
        <line x1="34" y1="22" x2="46" y2="22" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round"/>
        <line x1="34" y1="29" x2="46" y2="29" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round"/>
        <line x1="34" y1="36" x2="46" y2="36" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round"/>
        {/* Seller / Engineer Figure */}
        <circle cx="22" cy="28" r="6" fill="#FDBA74"/>
        <path d="M12 48C12 40 16 36 22 36C28 36 32 40 32 48H12Z" fill="#0284C7"/>
      </svg>);
    }
    return (<svg viewBox="0 0 64 64" className={className} fill="none">
      <circle cx="32" cy="32" r="26" fill="url(#globeGrad)"/>
      <path d="M22 14C25 18 24 24 19 28C15 31 18 39 24 41C29 43 30 50 27 55" fill="#4ADE80" opacity="0.85"/>
      <path d="M38 12C42 17 48 19 49 26C50 33 43 38 45 45C46 49 52 48 54 44" fill="#22C55E" opacity="0.85"/>
      <circle cx="32" cy="32" r="26" stroke="#38BDF8" strokeWidth="2" strokeOpacity="0.5"/>
      <defs>
        <linearGradient id="globeGrad" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8"/>
          <stop offset="1" stopColor="#1D4ED8"/>
        </linearGradient>
      </defs>
    </svg>);
};
export const ServiceHubShowcase = ({ isLightTheme, onSelectCategory, onSelectLocation, onQuickSearch, activeModel, pillarsData, dealsData, feedData, estimatePrice, onNavigate, onSelectProduct, onFindConfiguration, }) => {
    const FOUR_PILLARS = PILLAR_DESIGNS.map(p => ({ ...p, ...pillarsData[p.id] }));
    const MINI_DEAL_TICKER = dealsData;
    // State for Model 2: Interactive Simulator
    const [simCategory, setSimCategory] = useState('vps');
    const [simCpuCores, setSimCpuCores] = useState(4);
    const [simRamGb, setSimRamGb] = useState(8);
    const [simBilling, setSimBilling] = useState('monthly');
    // State for Model 3: Live Notification Stream
    const [feedOffset, setFeedOffset] = useState(0);
    const offset = feedData.length ? feedOffset % feedData.length : 0;
    const liveFeedItems = [...feedData.slice(offset), ...feedData.slice(0, offset)].slice(0, 4);
    // State for Model 4: Ledger Tab Filter
    const [ledgerFilter, setLedgerFilter] = useState('all');
    // State for Model 7: Interactive Console / Restart / Reinstall OS Simulator
    const [consoleActionState, setConsoleActionState] = useState('idle');
    const [selectedConsoleOs, setSelectedConsoleOs] = useState('Ubuntu 24.04 LTS');
    const triggerSimulatedNotification = () => setFeedOffset(i => i + 1);
    const getSimulatedPrice = () => estimatePrice(simCategory, simCpuCores, simRamGb, simBilling);
    const scrollToCatalogWithFilter = cat => onSelectCategory(cat);
    // Shared surface classes (Mode Terang vs Mode Navy)
    const containerSurface = isLightTheme
        ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-[0_12px_40px_rgba(0,100,210,0.06)]'
        : 'bg-[#0f2341] border-white/10 text-white shadow-xl';
    const subSurface = isLightTheme
        ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
        : 'bg-[#0a1628] border-white/10 text-slate-100';
    const mutedText = isLightTheme ? 'text-ryusan-gray' : 'text-slate-300';
    return (<section className="space-y-4">
      {/* TOP MODEL SWITCHER BAR — Memilih 7 Model Desain untuk Bagian Ini */}
      

      {/* =====================================================================
            MODEL 01 & 02: HARIMAU 2.5D & CHEETAH 2.5D KEJAR KECEPATAN INTERNET (TANPA PITA PRODUK)
        ===================================================================== */}
      {(activeModel === 'cyber_tiger_speed_25d' ||
            activeModel === 'cyber_cheetah_speed_25d') && (<div className="space-y-4 animate-fadeIn">
          <CyberTigerSpeedNav isLightTheme={isLightTheme} pillars={FOUR_PILLARS} onSelectCategory={scrollToCatalogWithFilter} defaultCharacter={activeModel === 'cyber_cheetah_speed_25d'
                ? 'cheetah_video_25d'
                : 'tiger_25d'}/>
        </div>)}

      {/* =====================================================================
            MODEL 02: KLASIK NODEKPT PRESISI + TICKER (REDESAIN SCREENSHOT)
        ===================================================================== */}
      {activeModel === 'classic_nodekpt_upgraded' && (<div className="space-y-4 animate-fadeIn">
          {/* 4 Connected Horizontal Pillar Box (Exact Layout from Screenshot, Upgraded Aesthetics) */}
          <div className={`rounded-3xl border overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x ${isLightTheme
                ? 'bg-white border-slate-200/90 divide-slate-200/80 shadow-[0_14px_40px_rgba(15,35,65,0.06)]'
                : 'bg-[#0f2341] border-white/15 divide-white/10 shadow-2xl'}`}>
            {FOUR_PILLARS.map((pillar) => (<div key={pillar.id} onClick={() => scrollToCatalogWithFilter(pillar.filterKey)} className={`p-6 flex flex-col justify-between transition-all cursor-pointer group ${isLightTheme ? 'hover:bg-sky-50/50' : 'hover:bg-white/5'}`} role="link" tabIndex={0} onKeyDown={event => {
                if (event.target === event.currentTarget && event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.click();
                }
            }} data-service-hub-destination={pillar.href}>
                <div>
                  {/* Top Row: Illustration + Title + Arrow */}
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="relative shrink-0 group-hover:scale-110 transition-transform">
                        <PillarIllustration type={pillar.id} className="w-12 h-12"/>
                      </div>
                      <div>
                        <h3 className="text-lg font-extrabold tracking-tight flex items-center gap-1.5">
                          <span>{pillar.title}</span>
                        </h3>
                        <span className="text-[10px] font-mono font-semibold text-ryusan-blue">
                          {pillar.stocks}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${mutedText}`}/>
                  </div>

                  {/* Description */}
                  <p className={`text-xs leading-relaxed mb-5 ${mutedText}`}>{pillar.desc}</p>
                </div>

                {/* Bottom Price Row */}
                <div className="flex items-baseline justify-between pt-3 border-t border-slate-200/40 dark:border-white/10">
                  <div className="text-xs">
                    <span className={mutedText}>{pillar.pricePrefix} </span>
                    <span className="text-sm font-extrabold font-mono">{pillar.priceMain}</span>
                    <span className={mutedText}>{pillar.priceUnit}</span>
                  </div>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md ${isLightTheme
                    ? 'bg-slate-100 text-ryusan-gray'
                    : 'bg-[#0a1628] text-cyan-300'}`}>
                    {pillar.hourlyPrice}
                  </span>
                </div>
              </div>))}
          </div>

          {/* Right-Aligned Quick Action Links: Jual VPS -> & Pusat Bantuan -> */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-2">
            <div className={`text-xs flex items-center gap-4 ${mutedText}`}>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500"/> Pilihan layanan
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500"/> QRIS · VA · E-wallet
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500"/> Pusat bantuan
              </span>
            </div>

            <div className="flex items-center gap-5 text-xs font-extrabold">
              <button type="button" onClick={() => onNavigate("/buyer/become-seller")} className="hover:text-ryusan-blue flex items-center gap-1 transition-colors cursor-pointer">
                <span>Jual VPS</span>
                <ArrowRight className="w-3.5 h-3.5"/>
              </button>
              <button type="button" onClick={() => onNavigate("/docs/buyer")} className="hover:text-ryusan-blue flex items-center gap-1 transition-colors cursor-pointer">
                <span>Pusat bantuan</span>
                <ArrowRight className="w-3.5 h-3.5"/>
              </button>
            </div>
          </div>
        </div>)}

      {/* =====================================================================
            MODEL 02: SIMULASI KALKULATOR SPESIFIKASI & RAK SERVER INTERAKTIF
        ===================================================================== */}
      {activeModel === 'interactive_simulator' && (<div className={`p-6 rounded-3xl border grid lg:grid-cols-12 gap-6 items-center animate-fadeIn ${containerSurface}`}>
          {/* Left 7 Cols: Interactive Controls */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-mono font-bold uppercase text-ryusan-orange">
                  // PENCARIAN KONFIGURASI KATALOG
                </span>
                <h3 className="text-xl font-extrabold mt-0.5">
                  Simulasikan Kebutuhan Server Anda Dalam Hitungan Detik
                </h3>
              </div>
              {/* Hourly vs Monthly Toggle */}
              <div className={`p-1 rounded-xl border flex items-center text-xs ${subSurface}`}>
                <button type="button" onClick={() => setSimBilling('hourly')} className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${simBilling === 'hourly' ? 'bg-ryusan-orange text-white' : mutedText}`}>
                  Sewa Per Jam
                </button>
                <button type="button" onClick={() => setSimBilling('monthly')} className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${simBilling === 'monthly' ? 'bg-ryusan-blue text-white' : mutedText}`}>
                  Bulanan
                </button>
              </div>
            </div>

            {/* 1. Pick Pillar Type */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {FOUR_PILLARS.map((p) => {
                const active = simCategory === p.id;
                return (<button key={p.id} type="button" onClick={() => setSimCategory(p.id)} className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${active
                        ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-md'
                        : `${subSurface} hover:border-ryusan-blue/40`}`}>
                    <PillarIllustration type={p.id} className="w-8 h-8 mb-1.5"/>
                    <div className="text-xs font-extrabold">{p.title}</div>
                    <div className={`text-[10px] font-mono ${active ? 'text-cyan-200' : mutedText}`}>
                      {p.priceMain}
                      {p.priceUnit}
                    </div>
                  </button>);
            })}
            </div>

            {/* 2. Sliders for CPU & RAM */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={`p-4 rounded-2xl border space-y-2 ${subSurface}`}>
                <div className="flex justify-between text-xs font-bold">
                  <span>Kapasitas Prosesor (vCPU / Core):</span>
                  <span className="font-mono text-ryusan-blue font-extrabold">
                    {simCpuCores} Core
                  </span>
                </div>
                <input type="range" min={2} max={32} step={2} value={simCpuCores} onChange={(e) => setSimCpuCores(Number(e.target.value))} className="w-full accent-ryusan-blue cursor-pointer" aria-label="Prosesor (vCPU)"/>
                <div className={`flex justify-between text-[10px] font-mono ${mutedText}`}>
                  <span>2 Core</span>
                  <span>16 Core</span>
                  <span>32 Core</span>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border space-y-2 ${subSurface}`}>
                <div className="flex justify-between text-xs font-bold">
                  <span>Memori DDR4 / DDR5 ECC:</span>
                  <span className="font-mono text-ryusan-orange font-extrabold">
                    {simRamGb} GB RAM
                  </span>
                </div>
                <input type="range" min={4} max={128} step={4} value={simRamGb} onChange={(e) => setSimRamGb(Number(e.target.value))} className="w-full accent-ryusan-orange cursor-pointer" aria-label="Memori (GB)"/>
                <div className={`flex justify-between text-[10px] font-mono ${mutedText}`}>
                  <span>4 GB</span>
                  <span>64 GB</span>
                  <span>128 GB</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Simulated Live Server Blade Output */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-gradient-to-br from-[#07152b] via-[#0d2244] to-[#051020] text-white p-6 border border-cyan-400/30 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"/>
                  <span className="text-xs font-mono font-bold text-cyan-300 uppercase">
                    ESTIMASI DARI KATALOG
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10">
                  Simulasi
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-white/70">Estimasi Biaya Sewa:</div>
                <div className="text-3xl font-extrabold font-mono text-amber-300" data-service-hub-estimate>
                  {getSimulatedPrice()}
                </div>
                <div className="text-[11px] text-emerald-300">
                  Detail layanan mengikuti paket yang dipilih.
                </div>
              </div>

              {/* Simulated Telemetry Bars */}
              <div className="space-y-2 bg-black/30 p-3.5 rounded-2xl border border-white/10 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-white/70">Ilustrasi kapasitas disk:</span>
                  <span className="text-cyan-300 font-bold">{simRamGb * 15} GB NVMe Gen4</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/70">Ilustrasi IOPS:</span>
                  <span className="text-emerald-300 font-bold">
                    {(simCpuCores * 65000).toLocaleString('id-ID')} IOPS
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/70">Metode Pembayaran:</span>
                  <span className="text-white">QRIS • VA Bank • E-Wallet</span>
                </div>
              </div>

              <button type="button" onClick={() => onFindConfiguration(simCategory, simCpuCores, simRamGb, simBilling)} className="w-full py-3.5 px-5 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer">
                <span>Lihat penawaran di katalog</span>
                <ArrowRight className="w-4 h-4"/>
              </button>
            </div>
          </div>
        </div>)}

      {/* =====================================================================
            MODEL 03: LIVE ORDER FEED & NOTIFIKASI AKTIVITAS REAL-TIME
        ===================================================================== */}
      {activeModel === 'live_notification_feed' && (<div className="grid lg:grid-cols-12 gap-5 animate-fadeIn">
          {/* Left 7 Cols: 2x2 Interactive Pillar Cards */}
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-3.5">
            {FOUR_PILLARS.map((pillar) => (<div key={pillar.id} onClick={() => scrollToCatalogWithFilter(pillar.filterKey)} className={`p-5 rounded-3xl border flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-0.5 hover:border-ryusan-blue ${containerSurface}`} role="link" tabIndex={0} onKeyDown={event => {
                if (event.target === event.currentTarget && event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.click();
                }
            }} data-service-hub-destination={pillar.href}>
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <PillarIllustration type={pillar.id} className="w-11 h-11"/>
                    <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"/>
                      {pillar.stocks}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold">{pillar.title}</h3>
                  <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>{pillar.desc}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/30 flex items-center justify-between">
                  <div>
                    <span className={`text-[11px] ${mutedText}`}>{pillar.pricePrefix} </span>
                    <span className="text-sm font-extrabold font-mono text-ryusan-blue">
                      {pillar.priceMain}
                    </span>
                    <span className={`text-[11px] ${mutedText}`}>{pillar.priceUnit}</span>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-ryusan-orange"/>
                </div>
              </div>))}
          </div>

          {/* Right 5 Cols: Live Notification & Order Feed Center */}
          <div className={`lg:col-span-5 p-5 rounded-3xl border flex flex-col justify-between ${containerSurface}`}>
            <div>
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/30">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-ryusan-orange/15 text-ryusan-orange flex items-center justify-center">
                    <Bell className="w-4 h-4 animate-bounce"/>
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold">
                      Penawaran Layanan & Seller
                    </h4>
                    <p className={`text-[10px] ${mutedText}`}>
                      Ketersediaan dari katalog publik NodeKPT
                    </p>
                  </div>
                </div>

                <button type="button" onClick={triggerSimulatedNotification} className="px-2.5 py-1.5 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                  <Sparkles className="w-3 h-3"/>
                  <span>Penawaran lainnya</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {liveFeedItems.map((item) => (<div key={item.id} onClick={() => scrollToCatalogWithFilter(item.cat)} className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all hover:border-ryusan-blue ${subSurface}`} role="link" tabIndex={0} onKeyDown={event => {
                if (event.target === event.currentTarget && event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.click();
                }
            }}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="font-extrabold">{item.user}</span>
                        <span className={`text-[10px] ${mutedText}`}>({item.city})</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-bold">
                          {item.badge}
                        </span>
                      </div>
                      <div className="text-xs font-semibold truncate mt-0.5">{item.action}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold font-mono text-ryusan-orange">
                        {item.price}
                      </div>
                      <div className={`text-[10px] ${mutedText}`}>{item.time}</div>
                    </div>
                  </div>))}
              </div>
            </div>

            <div className={`mt-3 pt-3 border-t border-slate-200/30 flex items-center justify-between text-[11px] ${mutedText}`}>
              <span>Penawaran dari katalog publik</span>
              <span className="font-bold text-ryusan-blue">Lihat detail layanan</span>
            </div>
          </div>
        </div>)}

      {/* =====================================================================
            MODEL 04: DAFTAR TABEL SPESIFIKASI & PERBANDINGAN CEPAT (LIST MODE)
        ===================================================================== */}
      {activeModel === 'spec_list_ledger' && (<div className={`rounded-3xl border overflow-hidden animate-fadeIn ${containerSurface}`}>
          {/* Top Filter Header */}
          <div className={`p-4 sm:p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${subSurface}`}>
            <div>
              <h3 className="text-base font-extrabold">
                Daftar Lengkap Layanan & Penawaran Marketplace NodeKPT
              </h3>
              <p className={`text-xs ${mutedText}`}>
                Bandingkan harga per jam, bulanan, maupun sekali bayar sesuai katalog.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'vps', label: 'Cloud VPS' },
                { id: 'baremetal', label: 'Bare Metal & Dedicated' },
                { id: 'proxy', label: 'Residential Proxy' },
            ].map((tab) => (<button key={tab.id} type="button" onClick={() => setLedgerFilter(tab.id)} className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${ledgerFilter === tab.id
                    ? 'bg-ryusan-blue text-white shadow-sm'
                    : `${containerSurface} opacity-80 hover:opacity-100`}`}>
                  {tab.label}
                </button>))}
            </div>
          </div>

          {/* Structured List Rows */}
          <div className="divide-y divide-slate-200/40 dark:divide-white/10">
            {MINI_DEAL_TICKER.filter((d) => ledgerFilter === 'all' || d.category === ledgerFilter || (ledgerFilter === 'baremetal' && d.category === 'dedicated')).map((deal) => (<div key={deal.id} onClick={() => onSelectProduct(deal.href)} className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer transition-colors ${isLightTheme ? 'hover:bg-sky-50/60' : 'hover:bg-white/5'}`} role="link" tabIndex={0} onKeyDown={event => {
                if (event.target === event.currentTarget && event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.click();
                }
            }} data-service-hub-destination={deal.href}>
                <div className="flex items-center gap-3.5">
                  <PillarIllustration type={deal.typeIcon} className="w-10 h-10 shrink-0"/>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold">{deal.title}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-ryusan-blue/10 text-ryusan-blue font-bold">
                        {deal.status}
                      </span>
                    </div>
                    <div className={`text-xs flex items-center gap-2 mt-0.5 ${mutedText}`}>
                      <span>
                        {deal.flag} {deal.location}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <BadgeCheck className="w-3.5 h-3.5 text-emerald-500"/>
                        {deal.seller}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5">
                  <div className="text-left sm:text-right">
                    <span className={`text-[10px] block ${mutedText}`}>{deal.prefix}</span>
                    <span className="text-base font-extrabold font-mono text-ryusan-orange">
                      {deal.price}
                    </span>
                    <span className={`text-xs ${mutedText}`}> {deal.unit}</span>
                  </div>

                  <button type="button" className="px-4 py-2 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <span>Pilih</span>
                    <ArrowRight className="w-3.5 h-3.5"/>
                  </button>
                </div>
              </div>))}
          </div>
        </div>)}

      {/* =====================================================================
            MODEL 05: VISUAL IMAGE HARDWARE BANNER & GALERI PRODUK
        ===================================================================== */}
      {activeModel === 'visual_image_cards' && (<div className="space-y-4 animate-fadeIn">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FOUR_PILLARS.map((pillar) => (<div key={pillar.id} onClick={() => scrollToCatalogWithFilter(pillar.filterKey)} className={`group rounded-3xl border overflow-hidden cursor-pointer transition-all hover:-translate-y-1 ${containerSurface}`} role="link" tabIndex={0} onKeyDown={event => {
                if (event.target === event.currentTarget && event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.click();
                }
            }} data-service-hub-destination={pillar.href}>
                {/* Top Datacenter Photo Banner */}
                <div className="relative h-36 overflow-hidden bg-[#0a1628]">
                  <img src={pillar.image} alt={pillar.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0a1628] via-[#0a1628]/40 to-transparent"/>
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-white text-[10px] font-mono font-bold border border-white/15">
                    {pillar.badge}
                  </span>
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-white">
                    <div>
                      <h3 className="text-lg font-extrabold leading-none">{pillar.title}</h3>
                      <span className="text-[10px] text-cyan-300 font-mono">{pillar.stocks}</span>
                    </div>
                    <PillarIllustration type={pillar.id} className="w-9 h-9"/>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 space-y-3">
                  <p className={`text-xs leading-relaxed line-clamp-2 ${mutedText}`}>
                    {pillar.desc}
                  </p>
                  <div className="pt-2 border-t border-slate-200/40 dark:border-white/10 flex items-center justify-between">
                    <div>
                      <span className={`text-[10px] ${mutedText}`}>{pillar.pricePrefix} </span>
                      <span className="text-sm font-extrabold font-mono text-ryusan-blue">
                        {pillar.priceMain}
                      </span>
                      <span className={`text-[10px] ${mutedText}`}>{pillar.priceUnit}</span>
                    </div>
                    <span className="w-7 h-7 rounded-full bg-ryusan-blue/10 text-ryusan-blue flex items-center justify-center group-hover:bg-ryusan-blue group-hover:text-white transition-colors">
                      <ArrowRight className="w-3.5 h-3.5"/>
                    </span>
                  </div>
                </div>
              </div>))}
          </div>
        </div>)}

      {/* =====================================================================
            MODEL 06: BENTO GRID ECOSYSTEM & PORTAL JADI SELLER
        ===================================================================== */}
      {activeModel === 'bento_marketplace' && (<div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fadeIn">
          {/* Main Cloud VPS & RDP Bento (5 cols) */}
          <div onClick={() => scrollToCatalogWithFilter('vps')} className="lg:col-span-5 rounded-3xl p-6 bg-gradient-to-br from-ryusan-blue via-ryusan-blue-dark to-[#0a1628] text-white cursor-pointer flex flex-col justify-between shadow-xl relative overflow-hidden group" role="link" tabIndex={0} onKeyDown={event => {
            if (event.target === event.currentTarget && event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.click();
            }
        }}>
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold">
                  CLOUD VPS & RDP
                </span>
                <h3 className="text-2xl font-extrabold mt-3">Cloud VPS & RDP Ryzen</h3>
                <p className="text-xs text-white/80 mt-1 max-w-sm leading-relaxed">
                  Temukan konfigurasi server virtual sesuai kebutuhan. Mulai{' '}
                  <strong>{FOUR_PILLARS[0].priceMain}{FOUR_PILLARS[0].priceUnit}</strong>.
                </p>
              </div>
              <PillarIllustration type="vps" className="w-14 h-14 shrink-0"/>
            </div>

            <div className="mt-6 pt-4 border-t border-white/15 flex items-center justify-between text-xs">
              <span className="font-mono text-cyan-300">Lokasi mengikuti paket</span>
              <span className="font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                Lihat katalog <ArrowRight className="w-4 h-4"/>
              </span>
            </div>
          </div>

          {/* Middle Bare Metal & Dedicated Seller (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div onClick={() => scrollToCatalogWithFilter('baremetal')} className={`p-5 rounded-3xl border flex-1 cursor-pointer flex items-center justify-between gap-3 hover:border-ryusan-blue transition-all ${containerSurface}`} role="link" tabIndex={0} onKeyDown={event => {
            if (event.target === event.currentTarget && event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.click();
            }
        }}>
              <div>
                <div className="text-[10px] font-mono font-bold text-ryusan-blue uppercase">
                  OFFICIAL & SELLER HARDWARE
                </div>
                <h4 className="text-base font-extrabold mt-0.5">Bare Metal & Dedicated</h4>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Mulai <strong>{FOUR_PILLARS[1].priceMain}{FOUR_PILLARS[1].priceUnit}</strong> atau <strong>{FOUR_PILLARS[1].hourlyPrice}</strong>
                </p>
              </div>
              <PillarIllustration type="dedicated" className="w-12 h-12 shrink-0"/>
            </div>

            <div onClick={() => scrollToCatalogWithFilter('proxy')} className={`p-5 rounded-3xl border flex-1 cursor-pointer flex items-center justify-between gap-3 hover:border-ryusan-blue transition-all ${containerSurface}`} role="link" tabIndex={0} onKeyDown={event => {
            if (event.target === event.currentTarget && event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.click();
            }
        }}>
              <div>
                <div className="text-[10px] font-mono font-bold text-emerald-500 uppercase">
                  LAYANAN PROXY
                </div>
                <h4 className="text-base font-extrabold mt-0.5">Residential Proxy ISP</h4>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Mulai <strong>{FOUR_PILLARS[3].priceMain}{FOUR_PILLARS[3].priceUnit}</strong>
                </p>
              </div>
              <PillarIllustration type="proxy" className="w-12 h-12 shrink-0"/>
            </div>
          </div>

          {/* Right 3 Cols: Jual VPS / Jadi Seller Card */}
          <div className={`lg:col-span-3 p-5 rounded-3xl border flex flex-col justify-between ${isLightTheme
                ? 'bg-gradient-to-b from-amber-50 to-orange-50/60 border-orange-200 text-ryusan-dark'
                : 'bg-gradient-to-b from-amber-500/15 to-orange-600/10 border-amber-400/30 text-white'}`}>
            <div>
              <div className="w-10 h-10 rounded-2xl bg-ryusan-orange text-white flex items-center justify-center mb-3 shadow-md">
                <Store className="w-5 h-5"/>
              </div>
              <h4 className="text-base font-extrabold">Punya Server Nganggur? Jual di NodeKPT!</h4>
              <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                Daftarkan toko dan tawarkan layanan server Anda melalui NodeKPT.
              </p>
            </div>
            <button type="button" onClick={() => onNavigate("/buyer/become-seller")} className="mt-4 w-full py-2.5 px-4 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm">
              <span>Daftar Jadi Seller</span>
              <ArrowRight className="w-3.5 h-3.5"/>
            </button>
          </div>
        </div>)}

      {/* =====================================================================
            MODEL 07: SIMULASI PANEL CONSOLE, RESTART & REINSTALL OS
            (Menghidupkan kartu Console/Restart/Reinstall OS di kanan atas screenshot)
        ===================================================================== */}
      {activeModel === 'hourly_cloud_console' && (<div className={`p-6 rounded-3xl border grid lg:grid-cols-12 gap-6 items-center animate-fadeIn ${containerSurface}`}>
          {/* Left 6 Cols: Interactive Mini Cloud Control Card (Exact match to top-right of screenshot!) */}
          <div className="lg:col-span-6">
            <div className={`p-5 rounded-3xl border shadow-xl space-y-4 ${isLightTheme
                ? 'bg-white border-slate-200 text-ryusan-dark'
                : 'bg-[#081528] border-cyan-400/25 text-white'}`}>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className={mutedText}>
                  {selectedConsoleOs} · 2 vCPU · 4 GB · 60 GB NVMe
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold text-[10px]">
                  ● SIMULASI
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-y border-slate-200/50 dark:border-white/10">
                <span className={`text-xs ${mutedText}`}>IP contoh</span>
                <span className="text-sm font-mono font-extrabold text-ryusan-blue">
                  203.0.113.24
                </span>
              </div>

              {/* Interactive Console / Restart / Reinstall OS Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={() => setConsoleActionState(consoleActionState === 'console' ? 'idle' : 'console')} className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${consoleActionState === 'console'
                ? 'bg-ryusan-blue text-white border-ryusan-blue'
                : `${subSurface} hover:border-ryusan-blue`}`}>
                  <Terminal className="w-3.5 h-3.5"/>
                  <span>&gt;_ Console</span>
                </button>

                <button type="button" onClick={() => setConsoleActionState('restarting')} className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${consoleActionState === 'restarting'
                ? 'bg-amber-500 text-white border-amber-500'
                : `${subSurface} hover:border-ryusan-blue`}`}>
                  <RefreshCw className={`w-3.5 h-3.5 ${consoleActionState === 'restarting' ? 'animate-spin' : ''}`}/>
                  <span>Restart</span>
                </button>

                <button type="button" onClick={() => setConsoleActionState(consoleActionState === 'reinstalling' ? 'idle' : 'reinstalling')} className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${consoleActionState === 'reinstalling'
                ? 'bg-ryusan-orange text-white border-ryusan-orange'
                : `${subSurface} hover:border-ryusan-blue`}`}>
                  <RefreshCw className="w-3.5 h-3.5"/>
                  <span>Reinstall OS</span>
                </button>
              </div>

              {/* Dynamic Interactive Feedback Box */}
              {consoleActionState === 'console' && (<div className="p-3.5 rounded-2xl bg-[#050d1a] text-emerald-300 font-mono text-[11px] space-y-1 border border-emerald-500/30">
                  <div>root@nodekpt-vm:~# uptime</div>
                  <div className="text-slate-300">
                    14:22:09 up 48 days, 1 user, load average: 0.02, 0.04, 0.01
                  </div>
                  <div>root@nodekpt-vm:~# ping -c 1 iix.jakarta.id → 1.4ms</div>
                </div>)}

              {consoleActionState === 'restarting' && (<div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-500 flex items-center justify-between">
                  <span>✓ Simulasi restart sedang ditampilkan.</span>
                  <button type="button" onClick={() => setConsoleActionState('idle')} className="underline text-[11px] cursor-pointer">
                    Tutup
                  </button>
                </div>)}

              {consoleActionState === 'reinstalling' && (<div className={`p-3.5 rounded-2xl border space-y-2 ${subSurface}`}>
                  <div className="text-xs font-bold">Pilih OS untuk simulasi:</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                    'Ubuntu 24.04 LTS',
                    'Debian 12 Bookworm',
                    'Windows Server 2022 RDP',
                    'AlmaLinux 9',
                ].map((os) => (<button key={os} type="button" onClick={() => {
                        setSelectedConsoleOs(os);
                        setConsoleActionState('idle');
                    }} className={`p-2 rounded-lg text-[11px] font-bold border text-left cursor-pointer ${selectedConsoleOs === os
                        ? 'bg-ryusan-blue text-white border-ryusan-blue'
                        : containerSurface}`}>
                        {os}
                      </button>))}
                  </div>
                </div>)}
            </div>
          </div>

          {/* Right 6 Cols: 4 Compact Pillar Cards */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-3">
            {FOUR_PILLARS.map((p) => (<div key={p.id} onClick={() => scrollToCatalogWithFilter(p.filterKey)} className={`p-4 rounded-2xl border cursor-pointer hover:border-ryusan-blue transition-all ${subSurface}`} role="link" tabIndex={0} onKeyDown={event => {
                if (event.target === event.currentTarget && event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.click();
                }
            }} data-service-hub-destination={p.href}>
                <div className="flex items-center justify-between mb-2">
                  <PillarIllustration type={p.id} className="w-9 h-9"/>
                  <span className="text-xs font-extrabold font-mono text-ryusan-blue">
                    {p.priceMain}
                    <span className={`text-[10px] font-normal ${mutedText}`}>{p.priceUnit}</span>
                  </span>
                </div>
                <div className="text-sm font-extrabold">{p.title}</div>
                <div className={`text-[11px] mt-0.5 line-clamp-1 ${mutedText}`}>{p.desc}</div>
              </div>))}
          </div>
        </div>)}
    </section>);
};
