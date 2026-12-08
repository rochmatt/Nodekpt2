import React from 'react';
import { Cpu, HardDrive, Network, ShieldCheck, Zap, ArrowUpRight, Server } from 'lucide-react';
import { Product } from '../../data/products';

interface StyleProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  accentColor?: string;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const Style1CyberSlate: React.FC<StyleProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  accentColor = 'emerald',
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

  const strikePrice = product.pricing.strikeMonthlyIdr
    ? currency === 'IDR'
      ? `Rp ${product.pricing.strikeMonthlyIdr.toLocaleString('id-ID')}`
      : `$${(product.pricing.strikeMonthlyIdr / 16000).toFixed(2)}`
    : null;

  const isLight = variant === 'light';

  const accentStyles: Record<
    string,
    { border: string; glow: string; button: string; tagDark: string; tagLight: string }
  > = {
    emerald: {
      border: isLight ? 'hover:border-ryusan-blue/50' : 'hover:border-emerald-500/50',
      glow: isLight ? 'hover:shadow-xl' : 'hover:shadow-[0_0_30px_rgba(16,185,129,0.12)]',
      button: isLight
        ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-semibold'
        : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold',
      tagDark: 'text-emerald-400 bg-emerald-950/60 border-emerald-800/40',
      tagLight: 'text-ryusan-blue bg-ryusan-blue/10 border-ryusan-blue/20',
    },
    cyan: {
      border: 'hover:border-cyan-500/50',
      glow: isLight ? 'hover:shadow-xl' : 'hover:shadow-[0_0_30px_rgba(6,182,212,0.12)]',
      button: 'bg-cyan-600 hover:bg-cyan-500 text-white font-semibold',
      tagDark: 'text-cyan-400 bg-cyan-950/60 border-cyan-800/40',
      tagLight: 'text-cyan-700 bg-cyan-50 border-cyan-200',
    },
    blue: {
      border: 'hover:border-blue-500/50',
      glow: isLight ? 'hover:shadow-xl' : 'hover:shadow-[0_0_30px_rgba(59,130,246,0.12)]',
      button: 'bg-blue-600 hover:bg-blue-500 text-white font-semibold',
      tagDark: 'text-blue-400 bg-blue-950/60 border-blue-800/40',
      tagLight: 'text-blue-700 bg-blue-50 border-blue-200',
    },
    amber: {
      border: 'hover:border-amber-500/50',
      glow: isLight ? 'hover:shadow-xl' : 'hover:shadow-[0_0_30px_rgba(245,158,11,0.12)]',
      button: 'bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold',
      tagDark: 'text-amber-400 bg-amber-950/60 border-amber-800/40',
      tagLight: 'text-amber-700 bg-amber-50 border-amber-200',
    },
  };

  const theme = accentStyles[accentColor] || accentStyles.emerald;

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex flex-col justify-between border ${borderRadius} p-6 transition-all duration-300 ${theme.border} ${theme.glow} hover:-translate-y-1 cursor-pointer ${
        isLight
          ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-sm'
          : 'bg-zinc-900/90 border-zinc-800/80 text-white backdrop-blur-md'
      }`}
    >
      {/* Top Meta Header */}
      <div>
        <div
          className={`flex items-center justify-between gap-2 pb-4 mb-4 border-b ${
            isLight ? 'border-slate-100' : 'border-zinc-800/60'
          }`}
        >
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`px-2.5 py-1 rounded-md border font-semibold uppercase tracking-wider ${
                isLight ? theme.tagLight : theme.tagDark
              }`}
            >
              {product.categoryLabel}
            </span>
            {product.popular && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                  isLight
                    ? 'text-orange-700 bg-orange-50 border-orange-200'
                    : 'text-amber-300 bg-amber-950/40 border-amber-800/40'
                }`}
              >
                Terlaris
              </span>
            )}
          </div>

          <div
            className={`flex items-center gap-1.5 text-xs ${
              isLight ? 'text-slate-600' : 'text-zinc-400'
            }`}
          >
            <span>{product.location.flag}</span>
            <span className={`font-medium ${isLight ? 'text-ryusan-dark' : 'text-zinc-300'}`}>
              {product.location.city}
            </span>
            <span>·</span>
            <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              {product.location.pingMs}ms
            </span>
          </div>
        </div>

        {/* Product Title */}
        <h3
          className={`text-xl font-bold tracking-tight transition-colors ${
            isLight
              ? 'text-ryusan-dark group-hover:text-ryusan-blue'
              : 'text-white group-hover:text-zinc-100'
          }`}
        >
          {product.name}
        </h3>
        <p
          className={`mt-1.5 text-xs leading-relaxed line-clamp-2 ${
            isLight ? 'text-ryusan-gray' : 'text-zinc-400'
          }`}
        >
          {product.description}
        </p>

        {/* Hardware & Spec Grid */}
        <div className="grid grid-cols-2 gap-2.5 my-5">
          <div
            className={`flex items-center gap-2 p-2.5 rounded-xl border ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200/80'
                : 'bg-zinc-950/60 border-zinc-800/50'
            }`}
          >
            <Cpu
              className={`w-4 h-4 shrink-0 ${
                isLight ? 'text-ryusan-blue' : 'text-zinc-400'
              }`}
            />
            <div className="min-w-0">
              <div
                className={`text-[10px] uppercase tracking-wider ${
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
            className={`flex items-center gap-2 p-2.5 rounded-xl border ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200/80'
                : 'bg-zinc-950/60 border-zinc-800/50'
            }`}
          >
            <Server
              className={`w-4 h-4 shrink-0 ${
                isLight ? 'text-ryusan-blue' : 'text-zinc-400'
              }`}
            />
            <div className="min-w-0">
              <div
                className={`text-[10px] uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-zinc-500'
                }`}
              >
                Memory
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
            className={`flex items-center gap-2 p-2.5 rounded-xl border ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200/80'
                : 'bg-zinc-950/60 border-zinc-800/50'
            }`}
          >
            <HardDrive
              className={`w-4 h-4 shrink-0 ${
                isLight ? 'text-ryusan-blue' : 'text-zinc-400'
              }`}
            />
            <div className="min-w-0">
              <div
                className={`text-[10px] uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-zinc-500'
                }`}
              >
                Storage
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
            className={`flex items-center gap-2 p-2.5 rounded-xl border ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200/80'
                : 'bg-zinc-950/60 border-zinc-800/50'
            }`}
          >
            <Network
              className={`w-4 h-4 shrink-0 ${
                isLight ? 'text-ryusan-blue' : 'text-zinc-400'
              }`}
            />
            <div className="min-w-0">
              <div
                className={`text-[10px] uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-zinc-500'
                }`}
              >
                Network Port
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

        {/* Extra Feature Footnotes */}
        <div
          className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-1 pb-3 ${
            isLight ? 'text-slate-600' : 'text-zinc-400'
          }`}
        >
          <span className="flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            Instant Deploy &lt; 60 dtk
          </span>
          <span className="opacity-40">|</span>
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Anti-DDoS Protection
          </span>
        </div>
      </div>

      {/* Pricing & Optional CTA */}
      <div
        className={`pt-4 border-t ${isLight ? 'border-slate-100' : 'border-zinc-800/60'}`}
      >
        <div className={`flex items-baseline justify-between ${showOrderButton ? 'mb-3' : ''}`}>
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-2xl font-bold font-mono tracking-tight tabular-nums ${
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
            <span className={`text-[11px] ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
              {product.pricing.isOneTime
                ? 'sekali bayar'
                : billingPeriod === 'yearly'
                ? '/ bulan (ditagih tahunan)'
                : '/ bulan'}
            </span>
          </div>

          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${
                isLight ? 'text-emerald-600' : 'text-zinc-300'
              }`}
            >
              {product.stock > 0 ? `Sisa ${product.stock} unit` : 'Habis'}
            </span>
            <div className="text-[10px] text-slate-400">{product.soldCount} terjual</div>
          </div>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm transition-all duration-200 shadow-md ${theme.button} cursor-pointer`}
          >
            <span>Konfigurasi & Pesan</span>
            <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        )}
      </div>
    </div>
  );
};
