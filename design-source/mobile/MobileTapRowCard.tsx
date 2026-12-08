import React from 'react';
import { Product } from '../../../data/products';
import { ArrowUpRight } from 'lucide-react';

interface MobileCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const MobileTapRowCard: React.FC<MobileCardProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  showOrderButton = true,
  variant = 'light',
}) => {
  const isLight = variant === 'light';
  const price =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(price / 1000).toLocaleString('id-ID')}rb`
      : `$${(price / 16000).toFixed(1)}`;

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex items-center gap-3.5 p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer active:scale-[0.99] touch-manipulation min-h-[84px] ${
        isLight
          ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-sm hover:border-ryusan-blue/50'
          : 'bg-[#0f2341] border-white/10 text-white shadow-md hover:border-cyan-400/40'
      }`}
    >
      {/* Left Thumbnail (76x76px) */}
      <div
        className={`relative w-18 h-18 sm:w-20 sm:h-20 shrink-0 rounded-xl overflow-hidden border ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a1628] border-white/10'
        }`}
      >
        <img
          src={product.image}
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center group-hover:scale-108 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />

        {/* Tiny Flag Badge */}
        <div className="absolute bottom-1 left-1.5 flex items-center gap-1 text-[10px] text-white font-mono bg-black/65 px-1.5 py-0.2 rounded backdrop-blur-sm">
          <span>{product.location.flag}</span>
          <span>{product.location.code}</span>
        </div>
      </div>

      {/* Middle Specs & Details */}
      <div className="flex-1 min-w-0 pr-1">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-ryusan-blue uppercase tracking-wider mb-0.5">
          <span>{product.categoryLabel}</span>
          <span className="opacity-40">·</span>
          <span
            className={`font-mono font-semibold ${
              isLight ? 'text-emerald-600' : 'text-emerald-400'
            }`}
          >
            {product.location.pingMs}ms
          </span>
        </div>

        <h3 className="text-sm font-extrabold tracking-tight truncate leading-tight">
          {product.name}
        </h3>

        {/* 1-Line Specs summary */}
        <div
          className={`flex items-center gap-1 text-[11px] mt-1 truncate font-mono ${
            isLight ? 'text-ryusan-gray' : 'text-slate-300'
          }`}
        >
          <span className="font-bold truncate">
            {product.specs.cpu.split(' ')[0]} {product.specs.cpu.split(' ')[1]}
          </span>
          <span className="opacity-40">/</span>
          <span className="truncate">{product.specs.ram}</span>
          <span className="opacity-40">/</span>
          <span className="truncate">{product.specs.storage.split(' ')[0]}</span>
        </div>

        {/* Stock tag */}
        <div
          className={`flex items-center gap-2 mt-1 text-[10px] ${
            isLight ? 'text-ryusan-gray' : 'text-slate-400'
          }`}
        >
          <span
            className={`font-bold ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}
          >
            Sisa {product.stock} unit
          </span>
          <span className="opacity-40">·</span>
          <span>{product.soldCount} terjual</span>
        </div>
      </div>

      {/* Right Price & Optional Order Trigger */}
      <div
        className={`shrink-0 flex flex-col items-end justify-center pl-2.5 border-l ${
          isLight ? 'border-slate-200/80' : 'border-white/10'
        }`}
      >
        <div className="text-sm font-extrabold font-mono text-ryusan-blue tracking-tight tabular-nums">
          {formattedPrice}
        </div>
        <div className={`text-[9px] ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
          {product.pricing.isOneTime ? 'sekali' : '/bln'}
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className="mt-1.5 min-h-[30px] min-w-[30px] px-2.5 py-1 rounded-lg bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-xs flex items-center gap-1 shadow active:scale-95 transition-transform cursor-pointer"
          >
            <span>Pesan</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};
