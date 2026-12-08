import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Bell,
  Terminal,
  ShieldCheck,
  Zap,
  Cpu,
  Globe,
  Server,
  CheckCircle2,
  Flame,
  Search,
  Copy,
  Check,
  Sparkles,
  Activity,
  Layers,
  Clock,
  CreditCard,
  Star,
  ChevronRight,
  Sliders,
} from 'lucide-react';

export type HeroLeftModelId =
  | 'cyber_command'
  | 'editorial_swiss'
  | 'terminal_devops'
  | 'marketplace_promo'
  | 'bento_glass'
  | 'classic_ryusan';

export interface HeroLeftModelOption {
  id: HeroLeftModelId;
  name: string;
  badge: string;
  description: string;
}

export const HERO_LEFT_MODELS: HeroLeftModelOption[] = [
  {
    id: 'cyber_command',
    name: 'Model 1: Cyber Command & Quick Deploy',
    badge: 'Baru • Favorit Cloud',
    description: 'Dilengkapi pemilih OS/Region interaktif & kartu metrik Bento berbingkai kaca.',
  },
  {
    id: 'editorial_swiss',
    name: 'Model 2: Editorial Swiss & Spec Matrix',
    badge: 'Presisi Enterprise',
    description: 'Gaya arsitektural bersih dengan daftar periksa keunggulan 2x2 & ledger spesifikasi.',
  },
  {
    id: 'terminal_devops',
    name: 'Model 3: DevOps CLI & Live Benchmark',
    badge: 'Gaya Developer',
    description: 'Menampilkan kotak terminal interaktif, perintah deploy 1-baris, dan bar kecepatan NVMe.',
  },
  {
    id: 'marketplace_promo',
    name: 'Model 4: E-Commerce Flash Deal & Promo',
    badge: 'Konversi Tinggi',
    description: 'Fokus penjualan dengan hitung mundur promo, 3 kartu paket kilat, dan badge pembayaran.',
  },
  {
    id: 'bento_glass',
    name: 'Model 5: Bento Glass Dashboard & Search',
    badge: 'Futuristik Modular',
    description: 'Susunan kotak Bento kaca dengan bilah pencarian server langsung di dalam Hero.',
  },
  {
    id: 'classic_ryusan',
    name: 'Model 6: Klasik Standar (Versi Awal)',
    badge: 'Desain Awal',
    description: 'Tampilan teks standar dengan 2 tombol CTA dan 4 angka statistik di bagian bawah.',
  },
];

interface HeroLeftContentShowcaseProps {
  activeModel: HeroLeftModelId;
  onSelectModel: (model: HeroLeftModelId) => void;
  onOpenPopups: () => void;
  onQuickFilterCategory: (category: string) => void;
  onQuickFilterLocation: (locationCode: string) => void;
  onQuickSearch: (query: string) => void;
}

