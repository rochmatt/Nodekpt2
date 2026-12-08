export interface Product {
  id: string;
  name: string;
  category: 'vps' | 'baremetal' | 'proxy' | 'gpu';
  categoryLabel: string;
  badge?: string;
  description: string;
  location: {
    country: string;
    flag: string;
    city: string;
    code: string;
    pingMs: number;
  };
  specs: {
    cpu: string;
    ram: string;
    storage: string;
    bandwidth: string;
    portSpeed: string;
    ddosProtection?: string;
    ipType?: string;
    datacenter?: string;
  };
  pricing: {
    monthlyIdr: number;
    yearlyIdr: number;
    hourlyIdr?: number;
    strikeMonthlyIdr?: number;
    isOneTime?: boolean;
    setupFeeIdr?: number;
  };
  stock: number;
  soldCount: number;
  image: string;
  popular?: boolean;
  osSupported: string[];
}

export const PRODUCTS_DATA: Product[] = [
  {
    id: 'flexscloud-rdp-linux',
    name: 'FlexsCloud RDP / Linux',
    category: 'vps',
    categoryLabel: 'Cloud VPS',
    badge: 'Paling Populer',
    description: 'High-speed NVMe cloud instance dengan akses Full Root / Administrator RDP.',
    location: {
      country: 'Indonesia',
      flag: '🇮🇩',
      city: 'Jakarta Cyber IDC',
      code: 'ID',
      pingMs: 4,
    },
    specs: {
      cpu: '2 vCPU Intel Xeon 3.4 GHz',
      ram: '4 GB DDR4 RAM',
      storage: '50 GB Enterprise NVMe',
      bandwidth: 'Unlimited Traffic',
      portSpeed: '10 Gbps Lokal / 1 Gbps Intl',
      ddosProtection: 'Included 500 Gbps Anti-DDoS',
      datacenter: 'Tier-3 DCI Indonesia',
    },
    pricing: {
      monthlyIdr: 250000,
      yearlyIdr: 2400000,
      hourlyIdr: 450,
      strikeMonthlyIdr: 300000,
    },
    stock: 5,
    soldCount: 84,
    image: '/src/assets/images/nodekpt_datacenter_rack_1792407943243.jpg',
    popular: true,
    osSupported: ['Ubuntu 24.04', 'Windows Server 2022', 'Debian 12', 'AlmaLinux 9'],
  },
  {
    id: 'residential-proxy-5ip',
    name: 'Residential Proxy 5 IP',
    category: 'proxy',
    categoryLabel: 'Residential Proxy',
    badge: 'Best Value',
    description: 'Clean residential IP ISP murni tanpa blacklist untuk scraping, botting, dan ads verify.',
    location: {
      country: 'Global / Multi-Region',
      flag: '🌐',
      city: 'Worldwide Pool',
      code: 'GLOBAL',
      pingMs: 12,
    },
    specs: {
      cpu: 'Dedicated Proxy Gateway',
      ram: 'High Concurrent Session',
      storage: '5 Static Clean IPs',
      bandwidth: 'Unmetered SOCKS5 / HTTP',
      portSpeed: '1 Gbps Dedicated Link',
      ipType: 'Static Residential ISP (Indihome / Biznet / US Comcast)',
      datacenter: 'Residential Autonomous System',
    },
    pricing: {
      monthlyIdr: 5000,
      yearlyIdr: 50000,
      isOneTime: true,
      strikeMonthlyIdr: 10000,
    },
    stock: 99,
    soldCount: 342,
    image: '/src/assets/images/nodekpt_proxy_network_1792407944117.jpg',
    popular: false,
    osSupported: ['HTTP / HTTPS', 'SOCKS5', 'Shadowsocks', 'WireGuard'],
  },
  {
    id: 'bare-metal-4c8t',
    name: 'Bare Metal 4 Core / 8 Thread',
    category: 'baremetal',
    categoryLabel: 'Bare Metal Dedicated',
    badge: 'Hardware Dedicated',
    description: 'Server fisik tanpa virtualisasi overhead untuk database berat, game server, dan virtualization.',
    location: {
      country: 'United States',
      flag: '🇺🇸',
      city: 'Dallas Tier-4 DC',
      code: 'US',
      pingMs: 180,
    },
    specs: {
      cpu: 'Intel Xeon E-2276G (4C/8T 4.9GHz)',
      ram: '32 GB ECC DDR4',
      storage: '2x 240 GB Enterprise NVMe (RAID)',
      bandwidth: '30 TB / Bulan',
      portSpeed: '1 Gbps Unmetered Dedicated',
      ddosProtection: 'Corero SmartWall 1.2 Tbps',
      datacenter: 'Tier-4 Equinix DA1',
    },
    pricing: {
      monthlyIdr: 600000,
      yearlyIdr: 6000000,
      hourlyIdr: 1200,
      strikeMonthlyIdr: 750000,
    },
    stock: 3,
    soldCount: 19,
    image: '/src/assets/images/nodekpt_baremetal_server_1792407944554.jpg',
    popular: true,
    osSupported: ['Proxmox VE 8', 'Ubuntu 24.04 LTS', 'VMware ESXi', 'Debian 12', 'Custom ISO / IPMI'],
  },
  {
    id: 'amd-epyc-compute-ultra',
    name: 'AMD EPYC Compute Ultra VPS',
    category: 'vps',
    categoryLabel: 'Compute Cloud',
    badge: 'Extreme Performance',
    description: 'Generasi terbaru AMD EPYC Zen4 dengan clock speed tinggi dan bandwidth 10 Gbps.',
    location: {
      country: 'Singapore',
      flag: '🇸🇬',
      city: 'Equinix SG1',
      code: 'SG',
      pingMs: 18,
    },
    specs: {
      cpu: '8 vCPU AMD EPYC 9654 Zen4',
      ram: '16 GB DDR5 4800MHz',
      storage: '120 GB PCIe 4.0 NVMe (7000 MB/s)',
      bandwidth: '10 TB / Bulan',
      portSpeed: '10 Gbps Redundant',
      ddosProtection: 'Path.net Advanced 2 Tbps',
      datacenter: 'Singtel Megawisata Equinix',
    },
    pricing: {
      monthlyIdr: 420000,
      yearlyIdr: 4200000,
      hourlyIdr: 800,
      strikeMonthlyIdr: 500000,
    },
    stock: 6,
    soldCount: 47,
    image: '/src/assets/images/nodekpt_cloud_processor_1792410155865.jpg',
    popular: false,
    osSupported: ['Ubuntu 24.04', 'Debian 12', 'CentOS Stream 9', 'Arch Linux'],
  },
  {
    id: 'bare-metal-epyc-enterprise',
    name: 'Bare Metal EPYC 16 Core / 32 Thread',
    category: 'baremetal',
    categoryLabel: 'Enterprise Dedicated',
    badge: 'Top Tier Hosting',
    description: 'Pusat komputasi mission-critical dengan IPMI KVM over IP dan dual redundant power supply.',
    location: {
      country: 'Indonesia',
      flag: '🇮🇩',
      city: 'Jakarta Cyber IDC 1',
      code: 'ID',
      pingMs: 5,
    },
    specs: {
      cpu: 'AMD EPYC 7302P (16C/32T 3.3GHz)',
      ram: '64 GB Registered ECC DDR4',
      storage: '2x 1 TB NVMe Micron Enterprise',
      bandwidth: 'Open Peering IIX 10G / Intl 1G',
      portSpeed: '10 Gbps Uplink (Dual NIC)',
      ddosProtection: 'Arbor Peakflow Inline DDoS Shield',
      datacenter: 'IDC Cyber 1 Mampang Tier-3',
    },
    pricing: {
      monthlyIdr: 1850000,
      yearlyIdr: 18500000,
      hourlyIdr: 3500,
      strikeMonthlyIdr: 2200000,
    },
    stock: 2,
    soldCount: 11,
    image: '/src/assets/images/nodekpt_clean_datacenter_aisle_1792410155135.jpg',
    popular: false,
    osSupported: ['Proxmox 8.2', 'Windows Server 2022', 'Ubuntu 24.04', 'IPMI Remote Media'],
  },
  {
    id: 'gpu-cloud-rtx4090',
    name: 'Cloud GPU NVIDIA RTX 4090 24GB',
    category: 'gpu',
    categoryLabel: 'AI Cloud GPU',
    badge: 'AI & Deep Learning',
    description: 'Siap untuk fine-tuning LLM, Stable Diffusion, Blender render farm, dan inferensi AI.',
    location: {
      country: 'Japan',
      flag: '🇯🇵',
      city: 'Tokyo Equinix TY2',
      code: 'JP',
      pingMs: 72,
    },
    specs: {
      cpu: '16 vCPU Intel Xeon Platinum',
      ram: '64 GB DDR5 RAM + 24 GB VRAM',
      storage: '500 GB NVMe Gen4 Storage',
      bandwidth: 'Unmetered 1 Gbps',
      portSpeed: '2.5 Gbps Low Latency',
      ddosProtection: 'Enterprise Anti-DDoS',
      datacenter: 'Tokyo Shibuya Tier-3+',
    },
    pricing: {
      monthlyIdr: 1450000,
      yearlyIdr: 14500000,
      hourlyIdr: 2900,
      strikeMonthlyIdr: 1750000,
    },
    stock: 1,
    soldCount: 28,
    image: '/src/assets/images/nodekpt_gpu_datacenter_1792407944542.jpg',
    popular: true,
    osSupported: ['Ubuntu 22.04 + CUDA 12.4', 'PyTorch 2.4 Pre-installed', 'TensorFlow', 'ComfyUI Image'],
  },
];

