import React from 'react';
import { Product } from '../../data/products';
import { ArrowUpRight, Check, ShieldCheck } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailCleanEnterpriseCard: React.FC<ThumbnailCardProps> = ({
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
      className={`group relative flex flex-col justify-between border ${borderRadius} p-6 transition-all duration-300 hover:-translate-y-1 cursor-pointer ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue hover:shadow-xl text-ryusan-dark'
          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-500 hover:shadow-2xl text-white'
      }`}
    >
      <div>
        {/* Top Minimalist Header */}
        <div
          className={`flex items-center justify-between pb-3.5 mb-4 border-b ${
            isLight ? 'border-slate-100' : 'border-zinc-800/80'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded border ${
                isLight
                  ? 'bg-ryusan-light text-ryusan-blue border-blue-200/70'
                  : 'text-zinc-300 bg-zinc-900 border-zinc-700'
              }`}
            >
              {product.categoryLabel}
            </span>
            <span className={`text-xs ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
              {product.location.flag} {product.location.city}
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 text-xs font-mono font-semibold ${
              isLight ? 'text-emerald-600' : 'text-emerald-400'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>99.98% SLA</span>
          </div>
        </div>

        {/* Crisp Studio Thumbnail with subtle rim */}
        <div
          className={`relative aspect-[16/9] w-full rounded-xl overflow-hidden mb-4 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-zinc-900 border-zinc-800'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
          <div className="absolute bottom-2.5 left-3 text-xs text-white font-medium drop-shadow">
            Data Center: {product.specs.datacenter || 'Enterprise Tier-3'}
          </div>
        </div>

        {/* Product Title */}
        <h3
          className={`text-xl font-bold tracking-tight leading-snug ${
            isLight ? 'text-ryusan-dark' : 'text-white'
          }`}
        >
          {product.name}
        </h3>
        <p
          className={`mt-1 text-xs leading-relaxed ${
            isLight ? 'text-ryusan-gray' : 'text-zinc-400'
          }`}
        >
          {product.description}
        </p>

        {/* Tabular Clean Spec Lines */}
        <div
          className={`mt-4 space-y-2 border-t border-b py-3 text-xs ${
            isLight ? 'border-slate-100' : 'border-zinc-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-500'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Komputasi CPU
            </span>
            <span
              className={`font-semibold font-mono ${
                isLight ? 'text-ryusan-dark' : 'text-white'
              }`}
            >
              {product.specs.cpu}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-500'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Kapasitas Memori
            </span>
            <span
              className={`font-semibold font-mono ${
                isLight ? 'text-ryusan-dark' : 'text-white'
              }`}
            >
              {product.specs.ram}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-500'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              NVMe Solid State
            </span>
            <span
              className={`font-semibold font-mono ${
                isLight ? 'text-ryusan-dark' : 'text-white'
              }`}
            >
              {product.specs.storage}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-500'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Bandwidth Port
            </span>
            <span
              className={`font-semibold font-mono ${
                isLight ? 'text-ryusan-dark' : 'text-white'
              }`}
            >
              {product.specs.portSpeed}
            </span>
          </div>
        </div>
      </div>

      {/* Pricing & Optional Executive Action Button */}
      <div className="pt-4 mt-2 flex items-center justify-between">
        <div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${
              isLight ? 'text-ryusan-blue' : 'text-white'
            }`}
          >
            {formattedPrice}
          </div>
          <div className={`text-[11px] ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
            {product.pricing.isOneTime
              ? 'biaya sekali bayar'
              : billingPeriod === 'yearly'
              ? 'per bulan (tahunan)'
              : 'per bulan'}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer ${
              isLight
                ? 'bg-ryusan-dark hover:bg-ryusan-blue text-white'
                : 'bg-white hover:bg-zinc-200 text-zinc-950'
            }`}
          >
            <span>Pesan Layanan</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="text-right text-xs font-mono">
            <div className={`font-semibold ${isLight ? 'text-ryusan-dark' : 'text-zinc-200'}`}>
              Ready {product.stock} Unit
            </div>
            <div className="text-[11px] text-slate-400">Setup Instan</div>
          </div>
        )}
      </div>
    </div>
  );
};
