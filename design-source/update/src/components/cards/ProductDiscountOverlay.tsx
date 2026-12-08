import React, { useState, useEffect } from 'react';
import {
  Flame,
  Clock,
  Ticket,
  Check,
  Sparkles,
  TrendingDown,
  Gift,
} from 'lucide-react';
import { Product } from '../../data/products';

export type DiscountNotificationStyle =
  | 'dual_pill_expiry'
  | 'coupon_box_inline'
  | 'neon_purple_glow'
  | 'ribbon_corner'
  | 'flash_countdown'
  | 'floating_toast'
  | 'voucher_claim'
  | 'marquee_ticker'
  | 'savings_badge'
  | 'none';

export interface DiscountStyleOption {
  id: DiscountNotificationStyle;
  name: string;
  badge: string;
  desc: string;
  icon: string;
}

export const DISCOUNT_NOTIFICATION_STYLES: DiscountStyleOption[] = [
  {
    id: 'dual_pill_expiry',
    name: 'Dual Pill: HEMAT 57% & Berakhir 31 Des 2026',
    badge: 'Desain Gambar 1 (Area Harga)',
    desc: 'Badge ganda hijau mint "HEMAT XX%" & peach "Berakhir 31 Desember 2026" di area body/harga dengan coretan merah & harga hijau.',
    icon: '🟢',
  },
  {
    id: 'coupon_box_inline',
    name: 'Voucher Box: DISKON10 & Tombol Klaim',
    badge: 'Desain Gambar 2 & 3 (Di Atas Harga)',
    desc: 'Kotak voucher "Langganan tahunan extra hemat 10% pakai kode:" dengan box mint DISKON10 & tombol Klaim tepat di atas harga.',
    icon: '🎟️',
  },
  {
    id: 'neon_purple_glow',
    name: 'Cyber Violet: Harga Neon Ungu & 29% OFF',
    badge: 'Desain Gambar 4 (Footer Harga)',
    desc: 'Blok harga ungu neon di bagian bawah kartu, coretan berdampingan "29% OFF", dan tombol ungu "Beli Sekarang".',
    icon: '💜',
  },
  {
    id: 'ribbon_corner',
    name: 'Pita Sudut + Badge Diskon Area Harga',
    badge: 'Paling Populer',
    desc: 'Pita diagonal di sudut kartu dipadukan dengan lencana persentase hemat & harga coret di bagian bawah kartu.',
    icon: '🎀',
  },
  {
    id: 'flash_countdown',
    name: 'Flash Sale Timer & Kuota Area Harga',
    badge: 'Urgensi Tinggi',
    desc: 'Hitung mundur detik flash sale dan bar sisa kuota promo tepat di atas area harga & tombol Beli.',
    icon: '⚡',
  },
  {
    id: 'floating_toast',
    name: 'Info Promo Live di Area Body & Harga',
    badge: 'Sosial Proof',
    desc: 'Info pembelian promo real-time & potongan harga aktif di antara info seller dan harga produk.',
    icon: '🔔',
  },
  {
    id: 'voucher_claim',
    name: 'Tiket Klaim Kupon 1-Klik di Atas Harga',
    badge: 'Interaktif 1-Klik',
    desc: 'Tiket kupon interaktif di atas harga produk yang langsung memotong nominal harga kartu & saat checkout.',
    icon: '🎫',
  },
  {
    id: 'marquee_ticker',
    name: 'Pita Berjalan Promo (Ticker Area Harga)',
    badge: 'Animasi Halus',
    desc: 'Pita teks berjalan mulus di atas bagian harga mempromosikan kode voucher dan potongan instan.',
    icon: '📢',
  },
  {
    id: 'savings_badge',
    name: 'Badge Nominal Hemat di Area Harga',
    badge: 'Elegan Minimalis',
    desc: 'Lencana penghematan rupiah (misal "Hemat Rp 50.000 • 17% OFF") tepat di atas nominal harga bulanan.',
    icon: '🏷️',
  },
  {
    id: 'none',
    name: 'Tanpa Info Diskon (Polos / Standar)',
    badge: 'Off',
    desc: 'Menonaktifkan seluruh elemen diskon tambahan di kartu produk.',
    icon: '⚪',
  },
];

export interface DiscountableItem {
  id: string;
  name: string;
  pricing: {
    monthlyIdr: number;
    strikeMonthlyIdr?: number;
  };
  stock?: number;
}

interface ProductDiscountOverlayProps {
  product: Product | DiscountableItem;
  style: DiscountNotificationStyle;
  isLightTheme: boolean;
  claimedVouchers?: Record<string, string>;
  onClaimVoucher?: (productId: string, voucherCode: string, discountNominal: number) => void;
  countdownSeconds?: number;
  /**
   * When true, the card itself (e.g. RyusanCard) renders the lower-body/price discount UI natively,
   * so the wrapper only renders top-corner ribbons if applicable.
   */
  hasNativeBodyDiscount?: boolean;
}

