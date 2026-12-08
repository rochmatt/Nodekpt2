import React, { useState, useEffect } from 'react';
import { Product } from '../../data/products';
import {
  BadgeCheck,
  Star,
  Cpu,
  Server,
  HardDrive,
  Network,
  Flame,
  Clock,
  Ticket,
  Check,
  Sparkles,
  TrendingDown,
  Gift,
} from 'lucide-react';
import { DiscountNotificationStyle } from './ProductDiscountOverlay';

interface RyusanCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
  discountStyle?: DiscountNotificationStyle;
  claimedVoucher?: string;
  onClaimVoucher?: (productId: string, voucherCode: string, discountNominal: number) => void;
}

export const RyusanCard: React.FC<RyusanCardProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  showOrderButton = true,
  variant = 'light',
  discountStyle = 'dual_pill_expiry',
  claimedVoucher,
  onClaimVoucher,
}) => {
  const basePrice =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;

  // Apply extra 10% or 20% discount visually on the card if the user clicked "Klaim" on the card
  const activePrice = claimedVoucher
    ? claimedVoucher === 'DISKON10'
      ? Math.round(basePrice * 0.9)
      : Math.round(basePrice * 0.8)
    : basePrice;

  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(activePrice).toLocaleString('id-ID')}`
      : `$${(activePrice / 16000).toFixed(2)}`;

  const rawStrike =
    product.pricing.strikeMonthlyIdr || Math.round(product.pricing.monthlyIdr * 1.25);

  const strikePrice =
    currency === 'IDR'
      ? `Rp ${rawStrike.toLocaleString('id-ID')}`
      : `$${(rawStrike / 16000).toFixed(2)}`;

  const discountNominal = rawStrike > activePrice ? rawStrike - activePrice : 50000;
  const discountPercent =
    rawStrike > activePrice ? Math.round(((rawStrike - activePrice) / rawStrike) * 100) : 20;

  const isLight = variant === 'light';

  // Live countdown for flash_countdown style
  const [timeLeft, setTimeLeft] = useState<number>(12450);
  const [justClaimed, setJustClaimed] = useState<boolean>(false);

  useEffect(() => {
    if (discountStyle !== 'flash_countdown') return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 12450));
    }, 1000);
    return () => clearInterval(interval);
  }, [discountStyle]);

  const hours = Math.floor(timeLeft / 3600);
  const minutes = Math.floor((timeLeft % 3600) / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}:${String(seconds).padStart(2, '0')}`;

  const handleClaimClick = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    if (onClaimVoucher) {
      onClaimVoucher(
        product.id,
        code,
        code === 'DISKON10' ? Math.round(basePrice * 0.1) : discountNominal
      );
    }
    setJustClaimed(true);
    setTimeout(() => setJustClaimed(false), 2000);
  };

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group rounded-2xl overflow-hidden border transition-all duration-300 hover-lift cursor-pointer flex flex-col justify-between ${
        isLight
          ? 'bg-white border-gray-100 hover:border-ryusan-blue/30 hover:shadow-xl text-ryusan-dark'
          : 'bg-[#0f2341] border-white/10 hover:border-ryusan-blue-light/50 hover:shadow-xl text-white'
      }`}
    >
      {/* Top 4:3 Image Header — Exact ryusan.id proportion & badges */}
      <div>
        <div
          className={`relative aspect-[4/3] overflow-hidden ${
            isLight ? 'bg-ryusan-blue-pale' : 'bg-[#0a1628]'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15" />

          {/* Top Left Category Pill (ryusan.id style) */}
          <div className="absolute top-3 left-3">
            <span className="bg-ryusan-dark/85 backdrop-blur-sm text-white text-xs font-medium px-3 py-1 rounded-full capitalize">
              {product.categoryLabel}
            </span>
          </div>

          {/* Top Right Condition / Promo Pill (ryusan.id Blue or Orange) */}
          <div className="absolute top-3 right-3">
            <span
              className={`text-xs font-semibold px-3 py-1 rounded-full shadow-sm ${
                product.popular
                  ? 'bg-ryusan-orange text-white'
                  : 'bg-ryusan-blue text-white'
              }`}
            >
              {product.badge || 'Ready Stock'}
            </span>
          </div>

          {/* Bottom Location & Latency Pill */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 bg-ryusan-dark/80 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded-lg">
              <span>{product.location.flag}</span>
              <span>{product.location.city}</span>
              <span className="text-white/50">·</span>
              <span className="text-emerald-400 font-mono font-semibold">
                {product.location.pingMs}ms
              </span>
            </span>
          </div>
        </div>

        {/* Card Body — ryusan.id p-5 layout fused with NodeKPT specs */}
        <div className="p-5 pb-0">
          {/* MODEL 1: DUAL PILL BADGES ABOVE TITLE (Matching Gambar 1) */}
          {discountStyle === 'dual_pill_expiry' && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#e6f9f0] text-[#00a862] dark:bg-emerald-950/80 dark:text-emerald-300 border border-[#b7eb8f]/70">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00a862] animate-pulse" />
                HEMAT {discountPercent}%
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fff1f0] text-[#cf1322] dark:bg-rose-950/80 dark:text-rose-300 border border-[#ffa39e]/70">
                Berakhir 31 Desember 2026
              </span>
            </div>
          )}

          <h3
            className={`font-bold text-lg mb-1.5 line-clamp-1 group-hover:text-ryusan-blue transition-colors ${
              isLight ? 'text-ryusan-dark' : 'text-white'
            }`}
          >
            {product.name}
          </h3>
          <p
            className={`text-sm mb-3.5 line-clamp-2 leading-relaxed ${
              isLight ? 'text-ryusan-gray' : 'text-slate-300'
            }`}
          >
            {product.description}
          </p>

          {/* Fused NodeKPT Hardware Spec Grid inside Ryusan Card */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            <div
              className={`px-2.5 py-2 rounded-xl flex items-center gap-2 text-xs ${
                isLight
                  ? 'bg-ryusan-light border border-blue-100/80 text-ryusan-dark'
                  : 'bg-[#0a1628]/80 border border-white/10 text-slate-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
              <span className="font-medium truncate">{product.specs.cpu.split('(')[0]}</span>
            </div>
            <div
              className={`px-2.5 py-2 rounded-xl flex items-center gap-2 text-xs ${
                isLight
                  ? 'bg-ryusan-light border border-blue-100/80 text-ryusan-dark'
                  : 'bg-[#0a1628]/80 border border-white/10 text-slate-200'
              }`}
            >
              <Server className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
              <span className="font-medium truncate">{product.specs.ram}</span>
            </div>
            <div
              className={`px-2.5 py-2 rounded-xl flex items-center gap-2 text-xs ${
                isLight
                  ? 'bg-ryusan-light border border-blue-100/80 text-ryusan-dark'
                  : 'bg-[#0a1628]/80 border border-white/10 text-slate-200'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
              <span className="font-medium truncate">{product.specs.storage}</span>
            </div>
            <div
              className={`px-2.5 py-2 rounded-xl flex items-center gap-2 text-xs ${
                isLight
                  ? 'bg-ryusan-light border border-blue-100/80 text-ryusan-dark'
                  : 'bg-[#0a1628]/80 border border-white/10 text-slate-200'
              }`}
            >
              <Network className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
              <span className="font-medium truncate">{product.specs.portSpeed}</span>
            </div>
          </div>

          {/* Exact ryusan.id Seller / Verified Row */}
          <div
            className={`flex items-center space-x-3 pb-4 border-b ${
              isLight ? 'border-gray-100' : 'border-white/10'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                isLight
                  ? 'bg-ryusan-blue/10 text-ryusan-blue'
                  : 'bg-ryusan-blue text-white'
              }`}
            >
              N
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-1">
                <span
                  className={`text-sm font-semibold truncate ${
                    isLight ? 'text-ryusan-dark' : 'text-white'
                  }`}
                >
                  NodeKPT Official
                </span>
                <BadgeCheck className="w-4 h-4 text-ryusan-blue shrink-0 fill-ryusan-blue/15" />
              </div>
              <div
                className={`flex items-center space-x-2 text-xs ${
                  isLight ? 'text-ryusan-gray' : 'text-slate-400'
                }`}
              >
                <div className="flex items-center">
                  <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                  <span className="ml-1 font-medium">4.9</span>
                </div>
                <span>|</span>
                <span>{product.soldCount} terjual</span>
                <span>|</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  Guard SLA
                </span>
              </div>
            </div>
          </div>

          {/* =====================================================================
              INLINE DISCOUNT SECTION IN LOWER CARD BODY (Area "Daerah Sini")
              Placed right between NodeKPT Official and Price Footer
          ===================================================================== */}
          {discountStyle === 'coupon_box_inline' && (
            <div className="pt-3.5 space-y-2">
              <div
                className={`text-xs font-medium ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                Langganan tahunan extra hemat 10% pakai kode:
              </div>
              <div
                className={`rounded-2xl p-1.5 pl-4 flex items-center justify-between gap-2 border ${
                  isLight
                    ? 'bg-[#daf5e9] border-[#a3e6cd]'
                    : 'bg-[#062c1e] border-emerald-700/60'
                }`}
              >
                <span
                  className={`text-sm font-mono font-extrabold tracking-wider ${
                    isLight ? 'text-[#007a4d]' : 'text-emerald-300'
                  }`}
                >
                  DISKON10
                </span>
                <button
                  type="button"
                  onClick={(e) => handleClaimClick(e, 'DISKON10')}
                  className={`px-4 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                    claimedVoucher === 'DISKON10' || justClaimed
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-[#007a4d] hover:bg-[#00603c] text-white shadow-sm'
                  }`}
                >
                  {claimedVoucher === 'DISKON10' || justClaimed ? '✓ Terklaim' : 'Klaim'}
                </button>
              </div>
            </div>
          )}

          {discountStyle === 'flash_countdown' && (
            <div className="pt-3.5">
              <div
                className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                  isLight
                    ? 'bg-rose-50/90 border-rose-200 text-rose-700'
                    : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Flame className="w-4 h-4 text-rose-500 fill-rose-500 animate-bounce" />
                  <span>Flash Sale -{discountPercent}%</span>
                </div>
                <div className="flex items-center gap-1 font-mono text-[11px] bg-rose-600 text-white px-2 py-0.5 rounded-lg font-bold">
                  <Clock className="w-3 h-3" />
                  <span>{formattedTime}</span>
                </div>
              </div>
            </div>
          )}

          {discountStyle === 'voucher_claim' && (
            <div className="pt-3.5">
              <div
                className={`p-2.5 rounded-xl border border-dashed flex items-center justify-between gap-2 ${
                  isLight
                    ? 'bg-amber-50/80 border-amber-300 text-amber-900'
                    : 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Ticket className="w-4 h-4 text-ryusan-orange shrink-0" />
                  <span>Voucher DISKON20 (-20%)</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleClaimClick(e, 'DISKON20')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    claimedVoucher === 'DISKON20' || justClaimed
                      ? 'bg-emerald-500 text-white'
                      : 'bg-ryusan-orange hover:bg-orange-600 text-white'
                  }`}
                >
                  {claimedVoucher === 'DISKON20' || justClaimed ? (
                    <span className="inline-flex items-center gap-1">
                      <Check className="w-3 h-3" /> Aktif
                    </span>
                  ) : (
                    'Klaim Kupon'
                  )}
                </button>
              </div>
            </div>
          )}

          {discountStyle === 'floating_toast' && (
            <div className="pt-3.5">
              <div
                className={`px-3 py-2 rounded-xl border flex items-center justify-between text-[11px] ${
                  isLight
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                    : 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span>
                    Promo Aktif: Potongan Rp {Math.round(discountNominal).toLocaleString('id-ID')}
                  </span>
                </div>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  Sisa {product.stock}
                </span>
              </div>
            </div>
          )}

          {discountStyle === 'marquee_ticker' && (
            <div className="pt-3.5">
              <div className="overflow-hidden rounded-xl bg-gradient-to-r from-ryusan-blue via-indigo-600 to-purple-600 text-white py-1.5 px-3">
                <div className="whitespace-nowrap flex items-center gap-6 animate-marquee text-[10px] font-mono tracking-wider">
                  <span className="flex items-center gap-1 font-bold">
                    <Gift className="w-3 h-3 text-amber-300" />
                    <span>PAKAI VOUCHER: DISKON20 (HEMAT {discountPercent}%)</span>
                  </span>
                  <span>•</span>
                  <span className="text-amber-300 font-bold">
                    POTONGAN RP {Math.round(discountNominal).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          FOOTER — PRICE & "BELI" BUTTON AREA (Adapts to active discount style)
      ===================================================================== */}
      {discountStyle === 'neon_purple_glow' ? (
        /* MODEL 3: CYBER VIOLET NEON FOOTER (Gambar 4) */
        <div className="p-4 pt-3">
          <div className="p-4 rounded-2xl bg-[#100c24] border border-purple-500/40 text-white shadow-[0_0_25px_rgba(139,92,246,0.2)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-black text-[#c084fc] drop-shadow-[0_0_12px_rgba(192,132,252,0.8)] tabular-nums">
                    {formattedPrice}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    /{billingPeriod === 'yearly' ? 'thn' : 'bln'}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs line-through text-slate-400 font-mono tabular-nums">
                    {strikePrice}
                  </span>
                  <span className="text-xs font-extrabold font-mono text-[#e879f9]">
                    {discountPercent}% OFF
                  </span>
                </div>
              </div>

              {showOrderButton && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOrder(product);
                  }}
                  className="bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-bold px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-purple-600/35 cursor-pointer text-xs flex items-center gap-1.5 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-200" />
                  <span>Beli Sekarang</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* STANDARD / DUAL PILL / VOUCHER / SAVINGS FOOTER IN LOWER CARD AREA */
        <div className="p-5 pt-4 flex items-end justify-between gap-3">
          <div>
            {/* Inline savings pill right above "Harga (Bulanan)" for savings_badge & ribbon_corner */}
            {(discountStyle === 'savings_badge' || discountStyle === 'ribbon_corner') && (
              <div className="mb-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">
                  <TrendingDown className="w-3 h-3" />
                  Hemat Rp {Math.round(discountNominal).toLocaleString('id-ID')} ({discountPercent}% OFF)
                </span>
              </div>
            )}

            <div className={`text-xs ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
              Harga{' '}
              {product.pricing.isOneTime
                ? '(Sekali Bayar)'
                : billingPeriod === 'yearly'
                ? '(Tahunan)'
                : '(Bulanan)'}
              {claimedVoucher && (
                <span className="ml-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  • Kupon {claimedVoucher} Aktif
                </span>
              )}
            </div>

            {discountStyle === 'dual_pill_expiry' ? (
              /* Gambar 1 Price Layout: Red strikethrough stacked above Emerald Green active price */
              <div className="mt-0.5">
                <div className="text-xs line-through text-red-500 font-bold tabular-nums">
                  {strikePrice}
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-extrabold text-[#00a862] dark:text-emerald-400 tabular-nums">
                    {formattedPrice}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">
                    / {billingPeriod === 'yearly' ? '1 tahun' : 'bulan'}
                  </span>
                </div>
              </div>
            ) : (
              /* Standard / Coupon Box Inline Price Layout */
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <div
                  className={`text-xl font-bold tabular-nums ${
                    claimedVoucher
                      ? 'text-[#007a4d] dark:text-emerald-400'
                      : isLight
                      ? 'text-ryusan-blue'
                      : 'text-ryusan-blue-light'
                  }`}
                >
                  {formattedPrice}
                </div>
                {strikePrice && (
                  <span
                    className={`text-xs line-through tabular-nums ${
                      discountStyle !== 'none'
                        ? 'text-red-400 font-medium'
                        : 'text-gray-400'
                    }`}
                  >
                    {strikePrice}
                  </span>
                )}
              </div>
            )}
          </div>

          {showOrderButton ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOrder(product);
              }}
              className={`font-semibold px-5 py-2.5 rounded-xl transition-colors shadow-sm cursor-pointer text-sm shrink-0 ${
                discountStyle === 'dual_pill_expiry' || claimedVoucher
                  ? 'bg-[#007a4d] hover:bg-[#00603c] text-white'
                  : 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white'
              }`}
            >
              {discountStyle === 'coupon_box_inline' ? 'Pilih Paket' : 'Beli'}
            </button>
          ) : (
            <div className="text-right">
              <div
                className={`text-xs font-semibold ${
                  isLight ? 'text-ryusan-blue' : 'text-ryusan-blue-light'
                }`}
              >
                Sisa {product.stock} unit
              </div>
              <div className={`text-[11px] ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
                Klik untuk detail →
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
