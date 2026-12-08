import React from 'react';
import { Product } from '../../data/products';
import { ArrowUpRight, Cpu, HardDrive, Network, Server, Eye } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailFloatingCard: React.FC<ThumbnailCardProps> = ({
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
      className={`group relative flex flex-col justify-between border ${borderRadius} p-5 transition-all duration-300 hover:-translate-y-1 cursor-pointer ${
        isLight
          ? 'bg-white border-amber-200/80 hover:border-amber-500 hover:shadow-xl text-ryusan-dark'
          : 'bg-zinc-900/90 border-zinc-800 hover:border-amber-500/50 hover:shadow-xl text-white'
      }`}
    >
      <div>
        {/* Top Header */}
        <div
          className={`flex items-center justify-between pb-3 mb-3 border-b ${
            isLight ? 'border-slate-100' : 'border-zinc-800/80'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                isLight
                  ? 'text-amber-700 bg-amber-50 border-amber-200'
                  : 'text-amber-400 bg-amber-950/60 border-amber-800/40'
              }`}
            >
              {product.categoryLabel}
            </span>
            <span className={`text-xs ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
              {product.location.flag} {product.location.city}
            </span>
          </div>
          <span className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
            {product.location.pingMs}ms ping
          </span>
        </div>

        {/* Inset Floating Hardware Thumbnail Window */}
        <div
          className={`relative rounded-xl overflow-hidden aspect-[16/9] border mb-4 shadow-inner ${
            isLight ? 'border-slate-200 bg-slate-100' : 'border-zinc-700/60 bg-zinc-950'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />

          {/* Quick Hardware Tag */}
          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] text-white">
            <span className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-md border border-white/10 font-mono">
              {product.specs.datacenter || 'Enterprise Tier-3 DC'}
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/90 text-slate-950 flex items-center gap-1 font-bold">
              <Eye className="w-3 h-3" />
              Real Foto
            </span>
          </div>
        </div>

        {/* Title */}
        <h3
          className={`text-lg font-bold tracking-tight leading-snug transition-colors ${
            isLight
              ? 'text-ryusan-dark group-hover:text-amber-600'
              : 'text-white group-hover:text-amber-400'
          }`}
        >
          {product.name}
        </h3>
        <p className={`mt-1 text-xs line-clamp-2 ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
          {product.description}
        </p>

        {/* Compact Spec Grid */}
        <div className="grid grid-cols-2 gap-2 my-3.5 text-xs">
          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight
                ? 'bg-amber-50/50 border-amber-200/60 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-semibold truncate">{product.specs.cpu.split('(')[0]}</span>
          </div>
          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight
                ? 'bg-amber-50/50 border-amber-200/60 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-200'
            }`}
          >
            <Server className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-semibold truncate">{product.specs.ram}</span>
          </div>
          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight
                ? 'bg-amber-50/50 border-amber-200/60 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-200'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-semibold truncate">{product.specs.storage}</span>
          </div>
          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight
                ? 'bg-amber-50/50 border-amber-200/60 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-200'
            }`}
          >
            <Network className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-semibold truncate">{product.specs.portSpeed}</span>
          </div>
        </div>
      </div>

      {/* Pricing & Optional CTA */}
      <div
        className={`pt-3.5 mt-1 border-t flex items-center justify-between ${
          isLight ? 'border-slate-100' : 'border-zinc-800/80'
        }`}
      >
        <div>
          <div
            className={`text-xl font-bold font-mono tabular-nums ${
              isLight ? 'text-ryusan-dark' : 'text-white'
            }`}
          >
            {formattedPrice}
          </div>
          <div className={`text-[11px] ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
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
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <span>Pesan</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="text-right text-xs font-mono">
            <div className={`font-semibold ${isLight ? 'text-amber-600' : 'text-amber-400'}`}>
              Sisa {product.stock} unit
            </div>
            <div className="text-[11px] text-slate-400">{product.soldCount} terjual</div>
          </div>
        )}
      </div>
    </div>
  );
};