export const ProductDiscountOverlay: React.FC<ProductDiscountOverlayProps> = ({
  product,
  style,
  isLightTheme,
  claimedVouchers = {},
  onClaimVoucher,
  countdownSeconds = 12450,
  hasNativeBodyDiscount = false,
}) => {
  const strike = product.pricing.strikeMonthlyIdr || Math.round(product.pricing.monthlyIdr * 1.25);
  const current = product.pricing.monthlyIdr;
  const discountNominal = strike > current ? strike - current : Math.round(current * 0.2);
  const discountPercent =
    strike > current ? Math.round(((strike - current) / strike) * 100) : 20;
  const itemStock = product.stock ?? 14;

  const [timeLeft, setTimeLeft] = useState<number>(countdownSeconds);
  const [justClaimed, setJustClaimed] = useState<boolean>(false);

  useEffect(() => {
    if (style !== 'flash_countdown') return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 12450));
    }, 1000);
    return () => clearInterval(interval);
  }, [style]);

  const hours = Math.floor(timeLeft / 3600);
  const minutes = Math.floor((timeLeft % 3600) / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}:${String(seconds).padStart(2, '0')}`;

  const voucherCode =
    style === 'coupon_box_inline'
      ? 'DISKON10'
      : discountPercent >= 30
      ? 'MEGA50'
      : 'DISKON20';
  const isVoucherClaimed = Boolean(claimedVouchers[product.id]);

  const handleClaim = (e: React.MouseEvent, customCode?: string) => {
    e.stopPropagation();
    const codeToUse = customCode || voucherCode;
    if (onClaimVoucher) {
      onClaimVoucher(
        product.id,
        codeToUse,
        codeToUse === 'DISKON10' ? Math.round(current * 0.1) : discountNominal
      );
    }
    setJustClaimed(true);
    setTimeout(() => setJustClaimed(false), 2000);
  };

  if (style === 'none') return null;

  // If the card renders its own lower-body discount section (like RyusanCard),
  // only render top-corner ribbon if ribbon_corner is active.
  if (hasNativeBodyDiscount) {
    if (style === 'ribbon_corner') {
      return (
        <div className="absolute top-0 right-0 z-30 pointer-events-none overflow-hidden w-28 h-28 rounded-tr-2xl">
          <div className="absolute top-4 -right-8 w-32 bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 text-white font-extrabold text-[9px] tracking-wider uppercase py-1 text-center shadow-lg rotate-45 border-y border-white/30">
            HEMAT {discountPercent}%
          </div>
        </div>
      );
    }
    return null;
  }

  // For other card styles (or Proxy cards), render the discount info in the LOWER / PRICE area
  // (docked cleanly at the bottom of the card container instead of covering the top image)
  return (
    <>
      {style === 'ribbon_corner' && (
        <div className="absolute top-0 right-0 z-30 pointer-events-none overflow-hidden w-28 h-28 rounded-tr-2xl">
          <div className="absolute top-4 -right-8 w-32 bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 text-white font-extrabold text-[9px] tracking-wider uppercase py-1 text-center shadow-lg rotate-45 border-y border-white/30">
            HEMAT {discountPercent}%
          </div>
        </div>
      )}

      <div
        className={`px-4 py-3 border-t transition-colors ${
          style === 'neon_purple_glow'
            ? 'bg-[#100c24] border-purple-500/40 text-white'
            : isLightTheme
            ? 'bg-slate-50/95 border-slate-200/80 text-slate-800'
            : 'bg-[#0b182e] border-white/10 text-white'
        }`}
      >
        {/* 1. DUAL PILL EXPIRY (Gambar 1) */}
        {style === 'dual_pill_expiry' && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#e6f9f0] text-[#00a862] border border-[#b7eb8f]/60">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00a862]" />
                HEMAT {discountPercent > 0 ? discountPercent : 57}%
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#fff1f0] text-[#cf1322] border border-[#ffa39e]/60">
                Berakhir 31 Desember 2026
              </span>
            </div>
            <div className="flex items-baseline justify-between pt-0.5">
              <span className="text-red-500 line-through font-bold text-xs font-mono">
                Rp {strike.toLocaleString('id-ID')}
              </span>
              <span className="text-[#00a862] dark:text-emerald-400 font-extrabold text-sm">
                Rp {current.toLocaleString('id-ID')}{' '}
                <span className="text-[10px] font-normal text-slate-400">/ bln</span>
              </span>
            </div>
          </div>
        )}

        {/* 2. COUPON BOX INLINE (Gambar 2 & 3) */}
        {style === 'coupon_box_inline' && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-300">
              Langganan tahunan extra hemat 10% pakai kode:
            </div>
            <div className="bg-[#daf5e9] dark:bg-[#062c1e] border border-[#a3e6cd] dark:border-[#0f5132] rounded-xl p-1 pl-3 flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-black text-[#007a4d] dark:text-emerald-400 tracking-wider">
                DISKON10
              </span>
              <button
                type="button"
                onClick={(e) => handleClaim(e, 'DISKON10')}
                className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                  isVoucherClaimed || justClaimed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#007a4d] hover:bg-[#00603c] text-white'
                }`}
              >
                {isVoucherClaimed || justClaimed ? '✓ Terklaim' : 'Klaim'}
              </button>
            </div>
          </div>
        )}

        {/* 3. CYBER VIOLET NEON (Gambar 4) */}
        {style === 'neon_purple_glow' && (
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-black text-[#c084fc] drop-shadow-[0_0_10px_rgba(192,132,252,0.7)]">
                  Rp {current.toLocaleString('id-ID')}
                </span>
                <span className="text-[10px] text-slate-400">/bln</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-slate-400 line-through">
                  Rp {strike.toLocaleString('id-ID')}
                </span>
                <span className="text-[#e879f9] font-extrabold">{discountPercent}% OFF</span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => handleClaim(e, 'DISKON20')}
              className="px-3.5 py-2 rounded-xl bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-bold text-xs shadow-lg shadow-purple-600/30 cursor-pointer shrink-0"
            >
              {isVoucherClaimed || justClaimed ? '✓ Aktif' : 'Beli Sekarang'}
            </button>
          </div>
        )}

        {/* 4. RIBBON CORNER + LOWER SAVINGS INFO */}
        {style === 'ribbon_corner' && (
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-rose-600 dark:text-rose-400">
              <span>🎀 Promo Spesial -{discountPercent}%</span>
            </span>
            <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
              Hemat Rp {discountNominal.toLocaleString('id-ID')}
            </span>
          </div>
        )}

        {/* 5. FLASH COUNTDOWN */}
        {style === 'flash_countdown' && (
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-bold text-rose-600 dark:text-rose-400">
              <Flame className="w-3.5 h-3.5 fill-current animate-bounce" />
              <span>Flash Sale -{discountPercent}%</span>
            </div>
            <div className="flex items-center gap-1 font-mono text-[11px] bg-rose-500/10 text-rose-600 dark:text-rose-300 px-2 py-0.5 rounded-md font-bold">
              <Clock className="w-3 h-3" />
              <span>{formattedTime}</span>
            </div>
          </div>
        )}

        {/* 6. FLOATING TOAST / SOCIAL PROOF */}
        {style === 'floating_toast' && (
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span className="font-semibold">
                🔥 12 orang klaim hemat Rp {discountNominal.toLocaleString('id-ID')}
              </span>
            </div>
            <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">
              Sisa {itemStock}
            </span>
          </div>
        )}

        {/* 7. VOUCHER CLAIM */}
        {style === 'voucher_claim' && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ryusan-orange">
              <Ticket className="w-3.5 h-3.5" />
              <span>Kupon {voucherCode} (-{discountPercent}%)</span>
            </div>
            <button
              type="button"
              onClick={(e) => handleClaim(e)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                isVoucherClaimed || justClaimed
                  ? 'bg-emerald-500 text-white'
                  : 'bg-ryusan-orange text-white hover:bg-orange-600'
              }`}
            >
              {isVoucherClaimed || justClaimed ? '✓ Terpasang' : 'Klaim Kupon'}
            </button>
          </div>
        )}

        {/* 8. MARQUEE TICKER */}
        {style === 'marquee_ticker' && (
          <div className="overflow-hidden whitespace-nowrap text-[10px] font-mono font-bold text-ryusan-blue dark:text-cyan-300 flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <Gift className="w-3 h-3 text-ryusan-orange" />
              PAKAI KODE: {voucherCode} (HEMAT {discountPercent}%)
            </span>
            <span>•</span>
            <span className="text-emerald-600 dark:text-emerald-400">
              POTONGAN LANGSUNG RP {discountNominal.toLocaleString('id-ID')}
            </span>
          </div>
        )}

        {/* 9. SAVINGS BADGE */}
        {style === 'savings_badge' && (
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
              <TrendingDown className="w-3 h-3" />
              Hemat Rp {discountNominal.toLocaleString('id-ID')} ({discountPercent}% OFF)
            </span>
            <span className="text-red-500 line-through font-mono text-xs">
              Rp {strike.toLocaleString('id-ID')}
            </span>
          </div>
        )}
      </div>
    </>
  );
};
