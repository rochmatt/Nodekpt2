import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowUpRight,
  Copy,
  Check,
  Bell,
  Info,
  Sparkles,
  Server,
  ShieldCheck,
  Clock,
  MessageSquare,
  Eye,
  Smartphone,
  Monitor,
  CheckCircle2,
  Image as ImageIcon,
  Zap,
  Cpu,
  Globe,
  Lock,
  Flame,
  Gamepad2,
  Sun,
  Moon,
  Layers,
} from 'lucide-react';

export type PopupStyleId =
  | 'floating_nobg'
  | 'image_poster'
  | 'anime_mascot'
  | '3d_hardware'
  | 'human_ad'
  | 'animated_flash'
  | 'system_info'
  | 'social_toast'
  | 'slide_banner';

export interface PopupStyleMeta {
  id: PopupStyleId;
  code: string;
  name: string;
  category: string;
  summary: string;
  bestFor: string;
}

export const POPUP_STYLES: PopupStyleMeta[] = [
  {
    id: 'floating_nobg',
    code: '01',
    name: 'Karakter Melayang No-BG (Tanpa Kotak Latar)',
    category: 'No-BG Cutout',
    summary:
      'Karakter melayang langsung tanpa kotak background (No-BG) dikelilingi balon teks interaktif, badge ikon melayang, dan tombol aksi yang menyatu dengan tema Terang/Navy.',
    bestFor:
      'Sambutan halaman utama, promo interaktif berkonversi tinggi, dan pengumuman kreatif tanpa kesan kaku.',
  },
  {
    id: 'image_poster',
    code: '02',
    name: 'Image Banner / Poster Visual',
    category: 'Image Promo',
    summary:
      'Popup visual fotografi hardware dengan tata letak editorial bersih, teks kontras tinggi, dan kode voucher yang bisa disalin sekali klik.',
    bestFor: 'Kampanye peluncuran server baru, promo bulanan, atau pengumuman diskon besar.',
  },
  {
    id: 'anime_mascot',
    code: '03',
    name: 'Anime & Tech Mascot Card',
    category: 'Anime / Karakter',
    summary:
      'Desain kartu karakter operator server dengan dialog sambutan hangat, cocok untuk audiens gamer, pengguna RDP, dan komunitas Discord.',
    bestFor: 'Promo RDP Windows, Game Server (Minecraft/FiveM), dan komunitas tech muda.',
  },
  {
    id: '3d_hardware',
    code: '04',
    name: '3D Isometric Hardware Render',
    category: '3D Spatial',
    summary:
      'Visualisasi arsitektur blok server 3D isometrik berlapis dengan efek perspektif kedalaman ruang dan aksen pencahayaan perangkat keras.',
    bestFor: 'Produk unggulan AMD EPYC Zen4, Cloud GPU AI, dan infrastruktur performa tinggi.',
  },
  {
    id: 'human_ad',
    code: '05',
    name: 'Iklan Orang / Human Specialist',
    category: 'Human Trust',
    summary:
      'Menampilkan potret tim engineer / account specialist asli dengan ajakan konsultasi kebutuhan server atau penawaran khusus B2B.',
    bestFor: 'Meningkatkan kepercayaan pembeli baru, klien perusahaan, dan sewa Bare Metal.',
  },
  {
    id: 'animated_flash',
    code: '06',
    name: 'Animasi Interaktif & Kuota Live',
    category: 'Motion / Animasi',
    summary:
      'Popup dengan transisi bar ketersediaan unit real-time, indikator hitung mundur yang halus, serta umpan balik mikro-interaksi.',
    bestFor: 'Flash sale akhir pekan, penghabisan stok rak lama, atau kuota promo terbatas.',
  },
  {
    id: 'system_info',
    code: '07',
    name: 'Info Sistem & Status Jaringan',
    category: 'Info Resmi',
    summary:
      'Dialog pengumuman resmi bergaya status page enterprise untuk info pemeliharaan rutin, pembaruan rute peering, atau restock.',
    bestFor: 'Pemberitahuan jadwal maintenance data center, info uptime, dan pengumuman teknis.',
  },
  {
    id: 'social_toast',
    code: '08',
    name: 'Floating Pemberitahuan (Live Toast)',
    category: 'Notifikasi Sudut',
    summary:
      'Notifikasi melayang di sudut bawah layar yang menampilkan aktivitas pemesanan terbaru secara tidak mengganggu (non-intrusive).',
    bestFor: 'Membangun bukti sosial (social proof) saat pengunjung sedang melihat katalog.',
  },
  {
    id: 'slide_banner',
    code: '09',
    name: 'Slide-In Floating Card & Top Bar',
    category: 'Pemberitahuan Ringkas',
    summary:
      'Kartu pemberitahuan kompak di pojok kanan bawah tanpa menutup layar belakang, sehingga pengunjung tetap bisa scroll katalog.',
    bestFor: 'Pengumuman kupon diskon cepat, info CS WhatsApp/Telegram, atau rilis lokasi baru.',
  },
];

// Presets for the No-BG Floating Character Popup (Different texts & icons)
interface NoBgPreset {
  id: string;
  label: string;
  topBadge: string;
  headline: string;
  subtext: string;
  voucherCode: string;
  ctaText: string;
  leftChipTitle: string;
  leftChipSub: string;
  rightChipTitle: string;
  rightChipSub: string;
  bottomChipText: string;
  iconSet: 'mobile_cloud' | 'gaming_rdp' | 'security_sla' | 'proxy_globe' | 'system_upgrade';
}

const NO_BG_PRESETS: NoBgPreset[] = [
  {
    id: 'mobile_cloud',
    label: '1. Promo Cloud & Kendali HP',
    topBadge: 'FLASH PROMO CLOUD 30% OFF',
    headline: 'Deploy Server Cepat Langsung dari Genggaman!',
    subtext: 'Aktif otomatis dalam 45 detik via QRIS & Virtual Account. Tanpa biaya setup!',
    voucherCode: 'MOBILEKPT30',
    ctaText: 'Klaim Diskon 30% Sekarang',
    leftChipTitle: 'Aktivasi < 45 Detik',
    leftChipSub: 'Otomatis 24/7 Nonstop',
    rightChipTitle: 'NVMe Gen4 RAID-10',
    rightChipSub: 'Speed 7.400 MB/s',
    bottomChipText: 'Ping Jakarta <4ms • Guard SLA 99.98%',
    iconSet: 'mobile_cloud',
  },
  {
    id: 'gaming_rdp',
    label: '2. RDP Windows & Game Server',
    topBadge: 'RYZEN 9 & GAMING RDP READY',
    headline: 'Botting, Emulator & Server Game Anti-Lag!',
    subtext: 'Full Administrator Windows & Dedicated vCPU frekuensi tinggi hingga 5.7 GHz.',
    voucherCode: 'GAMERDP25',
    ctaText: 'Ambil Slot RDP Gaming',
    leftChipTitle: 'AMD Ryzen 9 7950X',
    leftChipSub: 'Dedicated Thread',
    rightChipTitle: 'Anti-DDoS Game',
    rightChipSub: 'Proteksi Layer 3/4/7',
    bottomChipText: 'Support FiveM, Minecraft, Roblox & Emulator',
    iconSet: 'gaming_rdp',
  },
  {
    id: 'security_sla',
    label: '3. Jaminan Guard SLA & Keamanan',
    topBadge: '100% SLA UPTIME PROTECTION',
    headline: 'Infrastruktur Aman dengan Jaminan Uang Kembali!',
    subtext: 'Dilindungi mitigasi DDoS 1.2 Tbps otomatis dan backup snapshot harian.',
    voucherCode: 'GUARDSLA',
    ctaText: 'Lihat Jaminan Keamanan',
    leftChipTitle: 'Mitigasi 1.2 Tbps',
    leftChipSub: 'Always-On Firewall',
    rightChipTitle: 'Tier-3/4 Datacenter',
    rightChipSub: 'Jakarta, SG, Eropa, US',
    bottomChipText: 'Garansi Penggantian IP Bersih Instan',
    iconSet: 'security_sla',
  },
  {
    id: 'proxy_globe',
    label: '4. Residential ISP Proxy Bersih',
    topBadge: '10.000+ IP ISP INDONESIA & GLOBAL',
    headline: 'Butuh IP Residential Statis untuk Automasi & Akun?',
    subtext: 'Tersedia ASN Indihome, Biznet, Telkomsel, dan Singapore mulai Rp 5.000!',
    voucherCode: 'PROXYSUPER',
    ctaText: 'Cek Katalog Proxy ISP',
    leftChipTitle: 'IP Murni Residential',
    leftChipSub: '0% Fraud Score',
    rightChipTitle: 'SOCKS5 & HTTP/S',
    rightChipSub: 'Unlimited Bandwidth',
    bottomChipText: 'Cocok untuk Multi-Akun, Riset & Scraping',
    iconSet: 'proxy_globe',
  },
  {
    id: 'system_upgrade',
    label: '5. Info Upgrade Jaringan 40Gbps',
    topBadge: 'PENGUMUMAN JARINGAN NODEKPT',
    headline: 'Kapasitas Uplink Jakarta & SG Kini Tembus 40 Gbps!',
    subtext: 'Nikmati routing langsung OpenIXP & Equinix lebih kencang untuk semua pelanggan.',
    voucherCode: 'SPEED40G',
    ctaText: 'Cek Status & Benchmark',
    leftChipTitle: '0% Packet Loss',
    leftChipSub: 'Jalur Redundan',
    rightChipTitle: 'Gratis Upgrade',
    rightChipSub: 'Untuk Semua Node Aktif',
    bottomChipText: 'Terima kasih telah mempercayakan server Anda di NodeKPT',
    iconSet: 'system_upgrade',
  },
];

