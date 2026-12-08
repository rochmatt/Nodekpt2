import React from 'react';
import { ArrowUpRight, Server, Shield, Globe } from 'lucide-react';
import { Product } from '../../data/products';

interface StyleProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const Style2ImmersiveBackdrop: React.FC<StyleProps> = ({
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

  const categoryGradients: Record<string, string> = {
    vps: isLight
      ? 'from-[#0052ab]/95 via-[#0a1628]/75 to-transparent'
      : 'from-emerald-950/95 via-emerald-950/70 to-emerald-900/30',
    proxy: isLight
      ? 'from-[#0f2341]/95 via-[#0064d2]/70 to-transparent'
      : 'from-sky-950/95 via-slate-950/75 to-blue-900/30',
    baremetal: isLight
      ? 'from-[#0a1628]/95 via-[#1e3a8a]/75 to-transparent'
      : 'from-stone-950/95 via-amber-950/75 to-stone-900/30',
    gpu: isLight
      ? 'from-indigo-950/95 via-blue-950/75 to-transparent'
      : 'from-violet-950/95 via-zinc-950/80 to-purple-900/30',
  };

  const gradientOverlay = categoryGradients[product.category] || categoryGradients.vps;

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative overflow-hidden ${borderRadius} border flex flex-col justify-between min-h-[440px] p-6 transition-all duration-300 hover:shadow-2xl cursor-pointer ${
        isLight
          ? 'border-blue-200/80 shadow-lg hover:border-ryusan-blue'
          : 'border-white/10 hover:border-white/20'
      }`}
    >
      {/* Background Image with Hover Scale */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <img
          src={product.image}
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-108"
        />
        {/* Measured Gradient Scrim for 100% WCAG contrast */}
        <div className={`absolute inset-0 bg-gradient-to-t ${gradientOverlay}`} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
      </div>

      {/* Top Badges */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur-md border text-xs font-semibold shadow-sm ${
            isLight
              ? 'bg-white/95 text-ryusan-dark border-white'
              : 'bg-black/40 border-white/15 text-white'
          }`}
        >
          {product.category === 'vps' && <Server className="w-3.5 h-3.5 text-ryusan-blue" />}
          {product.category === 'proxy' && <Globe className="w-3.5 h-3.5 text-sky-500" />}
          {product.category === 'baremetal' && <Server className="w-3.5 h-3.5 text-amber-500" />}
          {product.category === 'gpu' && <Shield className="w-3.5 h-3.5 text-violet-500" />}
          <span>{product.categoryLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-xs text-white font-medium">
            <span>{product.location.flag}</span>
            <span className="mx-1 text-white/50">|</span>
            <span>{product.location.city}</span>
          </div>
        </div>
      </div>

      {/* Middle Specs & Title */}
      <div className="relative z-10 my-auto py-8">
        <h3 className="text-2xl font-bold text-white tracking-tight leading-snug drop-shadow-sm">
          {product.name}
        </h3>
        <p className="mt-2 text-sm text-white/90 font-medium">
          {product.specs.portSpeed} · {product.specs.bandwidth}
        </p>
        <p className="mt-1 text-xs text-white/80">
          {product.specs.ram} · {product.specs.storage}
        </p>

        {/* Short bullet highlight */}
        <div className="mt-3 inline-flex items-center gap-2 text-xs text-cyan-200 font-mono bg-white/10 backdrop-blur-sm px-3 py-1 rounded-lg border border-white/15">
          <span>{product.specs.cpu}</span>
        </div>
      </div>

      {/* Bottom Light/Dark Adaptive Glass Footer Dock */}
      <div
        className={`relative z-10 p-4 rounded-2xl backdrop-blur-md border transition-colors ${
          isLight
            ? 'bg-white/95 border-white text-ryusan-dark shadow-lg'
            : 'bg-black/45 border-white/15 text-white'
        }`}
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-1">
              <span
                className={`text-2xl font-bold font-mono tracking-tight tabular-nums ${
                  isLight ? 'text-ryusan-blue' : 'text-white'
                }`}
              >
                {formattedPrice}
              </span>
            </div>
            <div
              className={`text-xs font-medium mt-0.5 ${
                isLight ? 'text-ryusan-gray' : 'text-zinc-300/90'
              }`}
            >
              {product.pricing.isOneTime
                ? 'sekali bayar'
                : billingPeriod === 'yearly'
                ? '/ bulan (tahunan)'
                : '/ bulan'}
            </div>
          </div>

          {showOrderButton && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOrder(product);
              }}
              className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-xs transition-all duration-200 shadow-md hover:scale-105 active:scale-95 shrink-0 cursor-pointer ${
                isLight
                  ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white'
                  : 'bg-amber-50 hover:bg-white text-zinc-900'
              }`}
            >
              <span>Pesan</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Footer Availability Status */}
        <div
          className={`mt-2.5 flex items-center justify-between text-xs pt-2 border-t ${
            isLight
              ? 'border-slate-200/80 text-slate-600'
              : 'border-white/10 text-zinc-300/80'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span
              className={`font-semibold ${
                isLight ? 'text-emerald-600' : 'text-emerald-300'
              }`}
            >
              Tersedia
            </span>
            <span>·</span>
            <span>Sisa {product.stock} unit</span>
          </div>
          <div>{product.soldCount} terjual</div>
        </div>
      </div>
    </div>
  );
};