export interface CardStyleOption {
  id:
    | 'ryusan_light'
    | 'ryusan_dark'
    | 'm_two_grid_ryusan'
    | 'm_two_grid_nobtn'
    | 'm_two_grid_cyber'
    | 'm_two_grid_ecom'
    | 'm_two_grid_slate'
    | 'm_two_grid_scarcity'
    | 'm_two_grid'
    | 'thumb_top_nobtn'
    | 'thumb_ecom_nobtn'
    | 'thumb_top'
    | 'thumb_bento'
    | 'thumb_cyber_hud'
    | 'thumb_clean_ent'
    | 'thumb_gaming_rdp'
    | 'thumb_split'
    | 'thumb_floating'
    | 'thumb_ecommerce'
    | 'style2'
    | 'style1'
    | 'style3'
    | 'style4';
  name: string;
  badge: string;
  summary: string;
  pros: string[];
  bestFor: string;
  hasThumbnail: boolean;
  isNew?: boolean;
}

export const CARD_STYLES: CardStyleOption[] = [
  {
    id: 'ryusan_light',
    name: 'Ryusan.id x NodeKPT: Clean White & Trust Blue (Mode Terang)',
    badge: 'Gaya Ryusan.id',
    summary: 'Perpaduan langsung desain kartu ryusan.id (rasio 4:3, badge Verified NodeKPT Official, rating bintang 4.9, warna Trust Blue #0064d2 & Orange #ff6b00) dengan grid spesifikasi server NodeKPT.',
    pros: [
      'Identik dengan estetika bersih, terang, dan terpercaya dari ryusan.id',
      'Dilengkapi baris Verified Official & Guard SLA untuk meningkatkan konversi',
      'Mendukung mode Dengan Tombol "Beli" maupun Tanpa Tombol (Klik Kartu)',
    ],
    bestFor: 'Tampilan utama katalog NodeKPT bergaya marketplace modern & terpercaya.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'ryusan_dark',
    name: 'Ryusan.id x NodeKPT: Royal Navy Dark (Mode Gelap)',
    badge: 'Ryusan Navy',
    summary: 'Versi Royal Navy (#0f2341 & #0a1628) dari desain ryusan.id yang dipadukan dengan spek teknis vCPU, RAM, NVMe, dan indikator latensi ping.',
    pros: [
      'Memadukan palet biru-navy khas ryusan.id dengan tema server infrastruktur',
      'Kontras tinggi dengan aksen Sky Blue (#1a8cff) dan Action Orange (#ff6b00)',
      'Mendukung mode Dengan Tombol maupun Tanpa Tombol',
    ],
    bestFor: 'Pengunjung yang menyukai tema gelap biru navy khas ryusan.id.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'm_two_grid_ryusan',
    name: 'Mobile 2-Grid: Ryusan.id Edition (2-Kolom HP)',
    badge: 'Ryusan 2-Grid HP',
    summary: 'Versi 2-kolom berdampingan di layar HP dengan gaya ryusan.id: foto 4:3, chip spek ringkas, Verified Badge, dan harga biru kontras.',
    pros: [
      'Menampilkan 2 produk bersebelahan di layar smartphone dengan gaya ryusan.id',
      'Bisa diaktifkan dengan tombol "Beli" atau tanpa tombol sama sekali',
      'Mendukung tema Terang (Putih) maupun Gelap (Navy)',
    ],
    bestFor: 'Katalog mobile 2-kolom dengan tingkat kepercayaan tinggi.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'm_two_grid_nobtn',
    name: 'Mobile 2-Grid: Tanpa Tombol "Pesan" (Full Tap Card)',
    badge: 'Tanpa Tombol (HP)',
    summary: 'Desain 2-kolom mobile bersih tanpa tombol "Pesan": seluruh kotak dapat diklik langsung (seperti feed Tokopedia/Shopee), bagian bawah fokus pada Harga, Rating ★ 4.9, Terjual & Sisa Stok.',
    pros: [
      'Bebas dari keramaian tombol di layar HP yang sempit',
      'Seluruh area kotak produk menjadi tombol sentuh (full-card tap)',
      'Harga terlihat lebih lega dan tidak terpotong oleh tombol',
      'Persis seperti tampilan feed marketplace modern (Tokopedia/Shopee)',
    ],
    bestFor: 'Tampilan katalog mobile 2-kolom yang bersih, rapi, dan fokus pada produk.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'thumb_top_nobtn',
    name: 'Desktop Top Banner: Tanpa Tombol "Pesan" (Clean Clickable)',
    badge: 'Tanpa Tombol (Desktop)',
    summary: 'Desain Top Banner Desktop tanpa tombol "Pesan": seluruh kartu bisa diklik untuk membuka detail/order, sedangkan bagian bawah menampilkan Harga di kiri dan Sisa Stok + Jumlah Terjual di kanan.',
    pros: [
      'Visual katalog desktop jauh lebih bersih dan elegan',
      'Pengunjung cukup klik di mana saja pada kartu untuk membeli',
      'Bagian bawah kartu lebih rapi tanpa deretan tombol berulang',
    ],
    bestFor: 'Katalog Cloud VPS & Bare Metal desktop bergaya bersih minimalis.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'thumb_ecom_nobtn',
    name: 'Desktop E-Commerce: Tanpa Tombol "Pesan" (Clean Retail)',
    badge: 'Tanpa Tombol (E-Com)',
    summary: 'Gaya toko online persegi 1:1 tanpa tombol "Pesan Sekarang" di bawahnya. Fokus penuh pada foto produk, rating 4.9, spesifikasi singkat, dan harga diskon.',
    pros: [
      'Tampilan etalase toko online bersih tanpa tombol memenuhi layar',
      'Klik kartu langsung membuka modal konfigurasi pesanan',
      'Tinggi kartu lebih ringkas dan hemat ruang vertikal',
    ],
    bestFor: 'Etalase Proxy Residential, RDP, dan produk digital.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'm_two_grid_cyber',
    name: 'Mobile 2-Grid 1: Cyber Slate [Pilihan 2 Kolom]',
    badge: '2-Kolom Mobile',
    summary: 'Desain 2-kolom mobile paling seimbang: Thumbnail 16:10, judul 2 baris, micro spec chips (vCPU/RAM), latency ping, dan opsi dengan/tanpa tombol pesan.',
    pros: [
      'Menampilkan 2 produk bersebelahan dalam layar HP',
      'Pengunjung melihat 4 produk sekaligus dalam 1 pandangan layar',
      'Proporsi kartu kompak ~170px sangat rapi dan ergonomis',
      'Aksen emerald khas NodeKPT',
    ],
    bestFor: 'Marketplace Cloud VPS & RDP utama dengan konversi klik tertinggi.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'm_two_grid_ecom',
    name: 'Mobile 2-Grid 2: E-Commerce Toko [Pilihan 2 Kolom]',
    badge: 'Gaya E-Commerce HP',
    summary: 'Inspirasi marketplace Indonesia (Tokopedia/Shopee): Thumbnail square 1:1, badge diskon merah -20%, rating bintang 4.9, dan opsi dengan/tanpa tombol beli.',
    pros: [
      'Format paling familiar untuk pembeli retail di Indonesia',
      'Diskon harga coret dan badge terjual menumbuhkan rasa percaya',
      'Bisa ditampilkan dengan atau tanpa tombol beli instan',
    ],
    bestFor: 'Flash sale, promo kupon, dan paket VPS ekonomis.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'm_two_grid_slate',
    name: 'Mobile 2-Grid 3: Minimalist Slate [Pilihan 2 Kolom]',
    badge: 'Clean Spec 2-Kolom',
    summary: 'Desain 2-kolom bernuansa gelap obsidian solid dengan ikon teknis spesifikasi (CPU, Server, NVMe) dalam satu tarikan vertikal yang jernih.',
    pros: [
      'Informasi hardware tersaji padat tanpa elemen berlebihan',
      'Kontras tinggi dan sangat nyaman dilihat berlama-lama',
      'Mendukung mode dengan atau tanpa tombol pesan',
    ],
    bestFor: 'Pengguna teknis, developer, dan server database.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'm_two_grid_scarcity',
    name: 'Mobile 2-Grid 4: Scarcity & Fast Deploy [Pilihan 2 Kolom]',
    badge: 'Urgensi & Speed',
    summary: 'Desain 2-kolom dengan indikator stok terbatas ("Sisa 3"), jaminan aktivasi instan <60 detik, dan aksen oranye amber.',
    pros: [
      'Mendorong keputusan checkout lebih cepat melalui indikator kelangkaan',
      'Menonjolkan kecepatan proses setup otomatis (<60 detik)',
      'Warna aksen amber yang kontras tinggi dan eye-catching',
    ],
    bestFor: 'Paket server stok terbatas, IP proxy residential, dan promo weekend.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'm_two_grid',
    name: 'Mobile 2-Grid: Cyber 2-Kolom HP',
    badge: '2-Kolom Mobile',
    summary: 'Desain kotak box khusus 2 kolom berdampingan untuk smartphone. Proporsi kompak ~170px dengan thumbnail 16:10 dan micro spec chips.',
    pros: [
      'Menampilkan 2 produk bersebelahan dalam layar HP',
      'Pengunjung melihat 4 produk sekaligus dalam 1 viewport',
      'Format familiar e-commerce Indonesia (Tokopedia/Shopee)',
    ],
    bestFor: 'Tampilan mobile compact, browsing cepat di HP, dan katalog banyak.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'thumb_top',
    name: 'Thumbnail 1: Top Banner Image',
    badge: 'Desain Paling Populer',
    summary: 'Bagian atas 40% adalah foto thumbnail hardware (rack datacenter/server chassis) yang terpisah bersih dengan bodi spesifikasi di bawahnya.',
    pros: [
      'Foto server terlihat jelas dan elegan tanpa mengganggu keterbacaan teks',
      'Teks spesifikasi memiliki kontras 100% sempurna di latar gelap solid',
      'Dilengkapi chip bendera lokasi, latensi ping, dan status stok di atas foto',
      'Gaya standar industri modern (seperti Linode / Vultr / DigitalOcean)',
    ],
    bestFor: 'Pilihan terbaik jika Anda ingin foto server dengan teks yang sangat rapi & mudah dibaca.',
    hasThumbnail: true,
  },
  {
    id: 'thumb_bento',
    name: 'Thumbnail 5: Bento Hardware Grid (Modern Apple/Vercel)',
    badge: 'Trending Design 2026',
    summary: 'Setiap bagian kartu dipecah menjadi tile bento terpisah: foto hardware, tile CPU terisolasi, tile RAM/NVMe, dan strip uplink port.',
    pros: [
      'Tampilan sangat estetis, modern, dan tidak membosankan',
      'Informasi hardware terstruktur dalam modul-modul visual yang rapi',
      'Sangat disukai oleh kalangan developer muda, tech startups, dan AI engineers',
    ],
    bestFor: 'Cloud VPS modern, AI GPU instances, dan produk unggulan NodeKPT.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'thumb_cyber_hud',
    name: 'Thumbnail 6: Cyber Telemetry HUD (Developer Console)',
    badge: 'Futuristic Tech',
    summary: 'Gaya konsol futuristik dengan border cyan, corner brackets, scanline halus, dan overlay status telemetri langsung di atas foto.',
    pros: [
      'Nuansa developer yang sangat kuat dan khas dunia server/datacenter',
      'Memberikan kesan infrastruktur tingkat tinggi dengan keamanan maksimal',
      'Mendukung mode dengan atau tanpa tombol DEPLOY',
    ],
    bestFor: 'Developer, node crypto runner, botting tech, dan pecinta tema konsol.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'thumb_clean_ent',
    name: 'Thumbnail 7: Clean Enterprise Minimalist (Platinum Vibe)',
    badge: 'Corporate & High Trust',
    summary: 'Mengutamakan keanggunan monokromatik obsidian dan platinum, garis tipis presisi, rasio kontras superior, dan seal SLA 99.98%.',
    pros: [
      'Memberikan rasa aman dan kepercayaan tinggi bagi klien institusi/perusahaan',
      'Spesifikasi dalam format baris bersih dengan tanda centang presisi',
      'Bisa digunakan dengan tombol putih kontras atau tanpa tombol',
    ],
    bestFor: 'Bare Metal Dedicated Server untuk perusahaan, B2B, dan database enterprise.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'thumb_gaming_rdp',
    name: 'Thumbnail 8: Gaming & Windows RDP Station',
    badge: 'Fast RDP & Botting',
    summary: 'Dirancang spesifik untuk pasar populer di Indonesia: RDP Windows, botting, emulator Android, dan server game (Minecraft/FiveM).',
    pros: [
      'Menampilkan chip sistem operasi yang didukung langsung di bawah foto (Win Server, Ubuntu)',
      'Menyorot skor benchmark kecepatan I/O NVMe (7000 MB/s) dan uplink 10 Gbps',
      'Mendukung tampilan dengan atau tanpa tombol pesan',
    ],
    bestFor: 'Pembeli RDP Windows, gamer, botter, trading FX, dan emulator.',
    hasThumbnail: true,
    isNew: true,
  },
  {
    id: 'thumb_split',
    name: 'Thumbnail 2: Horizontal Split (Thumbnail Kiri, Spek Kanan)',
    badge: 'Marketplace List View',
    summary: 'Foto thumbnail berada di sisi kiri (16:10 / square), sedangkan judul paket, spesifikasi lengkap 4-kolom, dan harga berada di sisi kanan.',
    pros: [
      'Sangat efisien untuk membandingkan banyak server secara vertikal',
      'Spesifikasi (CPU, RAM, NVMe, Port) terlihat sejajar dalam satu baris',
      'Memberikan kesan katalog teknis enterprise kelas dunia (seperti Hetzner & OVH)',
    ],
    bestFor: 'Katalog Bare Metal, Dedicated Server, dan daftar server panjang.',
    hasThumbnail: true,
  },
  {
    id: 'thumb_floating',
    name: 'Thumbnail 3: Inset Floating Preview (Gaya Modern Tech)',
    badge: 'Hardware Showcase',
    summary: 'Menempatkan thumbnail hardware di dalam jendela berbingkai (inset window) dengan efek zoom interaktif dan badge data center tier.',
    pros: [
      'Visual seperti konsol perangkat keras fisik (hardware preview window)',
      'Memberikan kesan eksklusif dan server premium',
      'Ikon spesifikasi dengan aksen warna amber/emas yang menonjol',
    ],
    bestFor: 'Cloud GPU AI instance, server performa tinggi, dan flagship VPS.',
    hasThumbnail: true,
  },
  {
    id: 'thumb_ecommerce',
    name: 'Thumbnail 4: E-Commerce Square Thumbnail (Gaya Toko Online)',
    badge: 'E-Commerce Toko Retail',
    summary: 'Thumbnail foto berbentuk kotak persegi di bagian atas, disertai rating bintang (4.9), jumlah terjual, dan harga diskon coret.',
    pros: [
      'Format familiar bagi pembeli e-commerce di Indonesia (Tokopedia / Shopee style)',
      'Meningkatkan rasa percaya berkat rating kepuasan dan jumlah pesanan selesai',
      'Dapat ditampilkan dengan atau tanpa tombol pesan',
    ],
    bestFor: 'Proxy residential, RDP siap pakai, dan produk hosting retail.',
    hasThumbnail: true,
  },
  {
    id: 'style2',
    name: 'Full Background: Immersive Rack (Mockup Awal Anda yang Disempurnakan)',
    badge: 'Full Photo Background',
    summary: 'Foto rack server menutupi seluruh background kartu, dengan penambahan scrim gradient gelap agar teks tetap tajam.',
    pros: [
      'Konsep sesuai screenshot asli dari demo ChatGPT Anda',
      'Nuansa fisik rak server sangat dominan dan futuristik',
    ],
    bestFor: 'Landing page promosi atau banner produk unggulan.',
    hasThumbnail: false,
  },
  {
    id: 'style1',
    name: 'Cyber Slate: Tanpa Gambar (Glass & Specs Only)',
    badge: 'Minimalist Dark Glass',
    summary: 'Desain bersih tanpa foto latar, fokus 100% pada matriks spesifikasi teknis dan latensi data center.',
    pros: [
      'Sangat ringan dan cepat diakses',
      'Fokus total pada spesifikasi tanpa distraksi foto',
    ],
    bestFor: 'Developer dan pengguna teknis minimalis.',
    hasThumbnail: false,
  },
  {
    id: 'style3',
    name: 'Enterprise Table: Spec Checklist (Gaya Hetzner & AWS)',
    badge: 'Checklist Teknis Rapi',
    summary: 'Format tabel checklist spesifikasi dengan toggle billing langsung di dalam box.',
    pros: [
      'Daftar spek dengan icon checklist terperinci',
      'Menampilkan SLA 99.98% dan proteksi DDoS inline',
    ],
    bestFor: 'Bare metal dan server korporat B2B.',
    hasThumbnail: false,
  },
  {
    id: 'style4',
    name: 'Compact Marketplace: Scarcity Urgency (High Conversion)',
    badge: 'Fast Checkout Urgency',
    summary: 'Dilengkapi bar stok terbatas ("Sisa 3 unit!") dan badge promo.',
    pros: [
      'Memicu psikologi urgensi pembelian cepat',
      'Ukuran ringkas dan hemat ruang',
    ],
    bestFor: 'Promo flash sale dan diskon kilat.',
    hasThumbnail: false,
  },
];
