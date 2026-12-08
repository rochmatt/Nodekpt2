import React from 'react';
import { Product } from '../../../data/products';
import { ArrowUpRight, Cpu, Server, HardDrive } from 'lucide-react';

interface MobileCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const MobileSwipeCard: React.FC<MobileCardProps> = ({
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
      ? `Rp ${Math.round(price).toLocaleString('id-ID')}`
      : `$${(price / 16000).toFixed(2)}`;

  return (
    <div
      onClick={() => onOrder(product)}
      className={`w-[260px] shrink-0 snap-start border rounded-3xl p-4 flex flex-col justify-between cursor-pointer touch-manipulation transition-all ${
        isLight
          ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-md hover:border-ryusan-blue/50'
          : 'bg-[#0f2341] border-white/10 text-white shadow-lg hover:border-cyan-400/40'
      }`}
    >
      <div>
        {/* Thumbnail Photo Header */}
        <div
          className={`relative aspect-[4/3] w-full rounded-2xl overflow-hidden mb-3 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a1628] border-white/10'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a1628]/90 via-transparent to-black/30" />

          {/* Badges on image */}
          <div className="absolute top-2 left-2 right-2 flex items-center justify-between">
            <span className="px-2 py-0.5 rounded-full bg-ryusan-blue text-[10px] font-bold text-white uppercase tracking-wider">
              {product.categoryLabel}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[11px] text-white font-mono">
              {product.location.flag} {product.location.code}
            </span>
          </div>

          <div className="absolute bottom-2 left-2 text-[10px] font-mono text-emerald-300 font-bold bg-black/70 px-2 py-0.5 rounded backdrop-blur-md">
            Ping: {product.location.pingMs}ms
          </div>
        </div>

        {/* Title */}
        <h3 className="text-sm font-extrabold tracking-tight leading-snug line-clamp-1">
          {product.name}
        </h3>

        {/* Bullet Specs */}
        <div
          className={`space-y-1.5 my-2.5 text-[11px] font-mono ${
            isLight ? 'text-ryusan-gray' : 'text-slate-300'
          }`}
        >
          <div className="flex items-center gap-1.5 truncate">
            <Cpu className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
            <span className="truncate font-semibold">{product.specs.cpu.split('(')[0]}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Server className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
            <span className="truncate">{product.specs.ram}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <HardDrive className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
            <span className="truncate">{product.specs.storage}</span>
          </div>
        </div>
      </div>

      {/* Pricing & Optional Button */}
      <div
        className={`pt-2.5 border-t ${
          isLight ? 'border-slate-200/80' : 'border-white/10'
        }`}
      >
        <div className="flex items-baseline justify-between">
          <div className="text-base font-extrabold font-mono text-ryusan-blue tabular-nums">
            {formattedPrice}{' '}
            <span
              className={`text-[10px] font-normal ${
                isLight ? 'text-ryusan-gray' : 'text-slate-400'
              }`}
            >
              {product.pricing.isOneTime ? 'sekali' : '/bln'}
            </span>
          </div>
          {!showOrderButton && (
            <span
              className={`text-[10px] font-mono font-bold ${
                isLight ? 'text-emerald-600' : 'text-emerald-400'
              }`}
            >
              Sisa {product.stock}
            </span>
          )}
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className="mt-2 w-full min-h-[40px] py-2 px-3 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow active:scale-95 transition-transform cursor-pointer"
          >
            <span>Pesan Unit</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
