import React, { useState } from 'react';
import {
  Globe,
  ShieldCheck,
  Zap,
  CheckCircle2,
  Copy,
  Check,
  Search,
  Sliders,
  DollarSign,
  ArrowRight,
  ExternalLink,
  Sparkles,
  Server,
  RefreshCw,
  Terminal,
  Clock,
  Layers,
  Smartphone,
  Cpu,
  Lock,
  Flame,
  Star,
  ChevronRight,
  Info,
  Radio,
  QrCode,
  Tag,
  CreditCard,
  Wifi,
} from 'lucide-react';
import {
  ProxyVoucherTicketCard,
  ProxyCyberHudCard,
  Proxy3DGlassCard,
  ProxyAnimeAgentCard,
  ProxyCompactEcomCard,
  ProxyEnterpriseLedgerCard,
  ProxySplitDualToneCard,
  PROXY_CARD_STYLES,
  ProxyCardStyleId,
} from './cards/proxy/ProxyCards';
import {
  ProductDiscountOverlay,
  DISCOUNT_NOTIFICATION_STYLES,
  DiscountNotificationStyle,
  DiscountableItem,
} from './cards/ProductDiscountOverlay';

export type ProxyProviderId =
  | 'all'
  | '9proxy'
  | '711proxy'
  | 'isp_dedicated'
  | 'mobile_4g'
  | 'datacenter';

export type ProxyTypeId = 'all' | 'residential_rotating' | 'static_isp' | 'mobile' | 'datacenter';

export interface ProxyPackage {
  id: string;
  provider: '9proxy' | '711proxy' | 'isp_dedicated' | 'mobile_4g' | 'datacenter';
  providerName: string;
  providerLogoText: string;
  providerBadgeColor: string;
  name: string;
  badge?: string;
  type: string;
  typeKey: ProxyTypeId;
  ipPoolSize: string;
  deliveryMethod: string;
  protocol: string;
  validity: string;
  locations: string;
  priceIdr: number;
  strikePriceIdr: number;
  priceUsd: number;
  stock: number;
  soldCount: number;
  rating: number;
  features: string[];
  sampleCodeFormat: string;
}