// Character choices for the No-BG Popup
const NO_BG_CHARACTERS = [
  {
    id: 'uploaded_yellow_boy',
    name: 'Karakter Jumper Kuning + HP (Gambar Baru)',
    src: '/assets/aistudio/ChatGPT_Image_Oct_20__2026__01_34_01_PM-9_252579a9.png',
    needsWhiteRemoval: true,
  },
  {
    id: 'ryusan_char_1',
    name: 'Karakter Cloud Biru (Transparan)',
    src: '/ryusan/onboarding-1.png',
    needsWhiteRemoval: false,
  },
  {
    id: 'ryusan_char_2',
    name: 'Karakter Guard Shield (Transparan)',
    src: '/ryusan/onboarding-2.png',
    needsWhiteRemoval: false,
  },
  {
    id: 'ryusan_char_3',
    name: 'Karakter Rocket Speed (Transparan)',
    src: '/ryusan/onboarding-3.png',
    needsWhiteRemoval: false,
  },
];

/**
 * Automatic Edge-Flood-Fill White Background Remover so the uploaded PNG
 * renders with 100% transparent background ("no BG") on BOTH Light and Navy themes
 * while preserving the character's white hoodie and white sneakers!
 */
const TransparentCharacterImg: React.FC<{
  src: string;
  alt: string;
  removeWhiteBg?: boolean;
  className?: string;
}> = ({ src, alt, removeWhiteBg = false, className = '' }) => {
  const [processedSrc, setProcessedSrc] = useState<string>(src);

  useEffect(() => {
    if (!removeWhiteBg) {
      setProcessedSrc(src);
      return;
    }

    let isMounted = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const isNearWhite = (idx: number) => {
          const p = idx * 4;
          return data[p + 3] > 0 && data[p] >= 236 && data[p + 1] >= 236 && data[p + 2] >= 232;
        };

        // Seed flood-fill from all 4 outer borders
        for (let x = 0; x < w; x++) {
          const topIdx = x;
          const botIdx = (h - 1) * w + x;
          if (isNearWhite(topIdx) && !visited[topIdx]) {
            visited[topIdx] = 1;
            queue[tail++] = topIdx;
          }
          if (isNearWhite(botIdx) && !visited[botIdx]) {
            visited[botIdx] = 1;
            queue[tail++] = botIdx;
          }
        }
        for (let y = 0; y < h; y++) {
          const leftIdx = y * w;
          const rightIdx = y * w + (w - 1);
          if (isNearWhite(leftIdx) && !visited[leftIdx]) {
            visited[leftIdx] = 1;
            queue[tail++] = leftIdx;
          }
          if (isNearWhite(rightIdx) && !visited[rightIdx]) {
            visited[rightIdx] = 1;
            queue[tail++] = rightIdx;
          }
        }

        // BFS flood-fill
        while (head < tail) {
          const curr = queue[head++];
          const p = curr * 4;
          data[p + 3] = 0; // Make background 100% transparent

          const cx = curr % w;
          const cy = (curr / w) | 0;

          // 4-neighbors
          if (cx > 0) {
            const n = curr - 1;
            if (!visited[n] && isNearWhite(n)) {
              visited[n] = 1;
              queue[tail++] = n;
            }
          }
          if (cx < w - 1) {
            const n = curr + 1;
            if (!visited[n] && isNearWhite(n)) {
              visited[n] = 1;
              queue[tail++] = n;
            }
          }
          if (cy > 0) {
            const n = curr - w;
            if (!visited[n] && isNearWhite(n)) {
              visited[n] = 1;
              queue[tail++] = n;
            }
          }
          if (cy < h - 1) {
            const n = curr + w;
            if (!visited[n] && isNearWhite(n)) {
              visited[n] = 1;
              queue[tail++] = n;
            }
          }
        }

        // Soften 1px boundary edge halo
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            if (!visited[i]) {
              if (
                visited[i - 1] ||
                visited[i + 1] ||
                visited[i - w] ||
                visited[i + w]
              ) {
                const p = i * 4;
                if (data[p] > 220 && data[p + 1] > 220 && data[p + 2] > 215) {
                  data[p + 3] = 90;
                }
              }
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
        if (isMounted) {
          setProcessedSrc(canvas.toDataURL('image/png'));
        }
      } catch {
        if (isMounted) setProcessedSrc(src);
      }
    };
    img.src = src;

    return () => {
      isMounted = false;
    };
  }, [src, removeWhiteBg]);

  return <img src={processedSrc} alt={alt} className={className} />;
};

interface PopupShowcaseProps {
  defaultShowButton?: boolean;
  mode?: 'studio' | 'catalog_bar';
  onOpenFullStudio?: () => void;
  isLightTheme?: boolean;
}

