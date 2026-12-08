import React from 'react';
import { Product } from '../../data/products';
import { ArrowUpRight, Cpu, Network, Server, ShieldCheck } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailBentoGridCard: React.FC<ThumbnailCardProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  borderRadius = 'rounded-3xl',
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
      className={`group relative flex flex-col justify-between border ${borderRadius} p-4 transition-all duration-300 hover:-translate-y-1 cursor-pointer ${
        isLight
          ? 'bg-white border-indigo-100 hover:border-indigo-400/60 hover:shadow-xl text-ryusan-dark'
          : 'bg-zinc-950/90 border-zinc-800 hover:border-violet-500/50 hover:shadow-[0_0_30px_rgba(139,92,246,0.15)] text-white'
      }`}
    >
      <div className="space-y-2.5">
        {/* Bento Tile 1: Top Image Thumbnail Tile */}
        <div
          className={`relative aspect-[16/9] w-full rounded-2xl overflow-hidden border ${
            isLight ? 'bg-indigo-50 border-indigo-100' : 'bg-zinc-900 border-zinc-800'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-108"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/30" />

          {/* Overlaid Badges */}
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
            <span
              className={`px-2.5 py-1 rounded-full backdrop-blur-md text-[10px] font-bold uppercase tracking-wider border ${
                isLight
                  ? 'bg-white/95 text-indigo-700 border-indigo-200 shadow-sm'
                  : 'bg-black/60 text-violet-300 border-violet-500/30'
              }`}
            >
              {product.categoryLabel}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-xs text-white border border-white/15 flex items-center gap-1 font-mono">
              <span>{product.location.flag}</span>
              <span>{product.location.city}</span>
              <span className="text-zinc-400">·</span>
              <span className="text-violet-300 font-semibold">{product.location.pingMs}ms</span>
            </span>
          </div>

          <div className="absolute bottom-2.5 left-3 text-sm font-bold text-white drop-shadow">
            {product.name}
          </div>
        </div>

        {/* Bento Tile 2 & 3: Hardware Row */}
        <div className="grid grid-cols-2 gap-2">
          {/* Tile 2: CPU */}
          <div
            className={`p-3 rounded-2xl border flex flex-col justify-between ${
              isLight
                ? 'bg-[#f5f8ff] border-indigo-100/80'
                : 'bg-zinc-900/90 border-zinc-800/90'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-[10px] uppercase font-semibold ${
                  isLight ? 'text-indigo-500' : 'text-zinc-500'
                }`}
              >
                Processor
              </span>
              <Cpu className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-600' : 'text-violet-400'}`} />
            </div>
            <div
              className={`text-xs font-bold truncate ${
                isLight ? 'text-ryusan-dark' : 'text-white'
              }`}
            >
              {product.specs.cpu.split('(')[0]}
            </div>
            <div
              className={`text-[10px] truncate mt-0.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}
            >
              High Performance
            </div>
          </div>

          {/* Tile 3: RAM & Storage */}
          <div
            className={`p-3 rounded-2xl border flex flex-col justify-between ${
              isLight
                ? 'bg-[#f5f8ff] border-indigo-100/80'
                : 'bg-zinc-900/90 border-zinc-800/90'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-[10px] uppercase font-semibold ${
                  isLight ? 'text-indigo-500' : 'text-zinc-500'
                }`}
              >
                RAM & NVMe
              </span>
              <Server
                className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-600' : 'text-violet-400'}`}
              />
            </div>
            <div
              className={`text-xs font-bold truncate ${
                isLight ? 'text-ryusan-dark' : 'text-white'
              }`}
            >
              {product.specs.ram}
            </div>
            <div
              className={`text-[10px] truncate mt-0.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}
            >
              {product.specs.storage}
            </div>
          </div>
        </div>

        {/* Bento Tile 4: Uplink & DDoS Strip */}
        <div
          className={`p-2.5 rounded-2xl border flex items-center justify-between text-xs px-3 ${
            isLight
              ? 'bg-slate-50 border-slate-200/80 text-slate-700'
              : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-300'
          }`}
        >
          <div className="flex items-center gap-1.5 truncate">
            <Network
              className={`w-3.5 h-3.5 shrink-0 ${
                isLight ? 'text-indigo-600' : 'text-zinc-400'
              }`}
            />
            <span className="truncate text-[11px] font-mono">{product.specs.portSpeed}</span>
          </div>
          <div
            className={`flex items-center gap-1 text-[11px] font-medium shrink-0 ${
              isLight ? 'text-emerald-600' : 'text-emerald-400'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Anti-DDoS Shield</span>
          </div>
        </div>
      </div>

      {/* Bento Bottom Tile: Pricing & Optional Order Action */}
      <div
        className={`mt-3 pt-3 border-t flex items-center justify-between ${
          isLight ? 'border-slate-100' : 'border-zinc-800/80'
        }`}
      >
        <div>
          <div
            className={`text-xl font-bold font-mono tabular-nums ${
              isLight ? 'text-indigo-700' : 'text-white'
            }`}
          >
            {formattedPrice}
          </div>
          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
            {product.pricing.isOneTime ? 'sekali bayar' : '/ bulan'}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer ${
              isLight
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'bg-violet-600 hover:bg-violet-500 text-white'
            }`}
          >
            <span>Pesan Paket</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="text-right text-xs font-mono">
            <div
              className={`font-semibold ${
                isLight ? 'text-indigo-600' : 'text-violet-400'
              }`}
            >
              Sisa {product.stock} unit
            </div>
            <div className="text-[10px] text-slate-400">{product.soldCount} terjual</div>
          </div>
        )}
      </div>
    </div>
  );
};