export const PROXY_CATALOG: ProxyPackage[] = [
  {
    id: '9proxy-100-ips',
    provider: '9proxy',
    providerName: '9proxy Official',
    providerLogoText: '9PROXY',
    providerBadgeColor: 'from-blue-600 to-indigo-600',
    name: '9proxy 100 IPs Share Code',
    badge: 'Paling Laris',
    type: 'Residential IP Pool (Rotasi Bebas)',
    typeKey: 'residential_rotating',
    ipPoolSize: '100 IPs Bersih',
    deliveryMethod: 'Instant Share Code (Otomatis < 10 Detik)',
    protocol: 'HTTP / HTTPS / SOCKS5',
    validity: 'Aktif Selamanya (Non-Expiring)',
    locations: 'Global (90+ Negara termasuk ID & US)',
    priceIdr: 290000,
    strikePriceIdr: 345000,
    priceUsd: 19.5,
    stock: 42,
    soldCount: 1824,
    rating: 4.9,
    features: [
      'Share code resmi langsung redeem di software 9proxy',
      'IP tidak pernah hangus sampai kuota IP habis dipakai',
      'Targetting per negara, provinsi (state), dan kota',
      'Bypass Cloudflare, Datadome, dan Akamai',
      'Kecepatan rata-rata 15-30 Mbps / IP',
    ],
    sampleCodeFormat: '9PX-ID-7849-AKL9-9281',
  },
  {
    id: '9proxy-200-ips',
    provider: '9proxy',
    providerName: '9proxy Official',
    providerLogoText: '9PROXY',
    providerBadgeColor: 'from-blue-600 to-indigo-600',
    name: '9proxy 200 IPs Share Code',
    badge: 'Diskon 20%',
    type: 'Residential IP Pool (Rotasi Bebas)',
    typeKey: 'residential_rotating',
    ipPoolSize: '200 IPs Bersih',
    deliveryMethod: 'Instant Share Code (Otomatis < 10 Detik)',
    protocol: 'HTTP / HTTPS / SOCKS5',
    validity: 'Aktif Selamanya (Non-Expiring)',
    locations: 'Global (90+ Negara termasuk ID & US)',
    priceIdr: 540000,
    strikePriceIdr: 680000,
    priceUsd: 36.0,
    stock: 28,
    soldCount: 940,
    rating: 4.95,
    features: [
      'Harga lebih hemat Rp 2.700 per IP',
      'Mendukung multi-thread scraping tanpa batasan port',
      'Anti-detect browser: AdsPower, Multilogin, Dolphin{anty}',
      'Garansi ganti jika kode tidak bisa di-redeem',
      'Dukungan integrasi API 9proxy',
    ],
    sampleCodeFormat: '9PX-ID-9102-KLY2-8819',
  },
  {
    id: '9proxy-500-ips',
    provider: '9proxy',
    providerName: '9proxy Official',
    providerLogoText: '9PROXY',
    providerBadgeColor: 'from-blue-600 to-indigo-600',
    name: '9proxy 500 IPs Pro Pack',
    badge: 'Paket Studio / Agensi',
    type: 'Residential IP Pool (Rotasi Bebas)',
    typeKey: 'residential_rotating',
    ipPoolSize: '500 IPs Bersih',
    deliveryMethod: 'Instant Share Code (Otomatis < 10 Detik)',
    protocol: 'HTTP / HTTPS / SOCKS5',
    validity: 'Aktif Selamanya (Non-Expiring)',
    locations: 'Global (90+ Negara)',
    priceIdr: 1250000,
    strikePriceIdr: 1550000,
    priceUsd: 82.0,
    stock: 15,
    soldCount: 412,
    rating: 5.0,
    features: [
      'Pilihan nomor satu untuk agensi affiliate & web scraper',
      'Harga termurah Rp 2.500 per IP',
      'Prioritas dedicated gateway routing',
      'Full refund warranty jika kode bermasalah',
    ],
    sampleCodeFormat: '9PX-ID-3391-MOP4-7712',
  },
  {
    id: '711proxy-5gb',
    provider: '711proxy',
    providerName: '711Proxy Global',
    providerLogoText: '711 PROXY',
    providerBadgeColor: 'from-amber-500 to-orange-600',
    name: '711Proxy 5 GB Dynamic Residential',
    badge: 'CDKey Otomatis',
    type: 'Dynamic Bandwidth Residential',
    typeKey: 'residential_rotating',
    ipPoolSize: '5 GB Traffic (Jutaan IP)',
    deliveryMethod: 'Instant CDKey (Otomatis < 10 Detik)',
    protocol: 'HTTP / SOCKS5 (Username:Password)',
    validity: 'Aktif Selamanya (Tidak Hangus)',
    locations: '200+ Negara & Wilayah Dunia',
    priceIdr: 165000,
    strikePriceIdr: 210000,
    priceUsd: 11.0,
    stock: 65,
    soldCount: 780,
    rating: 4.85,
    features: [
      'CDKey langsung aktif di website 711proxy.com',
      'Sticky session hingga 60 menit per IP atau random per request',
      'Tersedia jutaan pool IP residential asli',
      'Cocok untuk scraping e-commerce dan social media marketing',
    ],
    sampleCodeFormat: '711-CDK-5GB-8419-XMN9',
  },
  {
    id: '711proxy-20gb',
    provider: '711proxy',
    providerName: '711Proxy Global',
    providerLogoText: '711 PROXY',
    providerBadgeColor: 'from-amber-500 to-orange-600',
    name: '711Proxy 20 GB Dynamic Residential',
    badge: 'Best Value',
    type: 'Dynamic Bandwidth Residential',
    typeKey: 'residential_rotating',
    ipPoolSize: '20 GB Traffic',
    deliveryMethod: 'Instant CDKey (Otomatis < 10 Detik)',
    protocol: 'HTTP / SOCKS5',
    validity: 'Aktif Selamanya (Tidak Hangus)',
    locations: '200+ Negara & Wilayah',
    priceIdr: 580000,
    strikePriceIdr: 750000,
    priceUsd: 38.5,
    stock: 33,
    soldCount: 360,
    rating: 4.9,
    features: [
      'Biaya hanya ~Rp 29.000 / GB',
      'Pilihan IP targeting negara dan ASN',
      'Uptime jaringan 99.9%',
      'Sangat lancar untuk bot Instagram, TikTok & Facebook Ads',
    ],
    sampleCodeFormat: '711-CDK-20G-9901-PQ82',
  },
  {
    id: 'isp-dedicated-indo-1',
    provider: 'isp_dedicated',
    providerName: 'Indo Residential ISP',
    providerLogoText: 'ISP ID',
    providerBadgeColor: 'from-emerald-600 to-teal-700',
    name: 'Static Residential ISP Indonesia (1 IP)',
    badge: 'IP Bersih 100%',
    type: 'Dedicated Static Residential ISP',
    typeKey: 'static_isp',
    ipPoolSize: '1 Dedicated Static IP',
    deliveryMethod: 'Format IP:Port:User:Pass',
    protocol: 'SOCKS5 / HTTP Dedicated',
    validity: '30 Hari (Bisa Diperpanjang)',
    locations: 'Jakarta / Surabaya / Bandung (Telkom / Biznet)',
    priceIdr: 75000,
    strikePriceIdr: 95000,
    priceUsd: 5.0,
    stock: 19,
    soldCount: 652,
    rating: 4.9,
    features: [
      'IP murni residensial ISP asli Indonesia (ASN Telkom / Biznet)',
      '0% Fraud Score di Scamalytics & IPQualityScore',
      'Bandwidth Unlimited kecepatan hingga 1 Gbps',
      'IP tetap statis sama selama 30 hari penuh',
    ],
    sampleCodeFormat: '103.187.22.41:1080:nodekpt_u:pass9921',
  },
  {
    id: 'mobile-4g-indo-rotasi',
    provider: 'mobile_4g',
    providerName: 'Mobile 4G LTE Indo',
    providerLogoText: '4G LTE',
    providerBadgeColor: 'from-rose-600 to-pink-600',
    name: 'Mobile 4G Rotating Proxy Indonesia',
    badge: 'Modem Real SIM',
    type: 'Mobile 4G Dedicated Modem',
    typeKey: 'mobile',
    ipPoolSize: 'Unlimited IP Pools Telkomsel / Indosat',
    deliveryMethod: 'IP:Port + URL Ganti IP 1-Klik',
    protocol: 'HTTP & SOCKS5',
    validity: '30 Hari (Bisa Diperpanjang)',
    locations: 'Indonesia (Telkomsel / Indosat Ooredoo)',
    priceIdr: 350000,
    strikePriceIdr: 420000,
    priceUsd: 23.0,
    stock: 7,
    soldCount: 289,
    rating: 4.95,
    features: [
      'Modem fisik real dengan kartu SIM Telkomsel/Indosat',
      'Rotasi IP instan via link URL API atau timer 1-10 menit',
      'Mustahil di-block oleh Instagram, TikTok, Shopee & Tokopedia',
      'Bandwidth Unlimited tanpa FUP throttling',
    ],
    sampleCodeFormat: 'http://mobile.nodekpt.id:8000/rotate?key=mob781',
  },
  {
    id: 'datacenter-ipv4-private',
    provider: 'datacenter',
    providerName: 'Datacenter Pro',
    providerLogoText: 'DC IPv4',
    providerBadgeColor: 'from-slate-700 to-zinc-800',
    name: 'Private Datacenter IPv4 1 Gbps',
    badge: 'Kecepatan Tinggi',
    type: 'Dedicated Datacenter Proxy',
    typeKey: 'datacenter',
    ipPoolSize: '1 Dedicated Datacenter IP',
    deliveryMethod: 'IP:Port:User:Pass',
    protocol: 'HTTP / HTTPS / SOCKS5',
    validity: '30 Hari',
    locations: 'Singapura / USA / Jerman',
    priceIdr: 25000,
    strikePriceIdr: 35000,
    priceUsd: 1.7,
    stock: 84,
    soldCount: 1420,
    rating: 4.8,
    features: [
      'Port 1 Gbps dedicated port kecepatan download maksimal',
      'Ping 5-15 ms untuk botting kecepatan tinggi',
      'Garansi IP bersih tanpa blacklist spam',
    ],
    sampleCodeFormat: '194.26.11.89:3128:dc_user:dc_pass882',
  },
];