export const PopupShowcase: React.FC<PopupShowcaseProps> = ({
  defaultShowButton = true,
  mode = 'studio',
  onOpenFullStudio,
  isLightTheme = true,
}) => {
  const [activePopup, setActivePopup] = useState<PopupStyleId>('floating_nobg');
  const [showPopupButton, setShowPopupButton] = useState<boolean>(defaultShowButton);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [liveModalOpen, setLiveModalOpen] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedVoucher, setCopiedVoucher] = useState<boolean>(false);
  const [customImageUrl, setCustomImageUrl] = useState<string>('');

  // Local theme override so user can test Light or Navy anytime, or follow website theme
  const [themeOverride, setThemeOverride] = useState<'auto' | 'light' | 'navy'>('auto');
  const effectiveLight =
    themeOverride === 'auto' ? isLightTheme : themeOverride === 'light';

  // States for Popup 01: Floating Character No-BG
  const [selectedNoBgPresetId, setSelectedNoBgPresetId] = useState<string>('mobile_cloud');
  const [selectedCharId, setSelectedCharId] = useState<string>('uploaded_yellow_boy');
  const [customHeadline, setCustomHeadline] = useState<string>('');
  const [customBadge, setCustomBadge] = useState<string>('');

  useEffect(() => {
    setShowPopupButton(defaultShowButton);
  }, [defaultShowButton]);

  // Animated progress state for the Animated Flash style
  const [quotaProgress, setQuotaProgress] = useState<number>(78);
  useEffect(() => {
    const timer = setInterval(() => {
      setQuotaProgress((prev) => (prev === 78 ? 84 : 78));
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const handleCopyVoucher = (e: React.MouseEvent, code = 'NODEKPT25') => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedVoucher(true);
    setTimeout(() => setCopiedVoucher(false), 2000);
  };

  const defaultImages: Record<string, string> = {
    image_poster: '/src/assets/images/nodekpt_clean_datacenter_aisle_1792410155135.jpg',
    human_ad: '/src/assets/images/nodekpt_datacenter_rack_1792407943243.jpg',
    '3d_hardware': '/src/assets/images/nodekpt_cloud_processor_1792410155865.jpg',
    anime_mascot: '/src/assets/images/nodekpt_gpu_datacenter_1792407944542.jpg',
  };

  const getActiveImage = (style: PopupStyleId) => {
    if (customImageUrl.trim() !== '') return customImageUrl.trim();
    return defaultImages[style] || '/src/assets/images/nodekpt_datacenter_rack_1792407943243.jpg';
  };

  const currentNoBgPreset =
    NO_BG_PRESETS.find((p) => p.id === selectedNoBgPresetId) || NO_BG_PRESETS[0];
  const currentChar =
    NO_BG_CHARACTERS.find((c) => c.id === selectedCharId) || NO_BG_CHARACTERS[0];

  // Shared theme palette classes for popups (Terang vs Navy)
  const cardSurface = effectiveLight
    ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-[0_24px_60px_rgba(0,100,210,0.16)]'
    : 'bg-[#0f2341] border-white/15 text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)]';

  const innerBoxSurface = effectiveLight
    ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
    : 'bg-[#0a1628] border-white/10 text-slate-100';

  const mutedText = effectiveLight ? 'text-ryusan-gray' : 'text-slate-300';

  // Render the selected popup component
  const renderPopupUnit = (styleId: PopupStyleId, isModalOverlay = false) => {
    const isMobileWidth = previewDevice === 'mobile' && !isModalOverlay;
    const containerWidthClass = isMobileWidth ? 'max-w-[340px]' : 'max-w-[540px]';

    // =========================================================================
    // 01. KARAKTER MELAYANG NO-BG (TANPA KOTAK BACKGROUND) + TEKS & IKON LAIN
    // =========================================================================
    if (styleId === 'floating_nobg') {
      const displayBadge = customBadge.trim() || currentNoBgPreset.topBadge;
      const displayHeadline = customHeadline.trim() || currentNoBgPreset.headline;

      const LeftIcon =
        currentNoBgPreset.iconSet === 'gaming_rdp'
          ? Gamepad2
          : currentNoBgPreset.iconSet === 'security_sla'
          ? ShieldCheck
          : currentNoBgPreset.iconSet === 'proxy_globe'
          ? Globe
          : currentNoBgPreset.iconSet === 'system_upgrade'
          ? Layers
          : Zap;

      const RightIcon =
        currentNoBgPreset.iconSet === 'gaming_rdp'
          ? Cpu
          : currentNoBgPreset.iconSet === 'security_sla'
          ? Lock
          : currentNoBgPreset.iconSet === 'proxy_globe'
          ? Sparkles
          : currentNoBgPreset.iconSet === 'system_upgrade'
          ? CheckCircle2
          : Smartphone;

      return (
        <div
          onClick={() => {
            if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
          }}
          className={`relative w-full ${
            isMobileWidth ? 'max-w-[350px]' : 'max-w-[580px]'
          } flex flex-col items-center justify-center py-4 px-2 select-none ${
            !showPopupButton ? 'cursor-pointer' : ''
          }`}
        >
          {/* Ambient Glow Orb Behind Character Only (No rectangular card background!) */}
          <div
            className={`w-64 h-64 sm:w-80 sm:h-80 rounded-full blur-3xl absolute pointer-events-none ${
              effectiveLight
                ? 'bg-gradient-to-tr from-sky-300/45 via-amber-200/35 to-blue-400/35'
                : 'bg-gradient-to-tr from-ryusan-blue/40 via-ryusan-orange/25 to-cyan-400/30'
            }`}
          />

          {/* Floating Close Button (Top Right Floating Pill) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isModalOverlay) setLiveModalOpen(false);
            }}
            className={`absolute top-1 right-2 z-30 w-9 h-9 rounded-full border flex items-center justify-center shadow-lg transition-transform hover:scale-110 cursor-pointer ${
              effectiveLight
                ? 'bg-white border-slate-200 text-ryusan-dark hover:bg-rose-50 hover:text-rose-600'
                : 'bg-[#0f2341] border-white/20 text-white hover:bg-rose-500/20'
            }`}
            aria-label="Tutup popup"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Top Floating Promo Ribbon (No-BG Floating Pill) */}
          <div className="relative z-20 mb-1 animate-bounce-soft">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-ryusan-orange to-amber-500 text-white text-[11px] font-extrabold tracking-wider uppercase shadow-xl border-2 border-white/80">
              <Flame className="w-3.5 h-3.5 fill-white" />
              <span>{displayBadge}</span>
            </div>
          </div>

          {/* Center Stage: Cutout Character ("No BG") + Orbiting Icon Callouts */}
          <div className="relative w-full flex items-center justify-center my-1">
            {/* Left Floating Icon Badge */}
            <div
              className={`hidden sm:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border shadow-xl absolute left-0 top-10 z-20 animate-float ${
                effectiveLight
                  ? 'bg-white/95 border-slate-200 text-ryusan-dark'
                  : 'bg-[#0f2341]/95 border-cyan-400/30 text-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-ryusan-blue to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-md">
                <LeftIcon className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-extrabold leading-tight">
                  {currentNoBgPreset.leftChipTitle}
                </div>
                <div className={`text-[10px] font-medium ${mutedText}`}>
                  {currentNoBgPreset.leftChipSub}
                </div>
              </div>
            </div>

            {/* Right Floating Icon Badge */}
            <div
              className={`hidden sm:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border shadow-xl absolute right-0 bottom-12 z-20 animate-float-delay-1 ${
                effectiveLight
                  ? 'bg-white/95 border-slate-200 text-ryusan-dark'
                  : 'bg-[#0f2341]/95 border-amber-400/30 text-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-ryusan-orange to-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
                <RightIcon className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-extrabold leading-tight">
                  {currentNoBgPreset.rightChipTitle}
                </div>
                <div className={`text-[10px] font-medium ${mutedText}`}>
                  {currentNoBgPreset.rightChipSub}
                </div>
              </div>
            </div>

            {/* THE CUTOUT CHARACTER (100% NO CARD BG) */}
            <div className="relative z-10 flex items-center justify-center">
              <TransparentCharacterImg
                src={customImageUrl.trim() ? customImageUrl : currentChar.src}
                alt={currentChar.name}
                removeWhiteBg={
                  customImageUrl.trim() ? false : currentChar.needsWhiteRemoval
                }
                className="w-56 h-56 sm:w-68 sm:h-68 object-contain animate-float drop-shadow-[0_18px_28px_rgba(0,0,0,0.32)]"
              />
            </div>
          </div>

          {/* Floating Speech & Action Cloud Below Character (Adapts to Light / Navy) */}
          <div
            className={`relative z-20 -mt-5 w-full max-w-[460px] rounded-3xl border-2 p-4 sm:p-5 text-center space-y-3 backdrop-blur-md transition-all ${
              effectiveLight
                ? 'bg-white/95 border-ryusan-blue/25 text-ryusan-dark shadow-[0_20px_50px_rgba(0,100,210,0.18)]'
                : 'bg-[#0f2341]/95 border-cyan-400/30 text-white shadow-[0_20px_50px_rgba(0,0,0,0.65)]'
            }`}
          >
            <h3 className="text-base sm:text-xl font-extrabold tracking-tight leading-snug">
              {displayHeadline}
            </h3>
            <p className={`text-xs leading-relaxed ${mutedText}`}>
              {currentNoBgPreset.subtext}
            </p>

            {/* Floating Voucher Pill + Action */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={(e) => handleCopyVoucher(e, currentNoBgPreset.voucherCode)}
                className={`px-3.5 py-2 rounded-xl border font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  effectiveLight
                    ? 'bg-sky-50 border-sky-200 text-ryusan-blue hover:bg-sky-100'
                    : 'bg-[#0a1628] border-cyan-400/30 text-cyan-300 hover:bg-white/10'
                }`}
              >
                {copiedVoucher ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedVoucher ? 'Tersalin!' : `Kode: ${currentNoBgPreset.voucherCode}`}
                </span>
              </button>

              {showPopupButton ? (
                <button
                  type="button"
                  onClick={() => isModalOverlay && setLiveModalOpen(false)}
                  className="flex-1 py-2.5 px-5 rounded-xl bg-gradient-to-r from-ryusan-orange to-orange-500 hover:from-orange-600 hover:to-orange-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                >
                  <span>{currentNoBgPreset.ctaText}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              ) : (
                <div
                  className={`px-3 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center ${
                    effectiveLight ? 'text-ryusan-blue' : 'text-amber-300'
                  }`}
                >
                  Klik karakter untuk klaim otomatis →
                </div>
              )}
            </div>

            {/* Bottom Micro Trust Chip */}
            <div
              className={`text-[10px] font-mono pt-1 flex items-center justify-center gap-1.5 ${mutedText}`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{currentNoBgPreset.bottomChipText}</span>
            </div>
          </div>
        </div>
      );
    }

    // =========================================================================
    // 02. IMAGE BANNER / POSTER VISUAL (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    if (styleId === 'image_poster') {
      return (
        <div
          onClick={() => {
            if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
          }}
          className={`w-full ${containerWidthClass} border rounded-3xl overflow-hidden transition-all ${cardSurface} ${
            !showPopupButton ? 'cursor-pointer' : ''
          }`}
        >
          {/* Top Visual Banner */}
          <div className="relative aspect-[16/9] w-full bg-[#0a1628] overflow-hidden">
            <img
              src={getActiveImage('image_poster')}
              alt="NodeKPT Data Center Promo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a1628] via-[#0a1628]/35 to-transparent" />

            {/* Close button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isModalOverlay) setLiveModalOpen(false);
              }}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-xl bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              aria-label="Tutup popup"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="absolute bottom-3.5 left-5 right-5 flex items-end justify-between">
              <div>
                <div className="inline-block px-2.5 py-0.5 rounded-md bg-ryusan-orange text-white text-[10px] font-extrabold uppercase tracking-wider mb-1">
                  Peluncuran Rack Baru · Jakarta Tier-3
                </div>
                <h3 className="text-xl font-extrabold text-white tracking-tight">
                  Diskon 25% Cloud VPS & Bare Metal
                </h3>
              </div>
            </div>
          </div>

          {/* Content Body */}
          <div className="p-5 space-y-4">
            <p className={`text-xs leading-relaxed ${mutedText}`}>
              Nikmati latensi &lt;4ms lokal Indonesia dengan prosesor AMD EPYC generasi terbaru dan penyimpanan NVMe Gen4. Berlaku untuk langganan bulanan maupun tahunan.
            </p>

            {/* Voucher Copy Box */}
            <div
              className={`flex items-center justify-between p-3.5 rounded-2xl border ${innerBoxSurface}`}
            >
              <div>
                <div className={`text-[10px] uppercase font-mono ${mutedText}`}>
                  Kode Promo Checkout
                </div>
                <div className="text-sm font-mono font-extrabold text-ryusan-blue tracking-wider mt-0.5">
                  NODEKPT25
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => handleCopyVoucher(e, 'NODEKPT25')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  effectiveLight
                    ? 'bg-white hover:bg-slate-50 text-ryusan-dark border-slate-200 shadow-sm'
                    : 'bg-[#0f2341] hover:bg-white/10 text-white border-white/15'
                }`}
              >
                {copiedVoucher ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-ryusan-blue" />
                )}
                <span>{copiedVoucher ? 'Tersalin' : 'Salin Kode'}</span>
              </button>
            </div>

            {showPopupButton ? (
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => isModalOverlay && setLiveModalOpen(false)}
                  className="flex-1 py-3 px-4 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md shadow-ryusan-blue/20 cursor-pointer"
                >
                  <span>Klaim Promo Sekarang</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => isModalOverlay && setLiveModalOpen(false)}
                  className={`py-3 px-4 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    effectiveLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-ryusan-gray border-slate-200'
                      : 'bg-[#0a1628] hover:bg-white/10 text-slate-300 border-white/10'
                  }`}
                >
                  Nanti Saja
                </button>
              </div>
            ) : (
              <div
                className={`flex items-center justify-between text-[11px] pt-2 border-t ${
                  effectiveLight ? 'border-slate-100 text-ryusan-gray' : 'border-white/10 text-slate-400'
                }`}
              >
                <span>Berlaku s/d akhir bulan · Kuota 50 unit</span>
                <span className="text-ryusan-blue font-bold">Klik di mana saja untuk klaim →</span>
              </div>
            )}
          </div>
        </div>
      );
    }

    // =========================================================================
    // 03. ANIME & TECH MASCOT CARD (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    if (styleId === 'anime_mascot') {
      return (
        <div
          onClick={() => {
            if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
          }}
          className={`w-full ${containerWidthClass} rounded-3xl overflow-hidden border relative transition-all ${
            effectiveLight
              ? 'bg-gradient-to-br from-[#eef6ff] via-white to-[#f0f7ff] border-sky-200 text-ryusan-dark shadow-[0_24px_60px_rgba(0,100,210,0.16)]'
              : 'bg-gradient-to-br from-[#0064d2] via-[#0052ab] to-[#0f2341] border-white/20 text-white shadow-2xl'
          } ${!showPopupButton ? 'cursor-pointer' : ''}`}
        >
          {/* Top Header Strip */}
          <div
            className={`px-5 py-3 border-b flex items-center justify-between ${
              effectiveLight
                ? 'bg-white/90 border-sky-100 text-ryusan-dark'
                : 'bg-[#0a1628]/60 border-white/15 text-white'
            }`}
          >
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-full bg-ryusan-orange text-white text-[10px] font-bold">
                SPECIAL CHARACTER EDITION
              </span>
              <span className="opacity-40">·</span>
              <span className={`text-[11px] font-medium ${mutedText}`}>
                RDP & Game Server Event
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isModalOverlay) setLiveModalOpen(false);
              }}
              className="opacity-70 hover:opacity-100 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
            {/* Character Key Visual Column */}
            <div
              className={`sm:col-span-5 relative flex flex-col items-center justify-center p-5 overflow-hidden min-h-[230px] border-b sm:border-b-0 sm:border-r ${
                effectiveLight
                  ? 'bg-gradient-to-b from-ryusan-blue to-ryusan-blue-dark border-sky-100'
                  : 'border-white/15'
              }`}
            >
              <div className="w-40 h-40 rounded-full bg-white/15 blur-2xl absolute" />
              <TransparentCharacterImg
                src={
                  customImageUrl.trim()
                    ? customImageUrl
                    : '/assets/aistudio/ChatGPT_Image_Oct_20__2026__01_34_01_PM-9_252579a9.png'
                }
                alt="NodeKPT Tech Mascot"
                removeWhiteBg={!customImageUrl.trim()}
                className="w-44 h-44 object-contain animate-float drop-shadow-2xl relative z-10"
              />

              <div className="relative z-10 mt-2 px-3 py-1 rounded-full bg-white text-ryusan-dark text-[10px] font-bold shadow-lg flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Guard SLA 99.98%</span>
              </div>
            </div>

            {/* Right Dialogue & Promo Details */}
            <div className="sm:col-span-7 p-5 flex flex-col justify-between space-y-4">
              <div>
                <div
                  className={`p-3.5 rounded-2xl text-xs leading-relaxed border ${
                    effectiveLight
                      ? 'bg-[#f5f9fc] border-sky-100 text-ryusan-dark'
                      : 'bg-white text-ryusan-dark border-white shadow-lg'
                  }`}
                >
                  <span className="text-ryusan-blue font-extrabold block mb-1">
                    “Halo! Cari Cloud VPS, RDP Botting, atau Server Game Anti-Lag?”
                  </span>
                  <span className="text-ryusan-gray">
                    Paket <strong>AMD EPYC & FlexsCloud RDP</strong> sudah aktif dengan proteksi penuh. Klaim kode voucher di bawah untuk diskon langsung 20%!
                  </span>
                </div>

                <div className="mt-3.5 space-y-1.5 text-xs font-mono">
                  <div
                    className={`flex items-center justify-between py-1.5 border-b ${
                      effectiveLight ? 'border-slate-200' : 'border-white/15'
                    }`}
                  >
                    <span className={mutedText}>NVMe Read/Write</span>
                    <span
                      className={`font-bold ${
                        effectiveLight ? 'text-emerald-600' : 'text-emerald-300'
                      }`}
                    >
                      7.400 MB/s PCIe 4.0
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between py-1.5 border-b ${
                      effectiveLight ? 'border-slate-200' : 'border-white/15'
                    }`}
                  >
                    <span className={mutedText}>Proteksi Transaksi & SLA</span>
                    <span
                      className={`font-bold ${
                        effectiveLight ? 'text-ryusan-orange' : 'text-amber-300'
                      }`}
                    >
                      100% Uptime Guard
                    </span>
                  </div>
                </div>
              </div>

              {showPopupButton ? (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => isModalOverlay && setLiveModalOpen(false)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg transition-colors cursor-pointer"
                  >
                    <span>Ambil Diskon RDP 20%</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="text-[11px] font-mono flex items-center justify-between pt-1">
                  <span className="font-bold text-ryusan-blue">Kupon: NODEKPT20</span>
                  <span>Tap kartu untuk klaim →</span>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // =========================================================================
    // 04. 3D ISOMETRIC HARDWARE RENDER (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    if (styleId === '3d_hardware') {
      return (
        <div
          onClick={() => {
            if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
          }}
          className={`w-full ${containerWidthClass} border rounded-3xl overflow-hidden ${cardSurface} ${
            !showPopupButton ? 'cursor-pointer' : ''
          }`}
        >
          {/* 3D Isometric Stage Header */}
          <div
            className={`relative h-52 flex items-center justify-center overflow-hidden border-b ${
              effectiveLight
                ? 'bg-gradient-to-b from-sky-50 to-white border-slate-200'
                : 'bg-gradient-to-b from-[#0a1628] to-[#0f2341] border-white/10'
            }`}
          >
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #0064d2 1px, transparent 1px), linear-gradient(to bottom, #0064d2 1px, transparent 1px)',
                backgroundSize: '28px 28px',
                transform: 'perspective(300px) rotateX(60deg) scale(1.4)',
              }}
            />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isModalOverlay) setLiveModalOpen(false);
              }}
              className={`absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
                effectiveLight
                  ? 'bg-white border-slate-200 text-ryusan-dark hover:bg-slate-100'
                  : 'bg-[#0a1628]/80 border-white/15 text-white hover:bg-white/10'
              }`}
            >
              <X className="w-4 h-4" />
            </button>

            <svg viewBox="0 0 280 190" className="w-64 h-44 relative z-10" fill="none">
              <polygon
                points="140,175 230,130 140,85 50,130"
                fill={effectiveLight ? '#0064d2' : '#000000'}
                opacity={effectiveLight ? '0.12' : '0.45'}
              />
              <g>
                <polygon points="140,152 220,112 140,72 60,112" fill="#1E293B" stroke="#0064d2" strokeWidth="1.5" />
                <polygon points="60,112 140,152 140,168 60,128" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />
                <polygon points="220,112 140,152 140,168 220,128" fill="#1E2430" stroke="#0064d2" strokeWidth="1.2" />
                <circle cx="80" cy="128" r="2.5" fill="#10B981" />
                <circle cx="90" cy="133" r="2.5" fill="#38BDF8" />
                <circle cx="100" cy="138" r="2.5" fill="#FF6B35" />
              </g>
              <g transform="translate(0, -28)">
                <polygon points="140,152 220,112 140,72 60,112" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.5" />
                <polygon points="60,112 140,152 140,168 60,128" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
                <polygon points="220,112 140,152 140,168 220,128" fill="#1E2430" stroke="#38BDF8" strokeWidth="1.2" />
                <circle cx="80" cy="128" r="2.5" fill="#10B981" />
                <circle cx="90" cy="133" r="2.5" fill="#10B981" />
                <line x1="155" y1="152" x2="205" y2="127" stroke="#38BDF8" strokeWidth="2" />
              </g>
              <g transform="translate(0, -56)">
                <polygon points="140,152 220,112 140,72 60,112" fill="#0052ab" stroke="#38BDF8" strokeWidth="2" />
                <polygon points="140,136 192,110 140,84 88,110" fill="#ffffff" fillOpacity="0.18" stroke="#ffffff" strokeWidth="1.2" />
                <polygon points="60,112 140,152 140,168 60,128" fill="#003d82" stroke="#38BDF8" strokeWidth="1.2" />
                <polygon points="220,112 140,152 140,168 220,128" fill="#004a9e" stroke="#38BDF8" strokeWidth="1.2" />
                <text x="115" y="114" fill="#FFFFFF" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  EPYC 3D
                </text>
              </g>
            </svg>

            <div className="absolute bottom-3 left-5 text-[11px] font-mono font-bold text-ryusan-blue">
              3D NVMe Cluster Architecture · Gen4 Ready
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight">
                Upgrade ke Dedicated 3D V-Cache Node
              </h3>
              <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                Performa single-thread dan multi-core hingga 40% lebih kencang untuk beban database berfrekuensi tinggi, Docker cluster, dan AI inference.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
              <div className={`p-2.5 rounded-xl border ${innerBoxSurface}`}>
                <div className={`text-[10px] ${mutedText}`}>CLOCK SPEED</div>
                <div className="font-extrabold mt-0.5">4.9 GHz</div>
              </div>
              <div className={`p-2.5 rounded-xl border ${innerBoxSurface}`}>
                <div className={`text-[10px] ${mutedText}`}>IOPS NVME</div>
                <div className="text-ryusan-blue font-extrabold mt-0.5">1.2M IOPS</div>
              </div>
              <div className={`p-2.5 rounded-xl border ${innerBoxSurface}`}>
                <div className={`text-[10px] ${mutedText}`}>PORT UPLINK</div>
                <div className="font-extrabold mt-0.5">10 Gbps</div>
              </div>
            </div>

            {showPopupButton ? (
              <button
                type="button"
                onClick={() => isModalOverlay && setLiveModalOpen(false)}
                className="w-full py-3 px-4 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md cursor-pointer"
              >
                <span>Lihat Konfigurasi 3D Node</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className={`text-[11px] flex items-center justify-between pt-2 border-t ${effectiveLight ? 'border-slate-100' : 'border-white/10'}`}>
                <span className={mutedText}>Mulai Rp 420.000 / bln</span>
                <span className="text-ryusan-blue font-mono font-bold">Klik untuk detail →</span>
              </div>
            )}
          </div>
        </div>
      );
    }

    // =========================================================================
    // 05. IKLAN ORANG / HUMAN SPECIALIST (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    if (styleId === 'human_ad') {
      return (
        <div
          onClick={() => {
            if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
          }}
          className={`w-full ${containerWidthClass} border rounded-3xl overflow-hidden ${cardSurface} ${
            !showPopupButton ? 'cursor-pointer' : ''
          }`}
        >
          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="relative w-14 h-14 rounded-2xl overflow-hidden bg-ryusan-blue/10 border border-ryusan-blue/30 shrink-0">
                  {customImageUrl.trim() ? (
                    <img
                      src={customImageUrl}
                      alt="Lead Infrastructure Engineer"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <svg viewBox="0 0 100 100" className="w-full h-full">
                      <rect width="100" height="100" fill={effectiveLight ? '#e0f2fe' : '#0a1628'} />
                      <circle cx="50" cy="36" r="18" fill="#E2B897" />
                      <path d="M32 32C32 18 68 18 68 32C65 25 35 25 32 32Z" fill="#111827" />
                      <rect x="37" y="32" width="10" height="6" rx="1.5" stroke="#0F172A" strokeWidth="1.8" fill="none" />
                      <rect x="53" y="32" width="10" height="6" rx="1.5" stroke="#0F172A" strokeWidth="1.8" fill="none" />
                      <line x1="47" y1="35" x2="53" y2="35" stroke="#0F172A" strokeWidth="1.8" />
                      <path d="M18 98C22 66 36 58 50 58C64 58 78 66 82 98Z" fill="#0064d2" />
                      <polygon points="44,58 50,76 56,58" fill="#ff6b35" />
                    </svg>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-extrabold">Reza Mahendra</h4>
                    <span className="text-[10px] font-mono font-bold text-ryusan-blue bg-ryusan-blue/10 border border-ryusan-blue/25 px-2 py-0.5 rounded-md">
                      Lead Architect
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 ${mutedText}`}>
                    Tim Infrastruktur NodeKPT · Jakarta Cyber 1 IDC
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isModalOverlay) setLiveModalOpen(false);
                }}
                className="opacity-60 hover:opacity-100 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <blockquote className={`mt-4 p-4 rounded-2xl border text-xs leading-relaxed ${innerBoxSurface}`}>
              “Bingung menentukan spesifikasi antara <strong>Cloud VPS</strong> atau <strong>Bare Metal Dedicated</strong> untuk aplikasi produksi Anda? Tim engineer kami siap membantu migrasi gratis dan memberikan trial test IP Jakarta & Singapore.”
            </blockquote>

            <div className={`mt-4 flex items-center justify-between text-[11px] font-mono ${mutedText}`}>
              <span>Respon rata-rata: &lt; 3 Menit</span>
              <span>·</span>
              <span>Gratis Setup & Migrasi Proxmox/cPanel</span>
            </div>

            {showPopupButton ? (
              <div
                className={`mt-4 pt-4 border-t flex items-center gap-2.5 ${
                  effectiveLight ? 'border-slate-100' : 'border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => isModalOverlay && setLiveModalOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Chat Engineer & Klaim Trial</span>
                </button>
                <button
                  type="button"
                  onClick={() => isModalOverlay && setLiveModalOpen(false)}
                  className={`py-2.5 px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                    effectiveLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-ryusan-dark border-slate-200'
                      : 'bg-[#0a1628] hover:bg-white/10 text-white border-white/10'
                  }`}
                >
                  Lihat Katalog
                </button>
              </div>
            ) : (
              <div
                className={`mt-3 pt-3 border-t text-[11px] text-ryusan-blue font-bold flex items-center justify-between ${
                  effectiveLight ? 'border-slate-100' : 'border-white/10'
                }`}
              >
                <span>Tersedia Senin–Minggu (24/7 NOC Support)</span>
                <span>Klik kartu untuk hubungi →</span>
              </div>
            )}
          </div>
        </div>
      );
    }

    // =========================================================================
    // 06. ANIMATED FLASH DEAL (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    if (styleId === 'animated_flash') {
      return (
        <div
          onClick={() => {
            if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
          }}
          className={`w-full ${containerWidthClass} border rounded-3xl overflow-hidden p-5 space-y-4 ${cardSurface} ${
            !showPopupButton ? 'cursor-pointer' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-ryusan-orange">
              <Clock className="w-3.5 h-3.5" />
              <span>FLASH BATCH RESTOCK · JAKARTA & SG</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isModalOverlay) setLiveModalOpen(false);
              }}
              className="opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <h3 className="text-lg font-extrabold tracking-tight">
              Batch Khusus Bare Metal E-2276G & Proxy Pool
            </h3>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Potongan langsung Rp 150.000/bulan untuk 10 penyewa pertama hari ini. Aktivasi otomatis dalam 45 detik.
            </p>
          </div>

          <div className={`p-3.5 rounded-2xl border space-y-2 ${innerBoxSurface}`}>
            <div className="flex items-center justify-between text-xs">
              <span className={mutedText}>Kuota Batch Promo Terpakai</span>
              <span className="font-mono font-extrabold text-ryusan-orange tabular-nums">
                {quotaProgress}% (Sisa 2 Unit)
              </span>
            </div>
            <div
              className={`w-full h-2.5 rounded-full overflow-hidden ${
                effectiveLight ? 'bg-slate-200' : 'bg-slate-800'
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-ryusan-orange to-amber-400 transition-all duration-1000 ease-out"
                style={{ width: `${quotaProgress}%` }}
              />
            </div>
          </div>

          {showPopupButton ? (
            <button
              type="button"
              onClick={() => isModalOverlay && setLiveModalOpen(false)}
              className="w-full py-3 px-4 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md cursor-pointer"
            >
              <span>Amankan Slot Server Sekarang</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="text-[11px] font-mono font-bold text-ryusan-orange flex items-center justify-between">
              <span>Otomatis teraplikasi saat checkout</span>
              <span>Klik untuk ambil slot →</span>
            </div>
          )}
        </div>
      );
    }

    // =========================================================================
    // 07. SYSTEM INFO & MAINTENANCE NOTICE (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    if (styleId === 'system_info') {
      return (
        <div
          onClick={() => {
            if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
          }}
          className={`w-full ${containerWidthClass} border rounded-3xl overflow-hidden p-5 space-y-4 ${cardSurface} ${
            !showPopupButton ? 'cursor-pointer' : ''
          }`}
        >
          <div
            className={`flex items-start justify-between gap-3 pb-3 border-b ${
              effectiveLight ? 'border-slate-100' : 'border-white/10'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-ryusan-blue/10 border border-ryusan-blue/25 flex items-center justify-center text-ryusan-blue shrink-0">
                <Info className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-mono font-bold text-ryusan-blue uppercase">
                  Pemberitahuan Infrastruktur
                </div>
                <h3 className="text-sm font-extrabold">
                  Peningkatan Kapasitas Uplink 40 Gbps Jakarta IDC
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isModalOverlay) setLiveModalOpen(false);
              }}
              className="opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className={`space-y-3 text-xs leading-relaxed ${mutedText}`}>
            <p>
              Kami telah menyelesaikan upgrade jalur routing langsung ke OpenIXP, IIX, dan Equinix SG1. Seluruh instance Cloud VPS dan Bare Metal kini mendapatkan peningkatan throughput tanpa biaya tambahan.
            </p>
            <div className={`p-3.5 rounded-2xl border font-mono text-[11px] space-y-1.5 ${innerBoxSurface}`}>
              <div className="flex justify-between">
                <span className={mutedText}>Status Jaringan</span>
                <span className="text-emerald-500 font-bold">100% Normal (0% Packet Loss)</span>
              </div>
              <div className="flex justify-between">
                <span className={mutedText}>Jadwal Maintenance Berikutnya</span>
                <span className="font-semibold">Minggu, 02:00 - 02:15 WIB (Tanpa Reboot)</span>
              </div>
            </div>
          </div>

          {showPopupButton ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => isModalOverlay && setLiveModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-xs cursor-pointer"
              >
                Mengerti & Tutup
              </button>
            </div>
          ) : (
            <div className={`text-[11px] text-right ${mutedText}`}>
              Klik untuk menutup pemberitahuan
            </div>
          )}
        </div>
      );
    }

    // =========================================================================
    // 08. FLOATING SOCIAL PROOF TOAST (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    if (styleId === 'social_toast') {
      return (
        <div
          onClick={() => {
            if (isModalOverlay) setLiveModalOpen(false);
          }}
          className={`w-full max-w-[370px] border rounded-2xl p-3.5 flex items-center gap-3.5 cursor-pointer transition-all ${cardSurface}`}
        >
          <div className="w-12 h-12 rounded-xl overflow-hidden bg-ryusan-blue/10 border border-ryusan-blue/20 shrink-0 flex items-center justify-center">
            <TransparentCharacterImg
              src="/assets/aistudio/ChatGPT_Image_Oct_20__2026__01_34_01_PM-9_252579a9.png"
              alt="Order Verified"
              removeWhiteBg={true}
              className="w-11 h-11 object-contain"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-emerald-500 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                Pesanan Terverifikasi
              </span>
              <span className={mutedText}>Baru saja</span>
            </div>
            <div className="text-xs font-extrabold truncate mt-0.5">
              Dimas (Surabaya) menyewa FlexsCloud RDP
            </div>
            <div className={`text-[11px] truncate ${mutedText}`}>
              Jakarta Cyber IDC · 4 GB DDR4 · Aktif 42 detik
            </div>
          </div>
        </div>
      );
    }

    // =========================================================================
    // 09. SLIDE-IN FLOATING CARD (LIGHT & NAVY ADAPTIVE)
    // =========================================================================
    return (
      <div
        onClick={() => {
          if (!showPopupButton && isModalOverlay) setLiveModalOpen(false);
        }}
        className={`w-full max-w-[370px] border rounded-2xl p-4 space-y-3 ${cardSurface}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="text-xs font-extrabold flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-ryusan-blue" />
            <span>Butuh IP Residential Proxy Bersih?</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isModalOverlay) setLiveModalOpen(false);
            }}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className={`text-xs leading-relaxed ${mutedText}`}>
          Tersedia pool IP ISP Indonesia & Global mulai <strong>Rp 5.000</strong> sekali bayar. Cocok untuk verifikasi akun & riset.
        </p>
        {showPopupButton ? (
          <button
            type="button"
            onClick={() => isModalOverlay && setLiveModalOpen(false)}
            className="w-full py-2.5 px-3 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-xs cursor-pointer"
          >
            Cek Paket Proxy →
          </button>
        ) : (
          <div className="text-[11px] font-mono font-bold text-ryusan-blue">
            Klik pemberitahuan ini untuk melihat →
          </div>
        )}
      </div>
    );
  };

  const getPopupTailwindCode = () => {
    const currentMeta = POPUP_STYLES.find((p) => p.id === activePopup);
    if (activePopup === 'floating_nobg') {
      return `<!-- NodeKPT Floating Character Popup (NO-BG / Tanpa Kotak Latar) - Tema ${
        effectiveLight ? 'Terang' : 'Navy'
      } -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
  <div class="relative max-w-[540px] w-full flex flex-col items-center justify-center py-4">
    <!-- Floating Badge -->
    <div class="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#ff6b35] to-amber-500 text-white text-xs font-extrabold uppercase shadow-xl">
      ${currentNoBgPreset.topBadge}
    </div>
    <!-- Cutout Character (No Background Box) -->
    <img src="${currentChar.src}" alt="Character No-BG" class="w-64 h-64 object-contain drop-shadow-2xl my-2" />
    <!-- Floating Speech Bubble (${effectiveLight ? 'Light' : 'Navy'} Mode) -->
    <div class="w-full max-w-[440px] rounded-3xl border p-5 text-center ${
      effectiveLight
        ? 'bg-white border-sky-200 text-[#0a1628] shadow-2xl'
        : 'bg-[#0f2341] border-cyan-400/30 text-white shadow-2xl'
    }">
      <h3 class="text-lg font-extrabold">${currentNoBgPreset.headline}</h3>
      <p class="text-xs opacity-80 mt-1">${currentNoBgPreset.subtext}</p>
      <button class="mt-3 w-full py-2.5 rounded-xl bg-[#ff6b35] text-white font-bold text-xs">${
        currentNoBgPreset.ctaText
      }</button>
    </div>
  </div>
</div>`;
    }

    return `<!-- NodeKPT Popup (${currentMeta?.name}) - Tema ${effectiveLight ? 'Terang' : 'Navy'} -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
  <div class="w-full max-w-[500px] ${
    effectiveLight
      ? 'bg-white border-slate-200 text-[#0a1628]'
      : 'bg-[#0f2341] border-white/15 text-white'
  } border rounded-3xl overflow-hidden shadow-2xl p-5">
    <h3 class="text-xl font-extrabold">${currentMeta?.name}</h3>
    <p class="text-xs opacity-80 mt-2">${currentMeta?.summary}</p>
  </div>
</div>`;
  };

  // ===========================================================================
  // MODE 1: COMPACT LAUNCHER BAR ON CATALOG PAGE (SYNCHRONIZED WITH LIGHT/NAVY)
  // ===========================================================================
  if (mode === 'catalog_bar') {
    return (
      <>
        <div
          className={`p-4 sm:p-5 rounded-3xl border space-y-3.5 transition-colors shadow-sm ${
            effectiveLight
              ? 'bg-white border-gray-200/90 text-ryusan-dark'
              : 'bg-[#0f2341] border-white/10 text-white'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-ryusan-orange/15 text-ryusan-orange flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs sm:text-sm font-extrabold">
                  Tes 9 Model Popup & Karakter No-BG (Tema {effectiveLight ? 'Terang' : 'Navy'}):
                </span>
              </div>
            </div>
            {onOpenFullStudio && (
              <button
                onClick={onOpenFullStudio}
                className="text-xs font-bold text-ryusan-blue hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer"
              >
                <span>Kustomisasi Teks/Ikon & Studio Popup</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2">
            {POPUP_STYLES.map((item) => {
              const isSelected = activePopup === item.id && liveModalOpen;
              const isNoBg = item.id === 'floating_nobg';
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActivePopup(item.id);
                    setLiveModalOpen(true);
                  }}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-ryusan-blue border-ryusan-blue text-white shadow-md'
                      : isNoBg
                      ? effectiveLight
                        ? 'bg-orange-50/80 border-ryusan-orange/50 text-ryusan-dark hover:bg-orange-100/70'
                        : 'bg-ryusan-orange/15 border-ryusan-orange/50 text-white hover:bg-ryusan-orange/25'
                      : effectiveLight
                      ? 'bg-[#f5f9fc] border-gray-200/80 text-ryusan-dark hover:border-ryusan-blue/50'
                      : 'bg-[#0a1628] border-white/10 text-slate-200 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-[10px] font-mono font-extrabold ${
                        isSelected
                          ? 'text-white'
                          : isNoBg
                          ? 'text-ryusan-orange'
                          : 'text-ryusan-blue'
                      }`}
                    >
                      {item.code}
                    </span>
                    <span className="text-[9px] font-mono opacity-65 truncate">
                      {item.category.split(' ')[0]}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold truncate mt-1">
                    {item.id === 'floating_nobg'
                      ? 'Karakter No-BG'
                      : item.name.split('/')[0].trim()}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {liveModalOpen && (
          <div
            onClick={() => setLiveModalOpen(false)}
            className={`fixed inset-0 z-50 p-4 ${
              activePopup === 'social_toast' || activePopup === 'slide_banner'
                ? 'flex items-end justify-end bg-black/25'
                : 'flex items-center justify-center bg-black/60 backdrop-blur-sm'
            }`}
          >
            <div onClick={(e) => e.stopPropagation()} className="w-full flex justify-center">
              {renderPopupUnit(activePopup, true)}
            </div>
          </div>
        )}
      </>
    );
  }

  // ===========================================================================
  // MODE 2: FULL POPUP STUDIO TAB (SYNCHRONIZED WITH LIGHT / NAVY)
  // ===========================================================================
  return (
    <div className="space-y-6">
      {/* Studio Header Section — Matches Light or Navy Theme */}
      <div
        className={`p-6 rounded-3xl border flex flex-col lg:flex-row lg:items-center justify-between gap-6 transition-colors ${
          effectiveLight
            ? 'bg-white border-gray-200 text-ryusan-dark shadow-sm'
            : 'bg-[#0f2341] border-white/10 text-white'
        }`}
      >
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ryusan-orange mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Studio Popup & Karakter No-BG · Sinkron Mode Terang & Navy</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">
            9 Model Popup: Karakter Melayang No-BG, Poster, Anime, 3D & Info Sistem
          </h2>
          <p className={`mt-1.5 text-sm leading-relaxed ${mutedText}`}>
            Seluruh popup kini otomatis menyesuaikan <strong>Mode Terang</strong> atau <strong>Mode Navy</strong>. Untuk model <strong>01. Karakter Melayang No-BG</strong>, karakter tampil tanpa kotak latar belakang dengan pilihan teks & ikon yang bisa diganti.
          </p>
        </div>

        {/* Studio Controls: Theme Switcher, Button Toggle & Live Launch */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Local Theme Mode Selector */}
          <div
            className={`flex items-center p-1 rounded-xl border text-xs ${
              effectiveLight ? 'bg-[#f5f9fc] border-gray-200' : 'bg-[#0a1628] border-white/15'
            }`}
          >
            <button
              type="button"
              onClick={() => setThemeOverride('light')}
              className={`px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                effectiveLight
                  ? 'bg-white text-ryusan-blue shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-ryusan-orange" />
              <span>Terang</span>
            </button>
            <button
              type="button"
              onClick={() => setThemeOverride('navy')}
              className={`px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                !effectiveLight
                  ? 'bg-ryusan-blue text-white shadow-sm'
                  : 'text-ryusan-gray hover:text-ryusan-dark'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Navy</span>
            </button>
          </div>

          {/* With/Without Button Toggle */}
          <div
            className={`flex items-center p-1 rounded-xl border text-xs ${
              effectiveLight ? 'bg-[#f5f9fc] border-gray-200' : 'bg-[#0a1628] border-white/15'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowPopupButton(true)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                showPopupButton
                  ? 'bg-ryusan-blue text-white'
                  : effectiveLight
                  ? 'text-ryusan-gray'
                  : 'text-slate-400'
              }`}
            >
              Pakai Tombol
            </button>
            <button
              type="button"
              onClick={() => setShowPopupButton(false)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                !showPopupButton
                  ? 'bg-ryusan-orange text-white'
                  : effectiveLight
                  ? 'text-ryusan-gray'
                  : 'text-slate-400'
              }`}
            >
              Tanpa Tombol
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLiveModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-extrabold text-xs flex items-center gap-1.5 transition-colors shadow-md cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Tes Munculkan di Layar</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 9 Popup Selectors */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className={`text-xs font-mono uppercase font-bold px-1 mb-1 ${mutedText}`}>
            Pilih Model Popup / Notifikasi (9 Opsi):
          </div>

          {POPUP_STYLES.map((item) => {
            const isSelected = activePopup === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePopup(item.id)}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? effectiveLight
                      ? 'bg-sky-50/90 border-ryusan-blue text-ryusan-dark shadow-sm'
                      : 'bg-[#132c52] border-cyan-400 text-white shadow-md'
                    : effectiveLight
                    ? 'bg-white border-gray-200 text-ryusan-dark hover:border-ryusan-blue/40'
                    : 'bg-[#0f2341] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-ryusan-orange font-extrabold">
                      {item.code}.
                    </span>
                    <span className="text-xs font-extrabold truncate">{item.name}</span>
                  </div>
                  <p className={`text-[11px] mt-1 line-clamp-2 leading-relaxed ${mutedText}`}>
                    {item.summary}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-lg border shrink-0 font-semibold ${
                    effectiveLight
                      ? 'bg-[#f5f9fc] border-gray-200 text-ryusan-blue'
                      : 'bg-[#0a1628] border-white/10 text-cyan-300'
                  }`}
                >
                  {item.category}
                </span>
              </button>
            );
          })}

          {/* Custom Image URL Input */}
          <div
            className={`p-4 rounded-2xl border space-y-2 mt-4 ${
              effectiveLight ? 'bg-white border-gray-200' : 'bg-[#0f2341] border-white/10'
            }`}
          >
            <label className="block text-xs font-bold flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-ryusan-blue" />
              <span>Ganti Gambar Karakter / Poster Sendiri (Opsional):</span>
            </label>
            <input
              type="text"
              value={customImageUrl}
              onChange={(e) => setCustomImageUrl(e.target.value)}
              placeholder="Tempel URL gambar PNG transparan / banner Anda..."
              className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none focus:border-ryusan-blue ${
                effectiveLight
                  ? 'bg-[#f5f9fc] border-gray-200 text-ryusan-dark placeholder-gray-400'
                  : 'bg-[#0a1628] border-white/15 text-white placeholder-slate-500'
              }`}
            />
            {customImageUrl && (
              <button
                type="button"
                onClick={() => setCustomImageUrl('')}
                className="text-[11px] text-ryusan-orange hover:underline font-semibold cursor-pointer"
              >
                Kembalikan ke karakter bawaan
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Interactive Stage + Customizer for No-BG Character */}
        <div className="lg:col-span-7 space-y-5">
          {/* Special Interactive Controls when "01. Karakter Melayang No-BG" is active */}
          {activePopup === 'floating_nobg' && (
            <div
              className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${
                effectiveLight
                  ? 'bg-white border-gray-200 text-ryusan-dark shadow-sm'
                  : 'bg-[#0f2341] border-white/10 text-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-ryusan-blue">
                  Opsi Karakter No-BG & Variasi Teks/Ikon:
                </span>
                <span className="text-[11px] font-mono text-emerald-500 font-bold">
                  ✓ Background Putih Dihapus Otomatis
                </span>
              </div>

              {/* 1. Pick Cutout Character */}
              <div className="space-y-1.5">
                <div className={`text-[11px] font-bold ${mutedText}`}>
                  1. Pilih Karakter Melayang (Tanpa Kotak Latar):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {NO_BG_CHARACTERS.map((char) => (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => setSelectedCharId(char.id)}
                      className={`p-2 rounded-xl border text-left text-[11px] font-bold transition-all cursor-pointer ${
                        selectedCharId === char.id
                          ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                          : effectiveLight
                          ? 'bg-[#f5f9fc] border-gray-200 text-ryusan-dark hover:border-ryusan-blue/40'
                          : 'bg-[#0a1628] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {char.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Pick Preset Text & Orbiting Icons */}
              <div className="space-y-1.5">
                <div className={`text-[11px] font-bold ${mutedText}`}>
                  2. Pilih Preset Teks & Ikon di Sekitar Karakter (5 Variasi):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {NO_BG_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedNoBgPresetId(preset.id);
                        setCustomHeadline('');
                        setCustomBadge('');
                      }}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                        selectedNoBgPresetId === preset.id
                          ? 'bg-ryusan-orange text-white border-ryusan-orange shadow-sm'
                          : effectiveLight
                          ? 'bg-[#f5f9fc] border-gray-200 text-ryusan-dark hover:border-ryusan-orange/50'
                          : 'bg-[#0a1628] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span className="truncate">{preset.label}</span>
                      {selectedNoBgPresetId === preset.id && (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Quick Live Text Editor */}
              <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className={`block text-[10px] font-bold mb-1 ${mutedText}`}>
                    Ubah Teks Judul Melayang (Opsional):
                  </label>
                  <input
                    type="text"
                    value={customHeadline}
                    onChange={(e) => setCustomHeadline(e.target.value)}
                    placeholder={currentNoBgPreset.headline}
                    className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none focus:border-ryusan-blue ${
                      effectiveLight
                        ? 'bg-[#f5f9fc] border-gray-200 text-ryusan-dark'
                        : 'bg-[#0a1628] border-white/15 text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block text-[10px] font-bold mb-1 ${mutedText}`}>
                    Ubah Pita Promo Atas (Opsional):
                  </label>
                  <input
                    type="text"
                    value={customBadge}
                    onChange={(e) => setCustomBadge(e.target.value)}
                    placeholder={currentNoBgPreset.topBadge}
                    className={`w-full rounded-xl px-3 py-2 text-xs border focus:outline-none focus:border-ryusan-blue ${
                      effectiveLight
                        ? 'bg-[#f5f9fc] border-gray-200 text-ryusan-dark'
                        : 'bg-[#0a1628] border-white/15 text-white'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Stage Preview Container */}
          <div
            className={`rounded-3xl border overflow-hidden transition-colors ${
              effectiveLight ? 'bg-white border-gray-200 shadow-sm' : 'bg-[#0f2341] border-white/10'
            }`}
          >
            {/* Stage Toolbar */}
            <div
              className={`px-5 py-3.5 border-b flex items-center justify-between ${
                effectiveLight ? 'bg-[#f5f9fc] border-gray-200' : 'bg-[#0a1628] border-white/10'
              }`}
            >
              <div className="text-xs font-bold">
                Pratinjau Interaktif ({effectiveLight ? 'Mode Terang' : 'Mode Navy'}):{' '}
                <span className="text-ryusan-blue">
                  {POPUP_STYLES.find((p) => p.id === activePopup)?.name}
                </span>
              </div>

              <div
                className={`flex items-center gap-1 p-1 rounded-xl border text-xs ${
                  effectiveLight ? 'bg-white border-gray-200' : 'bg-[#0f2341] border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
                    previewDevice === 'desktop'
                      ? 'bg-ryusan-blue text-white'
                      : mutedText
                  }`}
                >
                  <Monitor className="w-3 h-3" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
                    previewDevice === 'mobile'
                      ? 'bg-ryusan-blue text-white'
                      : mutedText
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  <span>HP</span>
                </button>
              </div>
            </div>

            {/* Stage Viewport (Shows Checkerboard / Subtle Grid to prove No-BG transparency) */}
            <div
              className={`p-6 md:p-10 min-h-[460px] flex items-center justify-center relative transition-colors ${
                effectiveLight
                  ? 'bg-gradient-to-br from-[#eef5fc] via-[#f5f9fc] to-[#e4effa]'
                  : 'bg-gradient-to-br from-[#061020] via-[#0a1628] to-[#0d1f3a]'
              }`}
              style={{
                backgroundImage: effectiveLight
                  ? 'radial-gradient(#0064d2 0.75px, transparent 0.75px)'
                  : 'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            >
              {renderPopupUnit(activePopup, false)}
            </div>
          </div>

          {/* Copyable Tailwind Snippet */}
          <div
            className={`p-5 rounded-3xl border space-y-3 ${
              effectiveLight ? 'bg-white border-gray-200' : 'bg-[#0f2341] border-white/10'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase font-bold">
                Kode HTML Tailwind Popup ({effectiveLight ? 'Tema Terang' : 'Tema Navy'}):
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(getPopupTailwindCode());
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 2000);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Kode Tersalin' : 'Salin Kode Popup'}</span>
              </button>
            </div>
            <pre
              className={`p-3.5 rounded-2xl border text-[11px] font-mono overflow-x-auto max-h-48 ${innerBoxSurface}`}
            >
              {getPopupTailwindCode()}
            </pre>
          </div>
        </div>
      </div>

      {/* Live Overlay Modal when user clicks "Tes Munculkan di Layar" */}
      {liveModalOpen && (
        <div
          onClick={() => setLiveModalOpen(false)}
          className={`fixed inset-0 z-50 p-4 ${
            activePopup === 'social_toast' || activePopup === 'slide_banner'
              ? 'flex items-end justify-end bg-black/25'
              : 'flex items-center justify-center bg-black/60 backdrop-blur-sm'
          }`}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full flex justify-center">
            {renderPopupUnit(activePopup, true)}
          </div>
        </div>
      )}
    </div>
  );
};
