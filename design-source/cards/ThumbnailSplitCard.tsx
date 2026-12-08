import React from 'react';
import { Product } from '../../data/products';
import { ArrowUpRight, Cpu, HardDrive, Network, Server } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailSplitCard: React.FC<ThumbnailCardProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  borderRadius = 'rounded-2xl',
  showOrderButton = true,
  variant = 'light',
}) => {
  const price =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(price).toLocaleString('id-ID')}`
      : `$${(price / 16000).toFixed(2)}`;

  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex flex-col md:flex-row border ${borderRadius} overflow-hidden transition-all duration-300 hover:shadow-xl cursor-pointer ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue/50 text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-800 hover:border-sky-500/50 text-white'
      }`}
    >
      {/* Left Thumbnail Container (Fixed width on desktop) */}
      <div
        className={`relative md:w-56 shrink-0 aspect-[16/10] md:aspect-auto overflow-hidden ${
          isLight ? 'bg-slate-100' : 'bg-zinc-950'
        }`}
      >
        <img
          src={product.image}
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-108"
        />
        <div
          className={`absolute inset-0 ${
            isLight
              ? 'bg-gradient-to-t from-slate-950/60 via-transparent to-black/20'
              : 'bg-gradient-to-t md:bg-gradient-to-r from-zinc-900 via-transparent to-black/30'
          }`}
        />

        {/* Overlay Badge on Thumbnail */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
          <span className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-md border border-white/10 text-[10px] font-bold text-sky-300 uppercase tracking-wider">
            {product.categoryLabel}
          </span>
          <span className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-md border border-white/10 text-[11px] text-white">
            {product.location.flag} {product.location.city}
          </span>
        </div>

        <div className="absolute bottom-2.5 left-3 text-[10px] font-mono text-white/95 bg-black/65 px-2 py-0.5 rounded backdrop-blur-sm">
          Ping: {product.location.pingMs}ms
        </div>
      </div>

      {/* Right Content & Specs Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3
              className={`text-lg font-bold tracking-tight transition-colors ${
                isLight
                  ? 'text-ryusan-dark group-hover:text-ryusan-blue'
                  : 'text-white group-hover:text-sky-400'
              }`}
            >
              {product.name}
            </h3>
            <span
              className={`text-[11px] font-mono ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}
            >
              Sisa {product.stock} unit
            </span>
          </div>

          <p
            className={`text-xs line-clamp-1 mb-3 ${
              isLight ? 'text-ryusan-gray' : 'text-zinc-400'
            }`}
          >
            {product.description}
          </p>

          {/* Inline Specs Row */}
          <div
            className={`grid grid-cols-2 sm:grid-cols-4 gap-2 py-2.5 px-3 rounded-xl border text-xs ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
                : 'bg-zinc-950/80 border-zinc-800/80 text-zinc-300'
            }`}
          >
            <div className="flex items-center gap-1.5 truncate">
              <Cpu
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <span className="font-semibold truncate">{product.specs.cpu.split('(')[0]}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <Server
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <span className="font-semibold truncate">{product.specs.ram}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <HardDrive
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <span className="font-semibold truncate">{product.specs.storage}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <Network
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight ? 'text-ryusan-blue' : 'text-zinc-400'
                }`}
              />
              <span className="font-semibold truncate">{product.specs.portSpeed}</span>
            </div>
          </div>
        </div>

        {/* Bottom Price & Optional Button */}
        <div
          className={`pt-3.5 mt-3 border-t flex items-center justify-between gap-3 ${
            isLight ? 'border-slate-100' : 'border-zinc-800'
          }`}
        >
          <div className="flex items-baseline gap-2">
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                isLight ? 'text-ryusan-blue' : 'text-white'
              }`}
            >
              {formattedPrice}
            </span>
            <span className={`text-xs ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
              {product.pricing.isOneTime ? 'sekali bayar' : '/ bulan'}
            </span>
          </div>

          {showOrderButton ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOrder(product);
              }}
              className={`flex items-center gap-1.5 px-5 py-2 rounded-xl font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer ${
                isLight
                  ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white'
                  : 'bg-sky-500 hover:bg-sky-400 text-zinc-950'
              }`}
            >
              <span>Pesan Unit Ini</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
              {product.soldCount} terjual · Instant Setup
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