interface ProxyMarketplacePageProps {
  isLightTheme: boolean;
  onBackToMainCatalog?: () => void;
}

export const ProxyMarketplacePage: React.FC<ProxyMarketplacePageProps> = ({
  isLightTheme,
  onBackToMainCatalog,
}) => {
  // Filters
  const [selectedProvider, setSelectedProvider] = useState<ProxyProviderId>('all');
  const [selectedType, setSelectedType] = useState<ProxyTypeId>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currency, setCurrency] = useState<'IDR' | 'USD'>('IDR');

  // Selected Proxy Card Model Style (7 distinct styles)
  const [activeCardStyle, setActiveCardStyle] =
    useState<ProxyCardStyleId>('voucher_ticket');
  const [showOrderButton, setShowOrderButton] = useState<boolean>(true);

  // Interactive IP Checker Sandbox state
  const [testIpInput, setTestIpInput] = useState<string>('182.253.119.82');
  const [isCheckingIp, setIsCheckingIp] = useState<boolean>(false);
  const [checkedIpResult, setCheckedIpResult] = useState<{
    ip: string;
    isp: string;
    country: string;
    city: string;
    fraudScore: number;
    protocol: string;
    latencyMs: number;
    type: string;
  } | null>({
    ip: '182.253.119.82',
    isp: 'PT Telekomunikasi Indonesia (Telkom/Indihome)',
    country: 'Indonesia 🇮🇩',
    city: 'Jakarta Pusat',
    fraudScore: 0,
    protocol: 'SOCKS5 / HTTPS (9proxy Residential)',
    latencyMs: 14,
    type: 'Clean Residential ISP (0% Fraud)',
  });

  // Purchase Simulation Modal state
  const [purchasingPkg, setPurchasingPkg] = useState<ProxyPackage | null>(null);
  const [paymentStep, setPaymentStep] = useState<'confirm' | 'generating' | 'success'>('confirm');
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Discount Notification / Info Style (10 styles including inline body/price discounts)
  const [discountNotificationStyle, setDiscountNotificationStyle] =
    useState<DiscountNotificationStyle>('coupon_box_inline');
  const [claimedVouchers, setClaimedVouchers] = useState<Record<string, string>>({});

  // Helper to wrap proxy card with discount overlay in the lower price/footer area
  const renderProxyCardWithDiscount = (pkg: ProxyPackage, cardNode: React.ReactNode) => {
    const discountable: DiscountableItem = {
      id: pkg.id,
      name: pkg.name,
      pricing: {
        monthlyIdr: pkg.priceIdr,
        strikeMonthlyIdr: pkg.strikePriceIdr,
      },
      stock: pkg.stock,
    };

    return (
      <div
        key={pkg.id}
        className="relative rounded-2xl overflow-hidden group flex flex-col justify-between"
      >
        {cardNode}
        <ProductDiscountOverlay
          product={discountable}
          style={discountNotificationStyle}
          isLightTheme={isLightTheme}
          claimedVouchers={claimedVouchers}
          onClaimVoucher={(pId, vCode) => {
            setClaimedVouchers((prev) => ({ ...prev, [pId]: vCode }));
          }}
        />
      </div>
    );
  };

  // Filtered packages
  const filteredPackages = PROXY_CATALOG.filter((pkg) => {
    if (selectedProvider !== 'all' && pkg.provider !== selectedProvider) return false;
    if (selectedType !== 'all' && pkg.typeKey !== selectedType) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        pkg.name.toLowerCase().includes(q) ||
        pkg.providerName.toLowerCase().includes(q) ||
        pkg.type.toLowerCase().includes(q) ||
        pkg.locations.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Handle IP Check Simulator
  const handleCheckIp = () => {
    setIsCheckingIp(true);
    setTimeout(() => {
      setIsCheckingIp(false);
      const is9Proxy = testIpInput.includes('9') || testIpInput.includes('182');
      setCheckedIpResult({
        ip: testIpInput || '182.253.119.82',
        isp: is9Proxy ? 'PT Telekomunikasi Indonesia (Telkom)' : 'Comcast Residential Network',
        country: is9Proxy ? 'Indonesia 🇮🇩' : 'United States 🇺🇸',
        city: is9Proxy ? 'Jakarta Selatan' : 'San Francisco, CA',
        fraudScore: 0,
        protocol: 'SOCKS5 / HTTP (High Anonymity Elite)',
        latencyMs: Math.floor(Math.random() * 15) + 12,
        type: 'Pure Residential IP (Safe for Ads & Bot)',
      });
    }, 600);
  };

  // Handle Order Simulation
  const handleOpenOrder = (pkg: ProxyPackage) => {
    setPurchasingPkg(pkg);
    setPaymentStep('confirm');
  };

  const handleSimulatePayment = () => {
    setPaymentStep('generating');
    setTimeout(() => {
      // Generate randomized realistic share code
      const randSuffix = Math.floor(1000 + Math.random() * 9000);
      const randMiddle = Math.random().toString(36).substring(2, 6).toUpperCase();
      const prefix = purchasingPkg?.provider === '9proxy' ? '9PX-ID' : '711-CDK';
      setGeneratedCode(`${prefix}-${randMiddle}-${randSuffix}`);
      setPaymentStep('success');
    }, 1200);
  };

  const handleCopyCode = () => {
    if (generatedCode) {
      navigator.clipboard.writeText(generatedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  return (
    <div className="space-y-12">
      {/* =========================================================================
          1. HERO HEADER: MARKETPLACE PROXY RESIDENTIAL & ISP
      ========================================================================= */}
      <section
        className={`relative p-8 sm:p-12 rounded-3xl border shadow-xl overflow-hidden transition-all ${
          isLightTheme
            ? 'bg-gradient-to-br from-[#0c2340] via-[#091a30] to-[#061426] text-white border-blue-900/50'
            : 'bg-gradient-to-br from-[#071324] via-[#09182f] to-[#06101d] text-white border-white/10'
        }`}
      >
        {/* Ambient Glowing Background Elements */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-gradient-to-b from-cyan-500/15 via-blue-600/10 to-transparent rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-[350px] h-[350px] bg-ryusan-orange/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl space-y-6">
          {/* Breadcrumb & Navigation */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-300">
            <button
              onClick={onBackToMainCatalog}
              className="hover:text-white transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>← Beranda NodeKPT</span>
            </button>
            <span>/</span>
            <span>Marketplace</span>
            <span>/</span>
            <span className="text-white font-bold bg-white/10 px-2 py-0.5 rounded-md">
              Proxy Residential & ISP
            </span>
          </div>

          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-ryusan-orange to-amber-500 text-white shadow-md">
              <Zap className="w-3.5 h-3.5" />
              <span>Reseller Resmi 9proxy & 711Proxy di Indonesia</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Marketplace Proxy Residential & ISP{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-200 to-emerald-300">
                Instan Otomatis.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Beli paket IP <strong>9proxy Share Code</strong>, <strong>711Proxy CDKey</strong>, dan{' '}
              <strong>Residential ISP Statis</strong> dengan pengiriman kode otomatis dalam hitungan
              detik. Bayar langsung pakai <strong>QRIS & Rupiah lokal</strong> tanpa kartu kredit.
            </p>
          </div>

          {/* 4 Trust Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              { label: 'Instant Share Code', desc: 'Auto kirim < 10 detik', icon: Zap },
              { label: 'Non-Expiring Validity', desc: 'IP aktif selamanya', icon: Clock },
              { label: '0% Fraud Score', desc: 'IP ISP bersih tanpa ban', icon: ShieldCheck },
              { label: 'Bayar via QRIS', desc: 'BCA, DANA, GoPay, OVO', icon: QrCode },
            ].map((b, idx) => {
              const IconC = b.icon;
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex items-center gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-cyan-400/10 border border-cyan-400/20 text-cyan-300 flex items-center justify-center shrink-0">
                    <IconC className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-xs text-white block">{b.label}</strong>
                    <span className="text-[10px] text-slate-400">{b.desc}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          2. INTERACTIVE LIVE IP & FRAUD SCORE CHECKER SANDBOX WIDGET
      ========================================================================= */}
      <section
        className={`p-6 sm:p-8 rounded-3xl border shadow-md transition-all ${
          isLightTheme
            ? 'bg-white border-slate-200 text-ryusan-dark'
            : 'bg-[#0f2341] border-white/10 text-white'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-6 pb-6 border-b border-black/5 dark:border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-500 uppercase tracking-wider mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Tool Penguji Langsung (IP Inspector & Fraud Score)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Cek Kualitas & Kebersihan IP Proxy
            </h2>
            <p className={`text-xs sm:text-sm mt-0.5 ${isLightTheme ? 'text-slate-500' : 'text-slate-300'}`}>
              Uji IP residential untuk memastikan 0% fraud score dan bebas dari blacklist bot/ads verification.
            </p>
          </div>

          {/* Quick Test Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 font-mono">Coba Sample:</span>
            <button
              type="button"
              onClick={() => {
                setTestIpInput('182.253.119.82');
                handleCheckIp();
              }}
              className="px-3 py-1 rounded-xl bg-blue-500/10 text-blue-600 dark:text-cyan-300 text-xs font-mono font-semibold border border-blue-200 dark:border-blue-500/20 hover:bg-blue-500/20 transition-colors cursor-pointer"
            >
              🇮🇩 9proxy Indo (182.253.x)
            </button>
            <button
              type="button"
              onClick={() => {
                setTestIpInput('73.189.44.112');
                handleCheckIp();
              }}
              className="px-3 py-1 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-mono font-semibold border border-amber-200 dark:border-amber-500/20 hover:bg-amber-500/20 transition-colors cursor-pointer"
            >
              🇺🇸 711Proxy US (73.189.x)
            </button>
          </div>
        </div>

        {/* Input & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 mb-6">
          <div className="relative flex-1 w-full">
            <Globe className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={testIpInput}
              onChange={(e) => setTestIpInput(e.target.value)}
              placeholder="Masukkan IP atau host proxy (contoh: 182.253.119.82)"
              className={`w-full pl-11 pr-4 py-3 rounded-2xl border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ryusan-orange ${
                isLightTheme
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                  : 'bg-[#122849] border-white/10 text-white placeholder-slate-400'
              }`}
            />
          </div>
          <button
            type="button"
            onClick={handleCheckIp}
            disabled={isCheckingIp}
            className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-ryusan-blue text-white font-bold text-xs sm:text-sm hover:bg-ryusan-blue-dark transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-500/20 shrink-0"
          >
            {isCheckingIp ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>{isCheckingIp ? 'Memeriksa...' : 'Periksa Reputasi IP'}</span>
          </button>
        </div>

        {/* Checked Result Card */}
        {checkedIpResult && (
          <div
            className={`p-5 rounded-2xl border ${
              isLightTheme
                ? 'bg-slate-50/80 border-slate-200'
                : 'bg-[#122849]/60 border-white/10'
            }`}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Alamat IP</span>
                <strong className="text-sm font-mono text-ryusan-blue dark:text-cyan-300 block">
                  {checkedIpResult.ip}
                </strong>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">ISP & ASN</span>
                <strong className="text-xs font-semibold block truncate">
                  {checkedIpResult.isp}
                </strong>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Lokasi & Kota</span>
                <strong className="text-xs font-semibold block">
                  {checkedIpResult.city}, {checkedIpResult.country}
                </strong>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Fraud Score</span>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <strong className="text-xs font-bold text-emerald-500">
                    {checkedIpResult.fraudScore}/100 (Clean)
                  </strong>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Protokol & Latency</span>
                <strong className="text-xs font-mono text-amber-500 block">
                  {checkedIpResult.latencyMs} ms · SOCKS5
                </strong>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =========================================================================
          3. PROVIDER TABS, FILTERS & CURRENCY TOGGLE
      ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Provider Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
          {[
            { id: 'all', label: 'Semua Proxy', count: PROXY_CATALOG.length },
            { id: '9proxy', label: '9proxy (Share Code)', badge: 'Resmi' },
            { id: '711proxy', label: '711Proxy (CDKey)', badge: 'Dynamic' },
            { id: 'isp_dedicated', label: 'ISP Statis ID/US', badge: 'Murni' },
            { id: 'mobile_4g', label: 'Mobile 4G LTE', badge: 'Real SIM' },
            { id: 'datacenter', label: 'Datacenter IPv4', badge: 'Fast' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedProvider(tab.id as ProxyProviderId)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedProvider === tab.id
                  ? 'bg-ryusan-orange text-white shadow-md'
                  : isLightTheme
                  ? 'text-slate-700 hover:text-slate-900 hover:bg-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 font-mono">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Right Controls: Search & Currency */}
        <div className="flex items-center gap-3 self-start lg:self-auto">
          {/* Search */}
          <div className="relative w-48 sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari paket, 100 IP..."
              className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-ryusan-orange ${
                isLightTheme
                  ? 'bg-white border-slate-200 text-slate-900'
                  : 'bg-[#122849] border-white/10 text-white'
              }`}
            />
          </div>

          {/* Currency Switcher */}
          <div className="flex items-center bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 p-1 rounded-xl text-xs font-mono font-bold">
            <button
              onClick={() => setCurrency('IDR')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                currency === 'IDR'
                  ? 'bg-ryusan-blue text-white'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
              }`}
            >
              IDR (Rp)
            </button>
            <button
              onClick={() => setCurrency('USD')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                currency === 'USD'
                  ? 'bg-ryusan-blue text-white'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
              }`}
            >
              USD ($)
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3.5 INTERACTIVE CARD STYLE SWITCHER PANEL (7 PROXY CARD MODELS)
      ========================================================================= */}
      <section
        className={`p-5 sm:p-6 rounded-3xl border shadow-sm transition-all ${
          isLightTheme
            ? 'bg-white border-slate-200 text-ryusan-dark'
            : 'bg-[#0f2341] border-white/10 text-white'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-black/5 dark:border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-ryusan-orange uppercase tracking-wider mb-1">
              <Sparkles className="w-4 h-4 text-ryusan-orange" />
              <span>Pilihan Model Desain Kotak Box Proxy</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
              Eksplorasi 7 Gaya Kartu Marketplace Proxy
            </h3>
            <p className={`text-xs mt-0.5 ${isLightTheme ? 'text-slate-500' : 'text-slate-300'}`}>
              Pilih gaya kartu yang paling cocok untuk tampilan e-commerce produk proxy Anda.
            </p>
          </div>

          {/* Toggle: Tampilkan / Sembunyikan Tombol Pesan */}
          <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 shrink-0 self-start lg:self-auto">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-300">
              Tombol Pesan:
            </span>
            <button
              type="button"
              onClick={() => setShowOrderButton(!showOrderButton)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                showOrderButton
                  ? 'bg-ryusan-orange text-white shadow-sm'
                  : 'bg-black/10 dark:bg-white/10 text-slate-500 dark:text-slate-400'
              }`}
            >
              {showOrderButton ? '✓ Ditampilkan' : '✕ Disembunyikan (Tanpa Tombol)'}
            </button>
          </div>
        </div>

        {/* 7 Card Model Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-4">
          {PROXY_CARD_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveCardStyle(st.id)}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                activeCardStyle === st.id
                  ? 'bg-gradient-to-br from-ryusan-orange to-amber-500 text-white border-transparent shadow-lg shadow-orange-500/25 scale-[1.02]'
                  : isLightTheme
                  ? 'bg-slate-50 hover:bg-white border-slate-200 text-slate-800'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
              }`}
            >
              <div>
                <div className="text-2xl mb-1.5">{st.icon}</div>
                <strong className="text-xs font-bold leading-tight block">
                  {st.name.split(':')[1] || st.name}
                </strong>
              </div>
              <span
                className={`text-[9px] font-mono mt-2 inline-block px-1.5 py-0.5 rounded ${
                  activeCardStyle === st.id
                    ? 'bg-black/20 text-white'
                    : 'bg-ryusan-blue/10 text-ryusan-blue dark:text-cyan-300'
                }`}
              >
                {st.badge}
              </span>
            </button>
          ))}
        </div>

        {/* Active Model Description Banner */}
        {/* Active Model Description Banner */}
        <div className="mt-4 p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-ryusan-blue dark:text-cyan-300">
              Model Aktif:
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              {PROXY_CARD_STYLES.find((s) => s.id === activeCardStyle)?.description}
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-400">
            {filteredPackages.length} Paket Ditampilkan
          </span>
        </div>

        {/* Fitur Notifikasi & Info Diskon di Kartu Proxy (6 Model + 1-Click Voucher Claim) */}
        <div
          className={`mt-4 pt-4 border-t ${
            isLightTheme ? 'border-slate-200/80' : 'border-white/10'
          } space-y-3`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-ryusan-orange flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-ryusan-orange" />
                <span>Fitur Notifikasi & Info Diskon di Kartu Proxy:</span>
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-ryusan-orange/15 text-ryusan-orange font-bold">
                Promo & Flash Sale
              </span>
            </div>

            {/* Quick voucher claim helper */}
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  const newVouchers: Record<string, string> = {};
                  filteredPackages.forEach((p) => {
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
                  Reset ({Object.keys(claimedVouchers).length})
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

      {/* =========================================================================
          4. PROXY PRODUCTS GRID (DYNAMICALLY RENDERS THE SELECTED CARD MODEL)
      ========================================================================= */}
      <div
        className={
          activeCardStyle === 'compact_ecom'
            ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4'
            : activeCardStyle === 'split_dualtone'
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-6'
            : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
        }
      >
        {filteredPackages.map((pkg) => {
          let cardNode: React.ReactNode;
          if (activeCardStyle === 'voucher_ticket') {
            cardNode = (
              <ProxyVoucherTicketCard
                pkg={pkg}
                currency={currency}
                onOrder={handleOpenOrder}
                showOrderButton={showOrderButton}
                isLightTheme={isLightTheme}
              />
            );
          } else if (activeCardStyle === 'cyber_hud') {
            cardNode = (
              <ProxyCyberHudCard
                pkg={pkg}
                currency={currency}
                onOrder={handleOpenOrder}
                showOrderButton={showOrderButton}
                isLightTheme={isLightTheme}
              />
            );
          } else if (activeCardStyle === 'glass_3d') {
            cardNode = (
              <Proxy3DGlassCard
                pkg={pkg}
                currency={currency}
                onOrder={handleOpenOrder}
                showOrderButton={showOrderButton}
                isLightTheme={isLightTheme}
              />
            );
          } else if (activeCardStyle === 'anime_agent') {
            cardNode = (
              <ProxyAnimeAgentCard
                pkg={pkg}
                currency={currency}
                onOrder={handleOpenOrder}
                showOrderButton={showOrderButton}
                isLightTheme={isLightTheme}
              />
            );
          } else if (activeCardStyle === 'compact_ecom') {
            cardNode = (
              <ProxyCompactEcomCard
                pkg={pkg}
                currency={currency}
                onOrder={handleOpenOrder}
                showOrderButton={showOrderButton}
                isLightTheme={isLightTheme}
              />
            );
          } else if (activeCardStyle === 'enterprise_ledger') {
            cardNode = (
              <ProxyEnterpriseLedgerCard
                pkg={pkg}
                currency={currency}
                onOrder={handleOpenOrder}
                showOrderButton={showOrderButton}
                isLightTheme={isLightTheme}
              />
            );
          } else {
            cardNode = (
              <ProxySplitDualToneCard
                pkg={pkg}
                currency={currency}
                onOrder={handleOpenOrder}
                showOrderButton={showOrderButton}
                isLightTheme={isLightTheme}
              />
            );
          }

          return renderProxyCardWithDiscount(pkg, cardNode);
        })}
      </div>

      {/* =========================================================================
          5. EDUCATIONAL HOW-TO: CARA REDEEM SHARE CODE 9PROXY & 711PROXY
      ========================================================================= */}
      <section
        className={`p-8 sm:p-10 rounded-3xl border shadow-sm transition-all ${
          isLightTheme
            ? 'bg-gradient-to-br from-blue-50/50 via-white to-slate-50 border-blue-200 text-ryusan-dark'
            : 'bg-gradient-to-br from-[#0c1c33] via-[#091729] to-[#071322] border-white/10 text-white'
        }`}
      >
        <div className="max-w-3xl mb-8 space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-ryusan-blue uppercase tracking-wider">
            <Info className="w-4 h-4" />
            <span>Panduan Penggunaan Cepat</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Cara Menggunakan Share Code & CDKey
          </h2>
          <p className={`text-xs sm:text-sm ${isLightTheme ? 'text-slate-600' : 'text-slate-300'}`}>
            Setelah pembayaran QRIS berhasil, kode langsung muncul di dashboard Anda dan bisa diaktifkan dalam 3 langkah mudah:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              title: 'Dapatkan Kode Instan',
              desc: 'Begitu pembayaran QRIS/VA berhasil, Anda menerima Share Code 9proxy atau CDKey 711Proxy di layar & email.',
              icon: QrCode,
            },
            {
              step: '02',
              title: 'Buka Aplikasi / Dashboard',
              desc: 'Buka aplikasi resmi 9proxy atau login di web 711proxy.com, lalu klik menu "Redeem Code" atau "Add Share Code".',
              icon: ExternalLink,
            },
            {
              step: '03',
              title: 'IP Langsung Masuk Kuota',
              desc: 'Masukkan kode Anda, kuota IP langsung bertambah ke akun Anda tanpa tanggal kedaluwarsa (aktif selamanya)!',
              icon: CheckCircle2,
            },
          ].map((st, sIdx) => {
            const IconC = st.icon;
            return (
              <div
                key={sIdx}
                className={`p-6 rounded-2xl border transition-all ${
                  isLightTheme
                    ? 'bg-white border-slate-200 shadow-sm'
                    : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-ryusan-blue/10 text-ryusan-blue flex items-center justify-center">
                    <IconC className="w-5 h-5" />
                  </div>
                  <span className="text-xl font-mono font-extrabold text-slate-300 dark:text-slate-600">
                    {st.step}
                  </span>
                </div>
                <h3 className="font-bold text-base mb-2">{st.title}</h3>
                <p className={`text-xs leading-relaxed ${isLightTheme ? 'text-slate-600' : 'text-slate-400'}`}>
                  {st.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          6. INSTANT CHECKOUT & SHARE CODE GENERATOR SIMULATOR MODAL
      ========================================================================= */}
      {purchasingPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div
            className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden transition-all ${
              isLightTheme ? 'bg-white border-slate-200 text-ryusan-dark' : 'bg-[#0e213b] border-white/15 text-white'
            }`}
          >
            {/* Modal Header */}
            <div className="p-6 border-b border-black/5 dark:border-white/10 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-cyan-500 font-bold uppercase tracking-wider block">
                  Simulasi Pembelian Instan
                </span>
                <h3 className="text-lg font-extrabold">{purchasingPkg.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPurchasingPkg(null)}
                className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/20 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {paymentStep === 'confirm' && (() => {
                const activeVoucher = claimedVouchers[purchasingPkg.id];
                const discountRate =
                  activeVoucher === 'MEGA50' || activeVoucher === 'FLASH50'
                    ? 0.5
                    : activeVoucher === 'DISKON10'
                    ? 0.1
                    : activeVoucher
                    ? 0.2
                    : 0;
                const discountNominal = Math.round(purchasingPkg.priceIdr * discountRate);
                const finalPriceIdr = purchasingPkg.priceIdr - discountNominal;

                return (
                  <div className="space-y-4">
                    {/* Order Summary Box */}
                    <div
                      className={`p-4 rounded-2xl border space-y-2 text-xs font-mono ${
                        isLightTheme ? 'bg-slate-50 border-slate-200' : 'bg-black/30 border-white/10'
                      }`}
                    >
                      <div className="flex justify-between">
                        <span className="text-slate-400">Provider:</span>
                        <strong className="text-ryusan-blue dark:text-cyan-300">
                          {purchasingPkg.providerName}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Jumlah IP / Kuota:</span>
                        <strong>{purchasingPkg.ipPoolSize}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Pengiriman:</span>
                        <strong className="text-emerald-500">{purchasingPkg.deliveryMethod}</strong>
                      </div>
                      {activeVoucher && (
                        <div className="flex justify-between text-emerald-500 font-bold bg-emerald-500/10 p-2 rounded-xl">
                          <span>✓ Kupon {activeVoucher} Aktif:</span>
                          <span>-Rp {discountNominal.toLocaleString('id-ID')} ({Math.round(discountRate * 100)}%)</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-2 border-t border-black/5 dark:border-white/10 text-sm">
                        <span className="font-bold">Total Pembayaran:</span>
                        <div className="text-right">
                          {activeVoucher && (
                            <span className="text-xs text-slate-400 line-through mr-2">
                              Rp {purchasingPkg.priceIdr.toLocaleString('id-ID')}
                            </span>
                          )}
                          <strong className="text-ryusan-orange font-bold text-base">
                            Rp {finalPriceIdr.toLocaleString('id-ID')}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Payment Method Selector Preview */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold block">Pilih Metode Pembayaran Cepat:</span>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl border-2 border-ryusan-orange bg-orange-500/10 flex items-center justify-center gap-1.5 font-bold text-ryusan-orange">
                          <QrCode className="w-4 h-4" />
                          <span>QRIS Instan</span>
                        </div>
                        <div className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-center gap-1.5 text-slate-500">
                          <span>BCA Virtual</span>
                        </div>
                        <div className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-center gap-1.5 text-slate-500">
                          <span>DANA / GoPay</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSimulatePayment}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 hover:scale-[1.01] transition-transform cursor-pointer"
                    >
                      Konfirmasi & Bayar via QRIS (Rp {finalPriceIdr.toLocaleString('id-ID')})
                    </button>
                  </div>
                );
              })()}

              {paymentStep === 'generating' && (
                <div className="py-8 text-center space-y-4">
                  <RefreshCw className="w-12 h-12 text-ryusan-orange animate-spin mx-auto" />
                  <div>
                    <h4 className="font-bold text-base">Memverifikasi Pembayaran QRIS...</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Generating kode share unik langsung dari server {purchasingPkg.providerName}...
                    </p>
                  </div>
                </div>
              )}

              {paymentStep === 'success' && (
                <div className="space-y-5 text-center">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto text-2xl">
                    🎉
                  </div>
                  <div>
                    <h4 className="text-lg font-extrabold text-emerald-500">
                      Pembayaran Berhasil Terkonfirmasi!
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Berikut adalah kode aktivasi resmi paket {purchasingPkg.name} Anda:
                    </p>
                  </div>

                  {/* Generated Code Box */}
                  <div className="p-4 rounded-2xl bg-black/60 border border-emerald-500/30 font-mono text-center space-y-2">
                    <span className="text-[10px] text-emerald-400 uppercase tracking-wider block">
                      Kode Share Resmi NodeKPT:
                    </span>
                    <div className="text-xl sm:text-2xl font-extrabold text-white tracking-widest select-all">
                      {generatedCode}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-sans font-bold transition-colors cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-400" />
                          <span>Berhasil Disalin ke Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-cyan-300" />
                          <span>Salin Kode Share</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    *Kode ini juga telah otomatis dikirimkan ke invoice dashboard Anda.
                  </p>

                  <button
                    type="button"
                    onClick={() => setPurchasingPkg(null)}
                    className="w-full py-3 rounded-2xl bg-ryusan-blue text-white font-bold text-xs hover:bg-ryusan-blue-dark transition-colors cursor-pointer"
                  >
                    Tutup & Simpan Kode
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
