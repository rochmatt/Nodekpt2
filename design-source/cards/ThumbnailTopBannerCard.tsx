import React from 'react';
import { Product } from '../../data/products';
import { ArrowUpRight, Cpu, HardDrive, Network, Server, ShieldCheck, Zap } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  accentColor?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailTopBannerCard: React.FC<ThumbnailCardProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  borderRadius = 'rounded-2xl',
  accentColor = 'emerald',
  showOrderButton = true,
  variant = 'light',
}) => {
  const price =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(price).toLocaleString('id-ID')}`
      : `$${(price / 16000).toFixed(2)}`;

  const strikePrice = product.pricing.strikeMonthlyIdr
    ? currency === 'IDR'
      ? `Rp ${product.pricing.strikeMonthlyIdr.toLocaleString('id-ID')}`
      : `$${(product.pricing.strikeMonthlyIdr / 16000).toFixed(2)}`
    : null;

  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex flex-col justify-between border ${borderRadius} overflow-hidden transition-all duration-300 cursor-pointer ${
        isLight
          ? 'bg-white border-slate-200/90 hover:border-ryusan-blue/40 hover:shadow-xl text-ryusan-dark'
          : 'bg-[#121316] border-[#22242A] hover:border-zinc-600 text-white'
      }`}
    >
      {/* Top Image Thumbnail Section (16:10 aspect ratio header) */}
      <div
        className={`relative aspect-[16/10] w-full overflow-hidden border-b ${
          isLight ? 'bg-slate-100 border-slate-200/70' : 'bg-[#0B0C0E] border-[#22242A]'
        }`}
      >
        <img
          src={product.image}
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
        />

        {/* Subtle bottom scrim */}
        <div
          className={`absolute inset-0 bg-gradient-to-t ${
            isLight
              ? 'from-slate-950/65 via-transparent to-black/20'
              : 'from-[#121316] via-transparent to-black/30'
          }`}
        />

        {/* Overlaid Rectangular Technical Badges on Thumbnail */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span
            className={`px-2.5 py-1 rounded-lg backdrop-blur-md text-[10px] font-mono font-bold uppercase tracking-wider ${
              isLight
                ? 'bg-white/95 text-ryusan-blue border border-white shadow-sm'
                : 'bg-[#0B0C0E]/90 border border-white/10 text-zinc-200'
            }`}
          >
            {product.categoryLabel}
          </span>

          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg backdrop-blur-md text-[11px] ${
              isLight
                ? 'bg-slate-900/85 text-white border border-white/15'
                : 'bg-[#0B0C0E]/90 border border-white/10 text-zinc-200'
            }`}
          >
            <span>{product.location.flag}</span>
            <span className="font-medium text-white">{product.location.city}</span>
            <span className="text-zinc-400">·</span>
            <span className="font-mono text-emerald-400 font-semibold">
              {product.location.pingMs}ms
            </span>
          </div>
        </div>

        {/* Bottom thumbnail tag */}
        <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5 text-[11px] font-mono text-white font-medium drop-shadow">
          <span>{product.stock > 0 ? `Tersedia ${product.stock} unit` : 'Stok Habis'}</span>
        </div>
      </div>

      {/* Card Content Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Product Title */}
          <h3
            className={`text-lg font-bold tracking-tight transition-colors ${
              isLight
                ? 'text-ryusan-dark group-hover:text-ryusan-blue'
                : 'text-white group-hover:text-emerald-400'
            }`}
          >
            {product.name}
          </h3>
          <p
            className={`mt-1 text-xs line-clamp-2 leading-relaxed ${
              isLight ? 'text-ryusan-gray' : 'text-zinc-400'
            }`}
          >
            {product.description}
          </p>

          {/* Structured Spec Grid */}
          <div className="grid grid-cols-2 gap-2 my-4">
            <div
              className={`p-2 rounded-xl border flex items-center gap-2 ${
                isLight
                  ? 'bg-[#f5f9fc] border-slate-200/80'
                  : 'bg-[#0B0C0E] border-[#22242A]'
              }`}
            >
              <Cpu
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <div className="min-w-0">
                <div
                  className={`text-[10px] font-mono uppercase ${
                    isLight ? 'text-slate-500' : 'text-zinc-500'
                  }`}
                >
                  CPU Core
                </div>
                <div
                  className={`text-xs font-semibold truncate ${
                    isLight ? 'text-ryusan-dark' : 'text-zinc-200'
                  }`}
                >
                  {product.specs.cpu.split('(')[0]}
                </div>
              </div>
            </div>

            <div
              className={`p-2 rounded-xl border flex items-center gap-2 ${
                isLight
                  ? 'bg-[#f5f9fc] border-slate-200/80'
                  : 'bg-[#0B0C0E] border-[#22242A]'
              }`}
            >
              <Server
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <div className="min-w-0">
                <div
                  className={`text-[10px] font-mono uppercase ${
                    isLight ? 'text-slate-500' : 'text-zinc-500'
                  }`}
                >
                  Memory RAM
                </div>
                <div
                  className={`text-xs font-semibold truncate ${
                    isLight ? 'text-ryusan-dark' : 'text-zinc-200'
                  }`}
                >
                  {product.specs.ram}
                </div>
              </div>
            </div>

            <div
              className={`p-2 rounded-xl border flex items-center gap-2 ${
                isLight
                  ? 'bg-[#f5f9fc] border-slate-200/80'
                  : 'bg-[#0B0C0E] border-[#22242A]'
              }`}
            >
              <HardDrive
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <div className="min-w-0">
                <div
                  className={`text-[10px] font-mono uppercase ${
                    isLight ? 'text-slate-500' : 'text-zinc-500'
                  }`}
                >
                  NVMe Disk
                </div>
                <div
                  className={`text-xs font-semibold truncate ${
                    isLight ? 'text-ryusan-dark' : 'text-zinc-200'
                  }`}
                >
                  {product.specs.storage}
                </div>
              </div>
            </div>

            <div
              className={`p-2 rounded-xl border flex items-center gap-2 ${
                isLight
                  ? 'bg-[#f5f9fc] border-slate-200/80'
                  : 'bg-[#0B0C0E] border-[#22242A]'
              }`}
            >
              <Network
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <div className="min-w-0">
                <div
                  className={`text-[10px] font-mono uppercase ${
                    isLight ? 'text-slate-500' : 'text-zinc-500'
                  }`}
                >
                  Port Uplink
                </div>
                <div
                  className={`text-xs font-semibold truncate ${
                    isLight ? 'text-ryusan-dark' : 'text-zinc-200'
                  }`}
                >
                  {product.specs.portSpeed}
                </div>
              </div>
            </div>
          </div>

          <div
            className={`flex items-center gap-2 text-[11px] pb-2 ${
              isLight ? 'text-slate-600' : 'text-zinc-400'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Instant Setup</span>
            <span className="text-slate-300 dark:text-zinc-600">·</span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Anti-DDoS Included</span>
          </div>
        </div>

        {/* Bottom Price & Optional Button */}
        <div
          className={`pt-4 border-t flex items-center justify-between gap-3 ${
            isLight ? 'border-slate-100' : 'border-[#22242A]'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-xl font-bold font-mono tabular-nums ${
                  isLight ? 'text-ryusan-blue' : 'text-white'
                }`}
              >
                {formattedPrice}
              </span>
              {strikePrice && (
                <span className="text-xs line-through text-slate-400 font-mono">
                  {strikePrice}
                </span>
              )}
            </div>
            <div className={`text-[11px] ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
              {product.pricing.isOneTime
                ? 'sekali bayar'
                : billingPeriod === 'yearly'
                ? '/ bulan (tahunan)'
                : '/ bulan'}
            </div>
          </div>

          {showOrderButton ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOrder(product);
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-xs transition-colors cursor-pointer ${
                isLight
                  ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white shadow-sm'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
              }`}
            >
              <span>Pesan</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div
              className={`text-right text-xs font-mono ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}
            >
              <div
                className={`font-semibold ${
                  isLight ? 'text-emerald-600' : 'text-emerald-400'
                }`}
              >
                Sisa {product.stock} unit
              </div>
              <div className="text-[11px] opacity-80">{product.soldCount} terjual</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
