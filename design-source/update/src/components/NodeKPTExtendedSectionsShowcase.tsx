import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Check,
  Server,
  Cpu,
  Globe,
  ShieldCheck,
  Zap,
  Terminal,
  Clock,
  Sparkles,
  Layers,
  Search,
  Sliders,
  DollarSign,
  Copy,
  ChevronRight,
  Monitor,
  Gamepad2,
  Bot,
  ShoppingBag,
  GraduationCap,
  Network,
  CreditCard,
  QrCode,
  Wallet,
  Play,
  RotateCcw,
  Plus,
  Radio,
  Flame,
} from 'lucide-react';

export type VisualArtStyle =
  | 'anime_webtoon'
  | 'glass_3d'
  | 'isometric_25d'
  | 'minimal_saas';

interface NodeKPTExtendedSectionsShowcaseProps {
  isLightTheme: boolean;
  onFilterCategory?: (category: string) => void;
  onFilterSearch?: (query: string) => void;
  onOpenOrderModal?: () => void;
}

export const NodeKPTExtendedSectionsShowcase: React.FC<
  NodeKPTExtendedSectionsShowcaseProps
> = ({ isLightTheme, onFilterCategory, onFilterSearch, onOpenOrderModal }) => {
  // Active Visual Art Direction (Anime/Webtoon vs 3D Glass vs 2.5D Isometric vs Minimalist SaaS)
  const [artStyle, setArtStyle] = useState<VisualArtStyle>('anime_webtoon');

  // Active Sub-Section Tab for Quick In-Page Anchor Navigation
  const [activeSection, setActiveSection] = useState<
    'all' | 'use_cases' | 'features' | 'how_it_works' | 'seller' | 'payment'
  >('all');

  // How It Works Active Interactive Step (1..4)
  const [activeStep, setActiveStep] = useState<number>(1);

  // Seller Calculator RAM Slider state (GB)
  const [sellerRam, setSellerRam] = useState<number>(32);
  const [sellerCores, setSellerCores] = useState<number>(8);
  const [copiedSSH, setCopiedSSH] = useState<boolean>(false);

  // Use Case Quick Filter Helper
  const handleSelectUseCase = (keyword: string, category: string) => {
    if (onFilterCategory) onFilterCategory(category);
    if (onFilterSearch) onFilterSearch(keyword);
    document.getElementById('katalog-grid-utama')?.scrollIntoView({ behavior: 'smooth' });
  };

  const copySSHCommand = () => {
    navigator.clipboard.writeText('curl -sSL https://nodekpt.com/install-node.sh | bash');
    setCopiedSSH(true);
    setTimeout(() => setCopiedSSH(false), 2500);
  };

  // Monthly passive income estimate formula
  const estimatedIncome = Math.round((sellerRam * 25000 + sellerCores * 45000) * 0.85);

  return (
    <div className="space-y-16 py-6">
      {/* =========================================================================
          CONTROL BAR: VISUAL ART DIRECTION SWITCHER (ANIME / 3D / 2.5D / MINIMAL)
      ========================================================================= */}
      <div
        className={`p-5 sm:p-6 rounded-3xl border shadow-md transition-all ${
          isLightTheme
            ? 'bg-gradient-to-r from-white via-[#f0f6ff] to-white border-blue-200/80 text-ryusan-dark'
            : 'bg-gradient-to-r from-[#0c1a2e] via-[#0f2341] to-[#0c1a2e] border-white/10 text-white'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-ryusan-blue/10 text-ryusan-blue mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Redesain Ekosistem NodeKPT.com</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Eksplorasi Desain 5 Bagian Halaman Utama
            </h2>
            <p className={`text-xs sm:text-sm mt-1 max-w-2xl ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
              Bandingkan tampilan <strong className="text-ryusan-blue">Use Cases</strong>,{' '}
              <strong className="text-emerald-500">Fitur Kunci</strong>,{' '}
              <strong className="text-amber-500">4 Langkah Pesan</strong>,{' '}
              <strong className="text-purple-500">Monetisasi Seller</strong>, dan{' '}
              <strong className="text-sky-500">Metode Bayar</strong> dengan 4 kombinasi gaya visual:
            </p>
          </div>

          {/* Visual Style Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 self-start lg:self-auto shrink-0">
            {[
              {
                id: 'anime_webtoon',
                label: 'Anime / Webtoon Tech',
                icon: '⚡',
                badge: 'Populer',
              },
              {
                id: 'glass_3d',
                label: '3D Clay / Glass Tech',
                icon: '🔮',
                badge: 'Modern',
              },
              {
                id: 'isometric_25d',
                label: '2.5D Isometric Cyber',
                icon: '📐',
                badge: 'Teknis',
              },
              {
                id: 'minimal_saas',
                label: 'Minimalist Clean SaaS',
                icon: '💎',
                badge: 'Elegan',
              },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setArtStyle(st.id as VisualArtStyle)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  artStyle === st.id
                    ? 'bg-ryusan-orange text-white shadow-md shadow-orange-500/25 scale-[1.02]'
                    : isLightTheme
                    ? 'text-slate-700 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <span>{st.icon}</span>
                <span>{st.label}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-full font-semibold ${
                    artStyle === st.id
                      ? 'bg-black/20 text-white'
                      : 'bg-ryusan-blue/10 text-ryusan-blue'
                  }`}
                >
                  {st.badge}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* In-page quick jump pills */}
        <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-black/5 dark:border-white/10 text-xs">
          <span className="font-semibold text-slate-400">Lompat Cepat ke Bagian:</span>
          {[
            { id: 'all', label: 'Tampilkan Semua (5 Bagian)' },
            { id: 'use_cases', label: '1. Mau Dipakai Untuk Apa?' },
            { id: 'features', label: '2. Fitur & Keunggulan Server' },
            { id: 'how_it_works', label: '3. 4 Langkah Cara Pesan' },
            { id: 'seller', label: '4. Jual VPS (Seller Hub)' },
            { id: 'payment', label: '5. Metode Pembayaran' },
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id as any)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeSection === sec.id
                  ? 'bg-ryusan-blue text-white font-bold'
                  : isLightTheme
                  ? 'bg-white border border-gray-200 text-slate-700 hover:bg-slate-50'
                  : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>
      </div>

      {/* =========================================================================
          BAGIAN 1: "MAU DIPAKAI UNTUK APA? (6 USE CASES)" (Screenshot firefox_nttp1XDm0V)
      ========================================================================= */}
      {(activeSection === 'all' || activeSection === 'use_cases') && (
        <section
          id="section-use-cases"
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-all relative overflow-hidden ${
            isLightTheme
              ? 'bg-white border-slate-200/80 text-ryusan-dark'
              : 'bg-[#0b172a] border-white/10 text-white'
          }`}
        >
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-black/5 dark:border-white/10">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold text-ryusan-blue uppercase tracking-wider mb-2">
                <span className="w-2 h-2 rounded-full bg-ryusan-blue animate-pulse" />
                <span>Bagian 01 · Rekomendasi Kasus Penggunaan</span>
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-[10px]">
                  Mode Visual: {artStyle.toUpperCase()}
                </span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Mau dipakai untuk apa?
              </h3>
              <p className={`text-xs sm:text-sm mt-1 max-w-xl ${isLightTheme ? 'text-slate-500' : 'text-slate-400'}`}>
                Beberapa hal populer yang biasa dijalankan pengguna di Cloud VPS atau Dedicated Server NodeKPT.
                Klik salah satu kartu untuk langsung memfilter paket yang sesuai.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                document.getElementById('katalog-grid-utama')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-ryusan-blue hover:text-ryusan-orange transition-colors self-start md:self-auto cursor-pointer"
            >
              <span>Lihat semua paket VPS & Dedicated</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 6 Use Case Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                id: 'web_store',
                category: 'vps',
                title: 'Website & Toko Online',
                desc: 'WordPress, WooCommerce, Laravel, atau toko online mandiri. Server cepat dengan koneksi OpenIXP langsung ke pengunjung Indonesia.',
                recSpec: '2 vCPU · 4 GB RAM · NVMe',
                tags: ['WordPress', 'Laravel', 'Node.js'],
                color: 'from-amber-500 to-orange-500',
                animeMascot: '👩‍💼 E-Commerce Heroine',
                animeQuote: 'Toko online online 24 jam nonstop tanpa lemot!',
                isometricIcon: '🏬',
              },
              {
                id: 'bot_auto',
                category: 'vps',
                title: 'Bot & Otomasi 24/7',
                desc: 'Bot Telegram, WhatsApp Gateway, Web Scraper, dan scheduled cron job yang selalu aktif meskipun laptop atau PC pribadi Anda mati.',
                recSpec: '1 vCPU · 2 GB RAM · Ringan',
                tags: ['Telegram Bot', 'Python', 'Cronjobs'],
                color: 'from-cyan-500 to-blue-600',
                animeMascot: '🤖 Cyber Bot Companion',
                animeQuote: 'Tugas otomatis beres bahkan saat kamu tidur nyenyak!',
                isometricIcon: '⚙️',
              },
              {
                id: 'game_server',
                category: 'baremetal',
                title: 'Server Game & Komunitas',
                desc: 'Minecraft SMP/Bungee, Palworld, FiveM GTA, CS2, dan Discord bot. Anti-DDoS terintegrasi mencegah lag akibat serangan jaringan.',
                recSpec: '4-8 vCPU · 16 GB RAM · High Clock',
                tags: ['Minecraft', 'FiveM', 'Palworld'],
                color: 'from-purple-500 to-indigo-600',
                animeMascot: '🎮 Pro Gamer Chibi',
                animeQuote: 'Ping super rendah, anti-DDoS, mabar tanpa batas!',
                isometricIcon: '🕹️',
              },
              {
                id: 'remote_desktop',
                category: 'vps',
                title: 'Remote Desktop Windows (RDP)',
                desc: 'Windows Server 2019/2022 lewat RDP. Jalankan software trading Forex/Crypto (MT4/MT5), browsing bot, dan emulator tanpa boros kuota rumah.',
                recSpec: '4 vCPU · 8 GB RAM · Win Server',
                tags: ['Forex MT4/5', 'Windows RDP', 'SEO Tools'],
                color: 'from-blue-500 to-sky-600',
                animeMascot: '📈 Cyber Analyst Mascot',
                animeQuote: 'Trading jalan terus dengan uptime 99.9% server!',
                isometricIcon: '🖥️',
              },
              {
                id: 'vpn_proxy',
                category: 'proxy',
                title: 'VPN Pribadi & ISP Proxy',
                desc: 'Pasang WireGuard, OpenVPN, Outline, atau gunakan Residential Proxy murni ISP Indonesia untuk akses aman dan riset multi-akun tanpa blokir.',
                recSpec: '1 vCPU · 1 GB RAM · 1 Gbps Bandwidth',
                tags: ['WireGuard', 'Residential ISP', 'Bypass Block'],
                color: 'from-emerald-500 to-teal-600',
                animeMascot: '🛡️ Cyber Ninja Protector',
                animeQuote: 'IP murni ISP lokal, koneksi terenkripsi & privat!',
                isometricIcon: '🔒',
              },
              {
                id: 'learn_dev',
                category: 'vps',
                title: 'Belajar & Development Lab',
                desc: 'Server Linux dengan Full Root Access untuk uji coba Docker, Kubernetes, CI/CD pipeline, backend Go/Rust/Python, dan persiapan sertifikasi.',
                recSpec: '2 vCPU · 4 GB RAM · Full Root',
                tags: ['Docker', 'DevOps', 'Full Root SSH'],
                color: 'from-rose-500 to-pink-600',
                animeMascot: '🧑‍💻 Anime Tech Prodigy',
                animeQuote: 'Lab eksperimen bebas tanpa takut laptop error!',
                isometricIcon: '💻',
              },
            ].map((item, idx) => (
              <div
                key={item.id}
                onClick={() => handleSelectUseCase(item.title, item.category)}
                className={`group relative p-6 rounded-2xl border transition-all duration-300 cursor-pointer hover:shadow-xl hover:-translate-y-1 ${
                  isLightTheme
                    ? 'bg-slate-50/70 hover:bg-white border-slate-200 hover:border-ryusan-blue/50'
                    : 'bg-[#0f2341]/60 hover:bg-[#132c52] border-white/10 hover:border-ryusan-blue/50'
                }`}
              >
                {/* Visual Art Rendering depending on artStyle */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  {artStyle === 'anime_webtoon' && (
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${item.color} flex items-center justify-center text-2xl shadow-md shadow-blue-500/10 group-hover:scale-110 transition-transform`}
                      >
                        {idx === 0 && '🛍️'}
                        {idx === 1 && '🤖'}
                        {idx === 2 && '🎮'}
                        {idx === 3 && '💻'}
                        {idx === 4 && '🌐'}
                        {idx === 5 && '🚀'}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-ryusan-orange block">
                          {item.animeMascot}
                        </span>
                        <span className="text-xs italic text-slate-500 dark:text-slate-400">
                          "{item.animeQuote}"
                        </span>
                      </div>
                    </div>
                  )}

                  {artStyle === 'glass_3d' && (
                    <div className="relative">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-white/30 to-white/5 backdrop-blur-md border border-white/30 dark:border-white/20 shadow-inner flex items-center justify-center text-3xl group-hover:rotate-6 transition-transform">
                        {idx === 0 && '🏬'}
                        {idx === 1 && '⚡'}
                        {idx === 2 && '🕹️'}
                        {idx === 3 && '🖥️'}
                        {idx === 4 && '🛡️'}
                        {idx === 5 && '💡'}
                      </div>
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
                    </div>
                  )}

                  {artStyle === 'isometric_25d' && (
                    <div className="w-14 h-14 rounded-xl bg-slate-900 border border-cyan-500/30 flex items-center justify-center text-2xl shadow-[0_0_15px_rgba(6,182,212,0.2)] font-mono text-cyan-400">
                      {item.isometricIcon}
                    </div>
                  )}

                  {artStyle === 'minimal_saas' && (
                    <div className="w-11 h-11 rounded-xl bg-ryusan-blue/10 text-ryusan-blue flex items-center justify-center font-bold text-sm">
                      0{idx + 1}
                    </div>
                  )}

                  <span className="text-[11px] font-mono text-slate-400 px-2 py-0.5 rounded bg-black/5 dark:bg-white/5">
                    {item.recSpec.split('·')[0]}
                  </span>
                </div>

                <h4 className="text-lg font-bold group-hover:text-ryusan-blue transition-colors mb-2">
                  {item.title}
                </h4>
                <p className={`text-xs leading-relaxed mb-4 ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
                  {item.desc}
                </p>

                {/* Tags and Action */}
                <div className="pt-3 border-t border-black/5 dark:border-white/10 flex items-center justify-between">
                  <div className="flex flex-wrap gap-1">
                    {item.tags.map((tg, tIdx) => (
                      <span
                        key={tIdx}
                        className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-ryusan-blue/10 text-ryusan-blue dark:text-cyan-300"
                      >
                        {tg}
                      </span>
                    ))}
                  </div>

                  <div className="w-7 h-7 rounded-full bg-ryusan-blue/10 group-hover:bg-ryusan-orange group-hover:text-white text-ryusan-blue flex items-center justify-center transition-colors">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* =========================================================================
          BAGIAN 2: "SEMUA YANG KAMU BUTUHKAN (KEY FEATURES)" (Screenshot firefox_jo2wTchApt)
      ========================================================================= */}
      {(activeSection === 'all' || activeSection === 'features') && (
        <section
          id="section-features"
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-all ${
            isLightTheme
              ? 'bg-gradient-to-b from-[#f8fbff] to-white border-slate-200/80 text-ryusan-dark'
              : 'bg-gradient-to-b from-[#0e1d33] to-[#0a1628] border-white/10 text-white'
          }`}
        >
          <div className="grid lg:grid-cols-12 gap-8 items-center mb-6">
            {/* Left Column: Big Headline & Interactive Status Badge */}
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-500 uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>Bagian 02 · Arsitektur Infrastruktur</span>
              </div>
              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Semua yang kamu butuhkan untuk{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-ryusan-blue to-cyan-500">
                  menjalankan server.
                </span>
              </h3>
              <p className={`text-sm leading-relaxed ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
                NodeKPT didesain untuk developer, pemilik bisnis, dan sysadmin Indonesia yang menginginkan keandalan tinggi tanpa kerumitan administrasi yang berbelit.
              </p>

              {/* Visual Decorative Widget */}
              <div
                className={`p-5 rounded-2xl border ${
                  isLightTheme
                    ? 'bg-white border-blue-100 shadow-sm'
                    : 'bg-[#12243d] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span>Global Edge Health Check</span>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-500 font-bold">
                    99.98% UPTIME
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                  <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5">
                    <span className="text-[10px] text-slate-400 block">OpenIXP JKT</span>
                    <strong className="text-emerald-500">1.8 ms</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5">
                    <span className="text-[10px] text-slate-400 block">Equinix SG</span>
                    <strong className="text-cyan-500">9.4 ms</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5">
                    <span className="text-[10px] text-slate-400 block">Mitigasi DDoS</span>
                    <strong className="text-amber-500">1.2 Tbps</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: 2x3 Bento Feature Grid */}
            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
              {[
                {
                  title: 'Aktif dalam hitungan menit',
                  desc: 'Produk dengan provisioning otomatis langsung aktif begitu pembayaranmu masuk — tanpa menunggu admin manual.',
                  icon: Zap,
                  accent: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
                  badge: '< 45 Detik',
                },
                {
                  title: 'Bayar dengan cara lokal',
                  desc: 'QRIS statis & dinamis, Virtual Account Bank (BCA, BRI, BNI, Mandiri) dan e-wallet (DANA, GoPay, ShopeePay, OVO).',
                  icon: Wallet,
                  accent: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
                  badge: 'Instant QRIS',
                },
                {
                  title: 'Kontrol penuh di dashboard',
                  desc: 'Start, stop, reboot server, akses web VNC console, serta ganti OS Ubuntu, Debian, AlmaLinux atau Windows kapan saja.',
                  icon: Terminal,
                  accent: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
                  badge: 'Web VNC Console',
                },
                {
                  title: '23 Lokasi server global',
                  desc: 'Pilih lokasi datacenter terdekat dengan target pengunjungmu — di Indonesia, Singapura, Jepang, Jerman, Finlandia & USA.',
                  icon: Globe,
                  accent: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20',
                  badge: 'Tier-3 Datacenter',
                },
                {
                  title: 'Tambah spek kapan saja',
                  desc: 'Upgrade CPU, RAM, atau kapasitas penyimpanan NVMe secara seamless tanpa perlu memindahkan file atau konfigurasi IP.',
                  icon: Plus,
                  accent: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
                  badge: 'Zero Re-deploy',
                },
                {
                  title: 'Perlindungan Anti-DDoS',
                  desc: 'Semua server dilindungi sistem filtering otomatis untuk menahan serangan volumetrik Layer 4 & Layer 7 secara real-time.',
                  icon: ShieldCheck,
                  accent: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
                  badge: 'Auto Mitigated',
                },
              ].map((feat, fIdx) => {
                const IconC = feat.icon;
                return (
                  <div
                    key={fIdx}
                    className={`p-5 rounded-2xl border transition-all hover:scale-[1.02] ${
                      isLightTheme
                        ? 'bg-white border-slate-200/80 hover:border-ryusan-blue/50 shadow-sm'
                        : 'bg-[#102138] border-white/10 hover:border-ryusan-blue/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${feat.accent}`}>
                        <IconC className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-300 font-bold">
                        {feat.badge}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm mb-1.5">{feat.title}</h4>
                    <p className={`text-xs leading-relaxed ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          BAGIAN 3: "CARA PESAN (4 LANGKAH)" (Screenshot firefox_jsyGkxucOn)
      ========================================================================= */}
      {(activeSection === 'all' || activeSection === 'how_it_works') && (
        <section
          id="section-how-it-works"
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-all ${
            isLightTheme
              ? 'bg-gradient-to-br from-[#0c2340] to-[#071527] text-white border-blue-900/40'
              : 'bg-[#081324] border-white/10 text-white'
          }`}
        >
          {/* Section Header */}
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-cyan-300 mb-3 backdrop-blur-sm">
              <Clock className="w-3.5 h-3.5" />
              <span>Bagian 03 · Alur Pemesanan Cepat</span>
            </div>
            <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Cara pesan — Server siap dalam empat langkah
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-2">
              Proses serba otomatis tanpa harus menunggu chat admin. Cukup 2 menit dari memilih paket hingga login SSH.
            </p>
          </div>

          {/* Interactive Step Navigator */}
          <div className="relative">
            {/* Horizontal Connecting Energy Line (Desktop) */}
            <div className="hidden lg:block absolute top-1/2 left-[10%] right-[10%] h-1 bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 -translate-y-8 rounded-full opacity-60" />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
              {[
                {
                  step: 1,
                  title: 'Pilih produk & lokasi',
                  desc: 'Tentukan tipe Cloud VPS, Bare Metal atau Proxy, lalu pilih lokasi datacenter Jakarta, SG, atau USA.',
                  icon: '🌐',
                  badge: 'Langkah 1',
                  actionText: 'Filter Katalog',
                },
                {
                  step: 2,
                  title: 'Bayar via QRIS / VA',
                  desc: 'Scan QRIS dari BCA, DANA, GoPay atau bank mana pun. Pembayaran terverifikasi dalam hitungan detik.',
                  icon: '📱',
                  badge: 'Langkah 2',
                  actionText: 'Lihat Gateway',
                },
                {
                  step: 3,
                  title: 'Server disiapkan',
                  desc: 'Sistem cloud otomatis memasang OS pilihanmu, mengalokasikan IP dedicated, dan menyalakan server.',
                  icon: '⚙️',
                  badge: 'Langkah 3',
                  actionText: 'Otomatis < 45s',
                },
                {
                  step: 4,
                  title: 'Kelola dari dashboard',
                  desc: 'Kredensial root / Administrator dikirim via email & dashboard. Akses via SSH atau remote desktop langsung.',
                  icon: '💻',
                  badge: 'Langkah 4',
                  actionText: 'Siap Pakai',
                },
              ].map((st) => (
                <div
                  key={st.step}
                  onClick={() => setActiveStep(st.step)}
                  className={`p-6 rounded-2xl border backdrop-blur-md transition-all cursor-pointer flex flex-col justify-between ${
                    activeStep === st.step
                      ? 'bg-white/15 border-cyan-400 shadow-xl shadow-cyan-500/10 scale-[1.03]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div>
                    {/* Step Icon & Number Badge */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/30 border border-cyan-400/40 flex items-center justify-center text-3xl shadow-inner">
                        {st.icon}
                      </div>
                      <span
                        className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full ${
                          activeStep === st.step
                            ? 'bg-ryusan-orange text-white'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        0{st.step}
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-white mb-2">{st.title}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed mb-4">{st.desc}</p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-cyan-300">
                    <span>{st.actionText}</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          BAGIAN 4: "PUNYA SERVER NGANGGUR? JUAL VPS" (Screenshot firefox_HWeRrJfkTK)
      ========================================================================= */}
      {(activeSection === 'all' || activeSection === 'seller') && (
        <section
          id="section-seller-hub"
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-all overflow-hidden relative ${
            isLightTheme
              ? 'bg-gradient-to-r from-[#0c223f] via-[#091a30] to-[#07162b] text-white border-blue-900/50'
              : 'bg-[#0a1628] border-white/10 text-white'
          }`}
        >
          {/* Subtle Ambient Background Mesh */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-ryusan-orange/10 rounded-full blur-3xl pointer-events-none" />

          <div className="grid lg:grid-cols-12 gap-8 items-center relative z-10">
            {/* Left Column: Seller Value Proposition & 1-Click SSH Script */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span>Bagian 04 · Peluang Bisnis Hosting & Seller NodeKPT</span>
              </div>

              <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Punya server nganggur?{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-ryusan-orange to-amber-300">
                  Jual VPS di NodeKPT.
                </span>
              </h3>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
                Hubungkan server fisik, Proxmox VE, atau VMware milikmu ke marketplace NodeKPT.
                Kami yang menangani sistem billing QRIS, automasi invoice, proteksi garansi, dan payout langsung ke rekening bank Anda.
              </p>

              {/* 4 Feature Checkpoints */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {[
                  { text: 'Instal otomatis via SSH 1-baris', desc: 'Daemon agen ringan otomatis' },
                  { text: 'Atur harga paketmu sendiri', desc: 'Bebas margin keuntungan' },
                  { text: 'Penagihan & refund ditangani', desc: 'Dana cair ke rekening Anda' },
                  { text: 'Live listing dalam ~30 menit', desc: 'Langsung terima pesanan' },
                ].map((chk, cIdx) => (
                  <div key={cIdx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-xs text-white block">{chk.text}</strong>
                      <span className="text-[10px] text-slate-400">{chk.desc}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* 1-Line SSH Installer Copy Box */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span>Instalasi Agen NodeKPT via SSH Root:</span>
                  <span className="text-emerald-400">Proxmox / Debian / Ubuntu</span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-black/60 px-3 py-2 rounded-xl border border-white/5 font-mono text-xs text-cyan-300">
                  <span className="truncate">curl -sSL https://nodekpt.com/install-node.sh | bash</span>
                  <button
                    type="button"
                    onClick={copySSHCommand}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-sans flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedSSH ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSSH ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    alert('Formulir pendaftaran seller NodeKPT: Silakan siapkan IP server & Proxmox API token Anda.');
                  }}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-ryusan-orange to-amber-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-orange-500/25 hover:scale-[1.02] transition-transform cursor-pointer"
                >
                  Daftar Jadi Seller Sekarang
                </button>
                <button
                  type="button"
                  onClick={() => {
                    alert('Dokumentasi Panduan Seller: https://nodekpt.com/docs/seller-guide');
                  }}
                  className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  Baca Panduan Seller
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Passive Income Calculator */}
            <div className="lg:col-span-5">
              <div className="p-6 rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-emerald-400" />
                    <span className="font-bold text-sm">Kalkulator Estimasi Cuan</span>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-300 px-2 py-0.5 rounded bg-white/10">
                    Payout Bulanan
                  </span>
                </div>

                {/* RAM Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Kapasitas RAM Server:</span>
                    <strong className="text-cyan-300 font-mono">{sellerRam} GB RAM</strong>
                  </div>
                  <input
                    type="range"
                    min="16"
                    max="128"
                    step="8"
                    value={sellerRam}
                    onChange={(e) => setSellerRam(Number(e.target.value))}
                    className="w-full accent-ryusan-orange cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>16 GB</span>
                    <span>64 GB</span>
                    <span>128 GB</span>
                  </div>
                </div>

                {/* Cores Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Jumlah CPU Cores:</span>
                    <strong className="text-amber-300 font-mono">{sellerCores} Cores</strong>
                  </div>
                  <input
                    type="range"
                    min="4"
                    max="32"
                    step="4"
                    value={sellerCores}
                    onChange={(e) => setSellerCores(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>4 Cores</span>
                    <span>16 Cores</span>
                    <span>32 Cores</span>
                  </div>
                </div>

                {/* Output Box */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-400/30 text-center space-y-1">
                  <span className="text-[11px] text-emerald-300 uppercase tracking-wider font-semibold block">
                    Potensi Penghasilan Bersih
                  </span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
                    Rp {estimatedIncome.toLocaleString('id-ID')}
                    <span className="text-xs font-normal text-slate-300"> / bulan</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    *Berdasarkan rata-rata utilisasi 85% harga pasar NodeKPT
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          BAGIAN 5: "METODE PEMBAYARAN" (Screenshot firefox_JYeQnBfohl)
      ========================================================================= */}
      {(activeSection === 'all' || activeSection === 'payment') && (
        <section
          id="section-payment-gateways"
          className={`p-6 sm:p-10 rounded-3xl border shadow-sm transition-all text-center space-y-8 ${
            isLightTheme
              ? 'bg-white border-slate-200/80 text-ryusan-dark'
              : 'bg-[#0f2341] border-white/10 text-white'
          }`}
        >
          {/* Section Header */}
          <div className="max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <QrCode className="w-3.5 h-3.5" />
              <span>Bagian 05 · Gateway Pembayaran Resmi</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Metode pembayaran
            </h3>
            <p className={`text-xs sm:text-sm ${isLightTheme ? 'text-slate-500' : 'text-slate-400'}`}>
              Bayar dengan cara yang paling cocok untukmu — verifikasi otomatis 24 jam nonstop tanpa konfirmasi manual.
            </p>
          </div>

          {/* Payment Method Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4 max-w-6xl mx-auto">
            {[
              { name: 'QRIS', badge: 'Semua Bank & E-Wallet', color: '#16a34a', icon: '📲' },
              { name: 'BCA', badge: 'Virtual Account', color: '#0060af', icon: '🏛️' },
              { name: 'BRI', badge: 'BRIVA Otomatis', color: '#00529c', icon: '🏛️' },
              { name: 'BNI', badge: 'Virtual Account', color: '#f15a24', icon: '🏛️' },
              { name: 'DANA', badge: 'E-Wallet', color: '#118eea', icon: '💳' },
              { name: 'ShopeePay', badge: 'E-Wallet', color: '#ee4d2d', icon: '🛒' },
              { name: 'GoPay', badge: 'E-Wallet', color: '#00aed6', icon: '🛵' },
              { name: 'OVO', badge: 'E-Wallet', color: '#4c2a86', icon: '🪙' },
            ].map((gw, gIdx) => (
              <div
                key={gIdx}
                className={`p-4 rounded-2xl border flex flex-col items-center justify-center text-center transition-all hover:scale-105 ${
                  isLightTheme
                    ? 'bg-slate-50 border-slate-200/90 hover:bg-white hover:border-ryusan-blue/50 shadow-sm'
                    : 'bg-[#122849] border-white/10 hover:border-cyan-400/50'
                }`}
              >
                <div className="text-2xl mb-1.5">{gw.icon}</div>
                <strong className="text-sm font-extrabold tracking-tight">{gw.name}</strong>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5">{gw.badge}</span>
              </div>
            ))}
          </div>

          {/* Trust badges footer */}
          <div className="flex flex-wrap items-center justify-center gap-6 pt-4 text-xs font-mono text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Biaya Admin 0%
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Verifikasi Otomatis &lt; 5 Detik
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Enkripsi SSL 256-Bit
            </span>
          </div>
        </section>
      )}
    </div>
  );
};