export const HeroLeftContentShowcase: React.FC<HeroLeftContentShowcaseProps> = ({
  activeModel,
  onSelectModel,
  onOpenPopups,
  onQuickFilterCategory,
  onQuickFilterLocation,
  onQuickSearch,
}) => {
  // Interactive states for Model 1 (Quick Deploy)
  const [selectedPresetOs, setSelectedPresetOs] = useState<'vps' | 'rdp' | 'baremetal' | 'proxy'>('vps');
  const [selectedPresetLoc, setSelectedPresetLoc] = useState<string>('ID');

  // Interactive states for Model 3 (Terminal CLI)
  const [terminalTab, setTerminalTab] = useState<'cli' | 'benchmark' | 'uptime'>('cli');
  const [copiedCli, setCopiedCli] = useState(false);

  // Interactive states for Model 4 (Flash Deal Timer)
  const [countdown, setCountdown] = useState({ hours: 4, minutes: 52, seconds: 19 });

  // Interactive states for Model 5 (Hero Search)
  const [heroSearchInput, setHeroSearchInput] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 4, minutes: 59, seconds: 59 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const scrollToCatalog = () => {
    document.getElementById('katalog-produk')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyCli = () => {
    navigator.clipboard?.writeText(
      'curl -sL https://deploy.nodekpt.com/init.sh | bash -s -- --dc=jkt-01 --nvme-gen4'
    );
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 2000);
  };

  return (
    <div className="text-left order-2 lg:order-1 space-y-5">
      {/* MODEL SWITCHER BAR — Memudahkan pengguna mengganti model tampilan kiri Hero */}
      <div className="bg-[#061224]/80 backdrop-blur-md border border-white/15 rounded-2xl p-3 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            <Sliders className="w-3.5 h-3.5 text-ryusan-orange" />
            <span>Pilih Model Desain Tampilan Ini (6 Opsi):</span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/10 text-white/80">
            {HERO_LEFT_MODELS.find((m) => m.id === activeModel)?.badge}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {HERO_LEFT_MODELS.map((model, idx) => {
            const isSelected = activeModel === model.id;
            return (
              <button
                key={model.id}
                type="button"
                onClick={() => onSelectModel(model.id)}
                className={`px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer border flex flex-col justify-between ${
                  isSelected
                    ? 'bg-gradient-to-r from-ryusan-orange to-orange-500 text-white border-orange-300/60 shadow-md shadow-orange-950/40'
                    : 'bg-white/5 hover:bg-white/10 text-white/80 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold leading-tight truncate">
                    0{idx + 1}. {model.name.replace(/^Model \d+:\s*/, '')}
                  </span>
                  {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-white" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          MODEL 1: CYBER COMMAND & QUICK DEPLOY BAR
      ===================================================================== */}
      {activeModel === 'cyber_command' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Split Technical Status Header */}
          <div className="inline-flex flex-wrap items-center gap-2 bg-[#07162c]/90 border border-cyan-400/30 rounded-xl p-1.5 pr-3.5 shadow-lg">
            <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-[#04101f] text-xs font-extrabold tracking-wide flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#04101f] animate-ping" />
              CORE v4.8 READY
            </span>
            <span className="text-white/90 text-xs font-medium">
              Peering Langsung OpenIXP & IIX Jakarta
            </span>
            <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/15 px-2 py-0.5 rounded-md border border-cyan-400/20">
              1.8ms JKT
            </span>
          </div>

          {/* High-Impact Headline with Highlight Box */}
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-5xl lg:text-[50px] font-extrabold text-white leading-[1.12] tracking-tight">
              Infrastruktur Cloud &{' '}
              <span className="inline-block bg-gradient-to-r from-cyan-300 via-sky-200 to-white bg-clip-text text-transparent underline decoration-ryusan-orange/80 decoration-4 underline-offset-8">
                Bare Metal Presisi
              </span>
            </h1>
            <p className="text-sm sm:text-base text-blue-100/85 max-w-xl leading-relaxed">
              Arsitektur server generasi baru dengan penyimpanan <strong>NVMe Gen4 RAID-10</strong>, proteksi <strong>Anti-DDoS 1.2 Tbps</strong>, dan jaminan sumber daya dedicated 100% tanpa overselling.
            </p>
          </div>

          {/* Interactive Instant Configurator Widget */}
          <div className="bg-[#07152b]/85 backdrop-blur-md border border-white/15 rounded-2xl p-4 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-ryusan-orange" />
                Konfigurasi & Filter Cepat Katalog:
              </span>
              <span className="text-[11px] font-mono text-emerald-400">Aktivasi Instan &lt;45 dtk</span>
            </div>

            {/* Step 1: Select Service Type */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'vps', label: 'Cloud VPS NVMe', price: 'Rp 55rb', icon: Cpu },
                { id: 'rdp', label: 'Windows RDP', price: 'Rp 85rb', icon: Layers },
                { id: 'baremetal', label: 'Bare Metal', price: 'Rp 1.4jt', icon: Server },
                { id: 'proxy', label: 'ISP Proxy', price: 'Rp 25rb', icon: Globe },
              ].map((item) => {
                const IconComp = item.icon;
                const active = selectedPresetOs === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedPresetOs(item.id as any);
                      onQuickFilterCategory(item.id === 'rdp' ? 'vps' : item.id);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-ryusan-blue border-cyan-300 text-white shadow-md'
                        : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <IconComp className={`w-4 h-4 ${active ? 'text-cyan-300' : 'text-white/60'}`} />
                      <span className="text-[10px] font-mono text-amber-300 font-bold">{item.price}</span>
                    </div>
                    <div className="text-xs font-bold truncate">{item.label}</div>
                  </button>
                );
              })}
            </div>

            {/* Step 2: Select Datacenter Region + Action CTA */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {[
                  { code: 'all', flag: '🌐', name: 'Semua' },
                  { code: 'ID', flag: '🇮🇩', name: 'Jakarta' },
                  { code: 'SG', flag: '🇸🇬', name: 'Singapore' },
                  { code: 'US', flag: '🇺🇸', name: 'USA' },
                ].map((loc) => (
                  <button
                    key={loc.code}
                    type="button"
                    onClick={() => {
                      setSelectedPresetLoc(loc.code);
                      onQuickFilterLocation(loc.code);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                      selectedPresetLoc === loc.code
                        ? 'bg-white text-ryusan-dark font-bold shadow-sm'
                        : 'bg-white/10 text-white/80 hover:bg-white/15'
                    }`}
                  >
                    <span>{loc.flag}</span>
                    <span>{loc.name}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="flex-1 sm:flex-initial bg-ryusan-orange hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-orange-950/30 cursor-pointer"
                >
                  <span>Deploy Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenPopups}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  title="Buka Studio Popup & Anime"
                >
                  <Bell className="w-3.5 h-3.5 text-ryusan-orange" />
                  <span className="hidden xl:inline">8 Popup</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4 Glass Bento Metric Cards (Replacing plain text numbers) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                val: '99.98%',
                label: 'Guard SLA Uptime',
                sub: 'Terverifikasi Tier-3',
                color: 'text-emerald-300',
              },
              {
                val: '< 4ms',
                label: 'Latensi Jakarta',
                sub: 'Direct OpenIXP / IIX',
                color: 'text-cyan-300',
              },
              {
                val: '1.2 Tbps',
                label: 'Mitigasi DDoS',
                sub: 'Always-On L3/L4/L7',
                color: 'text-amber-300',
              },
              {
                val: '15.4K+',
                label: 'Instance Aktif',
                sub: 'Rating Klien 4.9/5',
                color: 'text-white',
              },
            ].map((stat, idx) => (
              <div
                key={idx}
                className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-3 hover:border-white/30 transition-colors"
              >
                <div className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums ${stat.color}`}>
                  {stat.val}
                </div>
                <div className="text-xs font-bold text-white mt-0.5">{stat.label}</div>
                <div className="text-[10px] text-white/65 mt-0.5">{stat.sub}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODEL 2: EDITORIAL SWISS GRID & SPEC MATRIX
      ===================================================================== */}
      {activeModel === 'editorial_swiss' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Swiss Monospace Index Header */}
          <div className="flex items-center gap-3 border-b border-white/20 pb-3">
            <span className="font-mono text-xs font-bold text-ryusan-orange tracking-widest uppercase">
              // 01 — ENTERPRISE CLOUD & BARE METAL
            </span>
            <span className="h-3 w-[1px] bg-white/25" />
            <span className="font-mono text-xs text-cyan-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              ASN-NODEKPT ONLINE
            </span>
          </div>

          {/* Editorial High-Contrast Typography */}
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold text-white leading-[1.08] tracking-tight">
              Performa Server Murni.{' '}
              <span className="font-light italic text-cyan-200 block sm:inline">
                Tanpa Kompromi.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed border-l-2 border-ryusan-orange pl-4">
              Dirancang khusus untuk aplikasi produksi, perdagangan frekuensi tinggi, RDP kinerja tinggi, dan infrastruktur korporasi dengan transparansi perangkat keras penuh.
            </p>
          </div>

          {/* 2x2 Architectural Spec Matrix */}
          <div className="grid sm:grid-cols-2 gap-3 bg-[#08172e]/75 border border-white/15 rounded-2xl p-4">
            {[
              {
                title: '100% Dedicated Resource',
                desc: 'vCPU AMD EPYC / Ryzen 9 & RAM ECC tanpa pembagian tersembunyi.',
              },
              {
                title: 'Aktivasi Instan < 45 Detik',
                desc: 'Otomatisasi penuh via QRIS, Virtual Account Bank, dan e-Wallet.',
              },
              {
                title: 'Jaringan Redundan 40Gbps',
                desc: 'Rute multi-homed internasional & peering lokal latensi ultra-rendah.',
              },
              {
                title: 'Garansi Penggantian IP & SLA',
                desc: 'Kompensasi kredit saldo otomatis jika uptime di bawah 99.98%.',
              },
            ].map((item, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/5 border border-white/10"
              >
                <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-white">{item.title}</div>
                  <div className="text-[11px] text-white/70 leading-snug mt-0.5">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Editorial Action Bar with Starting Price Tag */}
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#katalog-produk"
              className="bg-white hover:bg-slate-100 text-[#07152b] font-extrabold px-6 py-3.5 rounded-xl text-xs sm:text-sm transition-all flex items-center gap-2 shadow-xl"
            >
              <span>Jelajahi Spesifikasi Server</span>
              <ArrowRight className="w-4 h-4 text-ryusan-blue" />
            </a>
            <button
              type="button"
              onClick={onOpenPopups}
              className="bg-[#07152b]/80 hover:bg-[#07152b] border border-white/25 text-white font-semibold px-5 py-3.5 rounded-xl text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-ryusan-orange" />
              <span>Demo 8 Popup Notifikasi</span>
            </button>
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-mono">
              Mulai <strong>Rp 25.000</strong>/bln
            </div>
          </div>

          {/* Hairline Architectural Ledger Strip */}
          <div className="grid grid-cols-4 divide-x divide-white/15 border-y border-white/15 py-3 text-center sm:text-left">
            <div className="pr-2">
              <div className="text-[10px] font-mono uppercase text-white/55">SLA JAMINAN</div>
              <div className="text-lg sm:text-xl font-extrabold text-white font-mono">99.98%</div>
            </div>
            <div className="px-2 sm:px-4">
              <div className="text-[10px] font-mono uppercase text-white/55">PING JAKARTA</div>
              <div className="text-lg sm:text-xl font-extrabold text-cyan-300 font-mono">&lt;4ms</div>
            </div>
            <div className="px-2 sm:px-4">
              <div className="text-[10px] font-mono uppercase text-white/55">STORAGE IOPS</div>
              <div className="text-lg sm:text-xl font-extrabold text-emerald-300 font-mono">1.2M+</div>
            </div>
            <div className="pl-2 sm:pl-4">
              <div className="text-[10px] font-mono uppercase text-white/55">NODE AKTIF</div>
              <div className="text-lg sm:text-xl font-extrabold text-amber-300 font-mono">15K+</div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODEL 3: DEVOPS TERMINAL & LIVE BENCHMARK
      ===================================================================== */}
      {activeModel === 'terminal_devops' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Developer Status Pill */}
          <div className="inline-flex items-center gap-2 bg-[#050d1a] border border-emerald-400/40 rounded-lg px-3.5 py-1.5 font-mono text-xs text-emerald-300 shadow-md">
            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
            <span>root@nodekpt-core:~# status --all-clusters</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[10px] font-bold">
              HEALTHY
            </span>
          </div>

          <div className="space-y-2.5">
            <h1 className="text-3xl sm:text-5xl font-extrabold text-white leading-tight tracking-tight">
              Deploy Server Secepat{' '}
              <span className="font-mono text-emerald-300 bg-[#050d1a]/70 px-2.5 py-0.5 rounded-xl border border-emerald-400/30">
                1-Baris Perintah
              </span>
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-xl">
              Akses Full Root SSH & Administrator RDP dengan dukungan Cloud-Init, rDNS otomatis, serta benchmark disk NVMe Gen4 tercepat di kelasnya.
            </p>
          </div>

          {/* Interactive Terminal Window */}
          <div className="bg-[#060f1e] border border-slate-700/80 rounded-2xl overflow-hidden shadow-2xl font-mono">
            {/* Terminal Top Bar */}
            <div className="bg-[#0b182e] px-4 py-2.5 border-b border-slate-700/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-[11px] text-slate-400 ml-2">nodekpt-bench — bash</span>
              </div>

              <div className="flex items-center gap-1">
                {[
                  { id: 'cli', label: '1. Quick Deploy CLI' },
                  { id: 'benchmark', label: '2. NVMe Speedtest' },
                  { id: 'uptime', label: '3. Ping Matrix' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTerminalTab(t.id as any)}
                    className={`px-2 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                      terminalTab === t.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white bg-white/5'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Terminal Body */}
            <div className="p-4 text-xs space-y-3">
              {terminalTab === 'cli' && (
                <div className="space-y-2.5">
                  <div className="text-slate-400">
                    # Provision instance NVMe Gen4 di cluster Jakarta / Singapore:
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-[#030811] border border-emerald-500/30 rounded-xl p-3 text-emerald-300">
                    <code className="text-[11px] sm:text-xs overflow-x-auto whitespace-nowrap">
                      $ curl -sL https://deploy.nodekpt.com/init.sh | bash -s -- --dc=jkt-01 --nvme
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyCli}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedCli ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCli ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-cyan-300 pt-1">
                    <span>✓ Provisioning: 38.4s</span>
                    <span>✓ IPv4 + /64 IPv6 Ready</span>
                    <span>✓ Anti-DDoS: Active</span>
                  </div>
                </div>
              )}

              {terminalTab === 'benchmark' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Sequential Read (NVMe PCIe 4.0)</span>
                    <span className="text-emerald-400 font-bold">7,420 MB/s</span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full w-[94%] bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full" />
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Random 4K IOPS (Database Load)</span>
                    <span className="text-cyan-300 font-bold">1,180,000 IOPS</span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full w-[89%] bg-gradient-to-r from-cyan-400 to-blue-400 rounded-full" />
                  </div>
                </div>
              )}

              {terminalTab === 'uptime' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>Status 30 Hari Terakhir (Semua Datacenter)</span>
                    <span className="text-emerald-400 font-bold">99.98% Uptime</span>
                  </div>
                  <div className="grid grid-cols-15 gap-1 pt-1">
                    {Array.from({ length: 15 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-5 rounded-sm bg-emerald-400/90 hover:bg-emerald-300 transition-colors"
                        title={`Hari ke-${idx + 1}: 100% Online`}
                      />
                    ))}
                  </div>
                  <div className="text-[10px] text-slate-400 flex justify-between">
                    <span>30 hari lalu</span>
                    <span>Hari ini (0 insiden)</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* CTA Row */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <a
              href="#katalog-produk"
              className="w-full sm:w-auto bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold px-6 py-3.5 rounded-xl text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 shadow-lg"
            >
              <Terminal className="w-4 h-4" />
              <span>Buka Katalog Server</span>
            </a>
            <button
              type="button"
              onClick={onOpenPopups}
              className="w-full sm:w-auto border border-white/30 hover:bg-white/10 text-white font-semibold px-6 py-3.5 rounded-xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-ryusan-orange" />
              <span>Tes 8 Popup & Anime</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODEL 4: E-COMMERCE PROMO & FLASH DEAL SHOWCASE
      ===================================================================== */}
      {activeModel === 'marketplace_promo' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Promo Flash Banner with Countdown */}
          <div className="inline-flex flex-wrap items-center gap-2.5 bg-gradient-to-r from-orange-500/90 to-amber-500/90 text-white px-3.5 py-1.5 rounded-xl shadow-lg border border-amber-300/40">
            <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide">
              <Flame className="w-4 h-4 fill-white" />
              FLASH DEAL INFRASTRUKTUR DISKON 35%
            </span>
            <span className="bg-black/30 px-2.5 py-0.5 rounded-lg font-mono text-xs font-bold">
              0{countdown.hours}j : {String(countdown.minutes).padStart(2, '0')}m :{' '}
              {String(countdown.seconds).padStart(2, '0')}d
            </span>
          </div>

          <div className="space-y-2.5">
            <h1 className="text-3xl sm:text-5xl font-extrabold text-white leading-tight tracking-tight">
              Sewa Cloud VPS, RDP & Proxy{' '}
              <span className="text-amber-300">Siap Pakai & Bergaransi</span>
            </h1>
            <p className="text-sm sm:text-base text-white/85 max-w-xl">
              Pilih paket di bawah untuk langsung memfilter katalog produk. Harga transparan tanpa biaya setup tersembunyi, langsung aktif otomatis 24 jam.
            </p>
          </div>

          {/* 3 Clickable Mini Flash-Deal Product Cards */}
          <div className="grid sm:grid-cols-3 gap-2.5">
            {[
              {
                cat: 'vps',
                badge: 'TERLARIS',
                title: 'Cloud VPS NVMe',
                spec: '2–16 vCPU • RAID-10',
                strike: 'Rp 85.000',
                price: 'Rp 55.000',
                color: 'from-cyan-500/20 to-blue-600/20 border-cyan-300/40',
              },
              {
                cat: 'baremetal',
                badge: 'DEDICATED 100%',
                title: 'Bare Metal Server',
                spec: 'Dual Xeon / Ryzen 9',
                strike: 'Rp 1.850.000',
                price: 'Rp 1.450.000',
                color: 'from-amber-500/20 to-orange-600/20 border-amber-300/40',
              },
              {
                cat: 'proxy',
                badge: 'IP BERSIH ISP',
                title: 'Residential Proxy',
                spec: 'Indihome / Biznet / SG',
                strike: 'Rp 45.000',
                price: 'Rp 25.000',
                color: 'from-emerald-500/20 to-teal-600/20 border-emerald-300/40',
              },
            ].map((deal, idx) => (
              <div
                key={idx}
                onClick={() => {
                  onQuickFilterCategory(deal.cat);
                  scrollToCatalog();
                }}
                className={`bg-gradient-to-br ${deal.color} backdrop-blur-md border rounded-2xl p-3.5 cursor-pointer hover:scale-[1.02] transition-all group`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-white/15 text-white">
                    {deal.badge}
                  </span>
                  <ChevronRight className="w-4 h-4 text-white/70 group-hover:translate-x-1 transition-transform" />
                </div>
                <div className="text-sm font-extrabold text-white">{deal.title}</div>
                <div className="text-[11px] text-white/70 mb-2">{deal.spec}</div>
                <div className="text-[10px] text-white/50 line-through font-mono">{deal.strike}</div>
                <div className="text-sm font-extrabold text-amber-300 font-mono">
                  {deal.price}
                  <span className="text-[10px] font-normal text-white/75">/bln</span>
                </div>
              </div>
            ))}
          </div>

          {/* CTA + Instant Payment & Review Strip */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#07152b]/75 border border-white/15 rounded-2xl p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {['A', 'R', 'D'].map((letter, i) => (
                  <div
                    key={i}
                    className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 border-2 border-[#07152b] flex items-center justify-center text-xs font-extrabold text-white"
                  >
                    {letter}
                  </div>
                ))}
              </div>
              <div>
                <div className="flex items-center gap-1 text-amber-300 text-xs font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-300" />
                  <span>4.9/5 dari 2.400+ Review Klien</span>
                </div>
                <div className="text-[11px] text-white/70 flex items-center gap-1.5">
                  <CreditCard className="w-3 h-3 text-cyan-300" />
                  <span>QRIS • BCA • Mandiri • BRI • Crypto</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="#katalog-produk"
                className="bg-ryusan-orange hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-md"
              >
                <span>Klaim Promo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={onOpenPopups}
                className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                8 Popup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODEL 5: BENTO GLASS DASHBOARD & INSTANT SEARCH
      ===================================================================== */}
      {activeModel === 'bento_glass' && (
        <div className="space-y-3.5 animate-fadeIn">
          {/* Top Main Bento Tile */}
          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 rounded-lg">
                <Sparkles className="w-3.5 h-3.5" />
                BENTO CLOUD CONSOLE 2026
              </span>
              <span className="text-xs font-mono text-emerald-300 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                9 Region Global Aktif
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-white leading-tight tracking-tight">
              Satu Ekosistem untuk{' '}
              <span className="text-cyan-300">Cloud VPS, Bare Metal & ISP Proxy</span>
            </h1>

            {/* Direct Search Bar inside Hero Bento */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroSearchInput}
                  onChange={(e) => {
                    setHeroSearchInput(e.target.value);
                    onQuickSearch(e.target.value);
                  }}
                  placeholder="Cari Ryzen 9, Windows RDP, Jakarta, atau Proxy..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#061326]/80 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm focus:outline-none focus:border-cyan-300"
                />
              </div>
              <button
                type="button"
                onClick={scrollToCatalog}
                className="bg-white hover:bg-gray-100 text-ryusan-blue font-extrabold px-5 py-3 rounded-xl text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-md"
              >
                <span>Cari Server</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Middle 2 Bento Tiles */}
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div className="bg-[#07162c]/80 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase text-cyan-300">PROTEKSI JARINGAN</div>
                <div className="text-lg font-extrabold text-white mt-0.5">Anti-DDoS 1.2 Tbps</div>
                <p className="text-xs text-white/70 mt-1">
                  Mitigasi otomatis serangan Layer 3/4/7 tanpa jeda trafik.
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-cyan-300" />
              </div>
            </div>

            <div className="bg-[#07162c]/80 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase text-amber-300">STUDIO INTERAKTIF</div>
                <div className="text-lg font-extrabold text-white mt-0.5">8 Varian Popup & Anime</div>
                <button
                  type="button"
                  onClick={onOpenPopups}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-ryusan-orange hover:underline cursor-pointer"
                >
                  <span>Coba Semua Popup Sekarang</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-400/30 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5 text-ryusan-orange" />
              </div>
            </div>
          </div>

          {/* Bottom Compact Telemetry Strip */}
          <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-300" />
              <span className="font-bold text-white">99.98% Guard SLA</span>
            </div>
            <span className="text-white/40 hidden sm:inline">•</span>
            <div className="font-mono text-cyan-200">Ping JKT &lt;4ms / SG 11ms</div>
            <span className="text-white/40 hidden sm:inline">•</span>
            <div className="font-bold text-amber-300">15.000+ Instance Aktif</div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODEL 6: KLASIK STANDAR (VERSI SCREENSHOT AWAL)
      ===================================================================== */}
      {activeModel === 'classic_ryusan' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-white/95 text-xs sm:text-sm font-medium">
              Infrastruktur Cloud & Bare Metal Terpercaya #1 Indonesia
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold text-white leading-tight tracking-tight">
            Deploy Server Cepat,{' '}
            <span className="text-ryusan-blue-light">Tanpa Ragu</span>
          </h1>

          <p className="text-base sm:text-lg text-white/80 max-w-xl leading-relaxed">
            Perpaduan desain bersih dengan performa infrastruktur kelas enterprise <strong>nodekpt.com</strong>. Sewa Cloud VPS NVMe, RDP Windows, Bare Metal, dan Residential Proxy dengan jaminan Guard SLA 99.98%.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-start gap-4 pt-2">
            <a
              href="#katalog-produk"
              className="w-full sm:w-auto bg-white hover:bg-gray-100 text-ryusan-blue font-bold px-7 py-3.5 rounded-xl transition-colors flex items-center justify-center space-x-2 group shadow-lg"
            >
              <span>Lihat Katalog Server</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
            <button
              type="button"
              onClick={onOpenPopups}
              className="w-full sm:w-auto border-2 border-white/30 hover:border-white/60 hover:bg-white/10 text-white font-semibold px-7 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-ryusan-orange" />
              <span>Tes 8 Popup & Anime</span>
            </button>
          </div>

          {/* 4 Key Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 border-t border-white/15">
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                99.98<span className="text-ryusan-blue-light">%</span>
              </div>
              <div className="text-xs sm:text-sm text-white/65">Uptime SLA</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                &lt;4<span className="text-ryusan-blue-light">ms</span>
              </div>
              <div className="text-xs sm:text-sm text-white/65">Ping Jakarta</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                15K<span className="text-ryusan-blue-light">+</span>
              </div>
              <div className="text-xs sm:text-sm text-white/65">Instance Aktif</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                4.9<span className="text-ryusan-blue-light">/5</span>
              </div>
              <div className="text-xs sm:text-sm text-white/65">Rating Klien</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
