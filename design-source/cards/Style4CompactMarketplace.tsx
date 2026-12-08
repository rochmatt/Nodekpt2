import React, { useState } from 'react';
import { ShoppingCart, Flame, ChevronDown, ChevronUp } from 'lucide-react';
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

export const Style4CompactMarketplace: React.FC<StyleProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  borderRadius = 'rounded-2xl',
  showOrderButton = true,
  variant = 'light',
}) => {
  const [expanded, setExpanded] = useState(false);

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

  const stockRatio = Math.min(100, Math.max(15, (product.stock / 10) * 100));
  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`relative flex flex-col justify-between border ${borderRadius} p-5 transition-all duration-200 hover:shadow-lg cursor-pointer ${
        isLight
          ? 'bg-white border-orange-200/80 hover:border-ryusan-orange text-ryusan-dark'
          : 'bg-zinc-900/95 border-zinc-800 hover:border-amber-500/50 text-white'
      }`}
    >
      {/* Top Scarcity Bar */}
      <div>
        <div
          className={`flex items-center justify-between gap-2 pb-3 mb-3 border-b ${
            isLight ? 'border-slate-100' : 'border-zinc-800/80'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-xs font-semibold ${
              isLight ? 'text-ryusan-orange' : 'text-amber-400'
            }`}
          >
            <Flame className="w-4 h-4 fill-amber-400/20" />
            <span>Fast Provisioning</span>
          </div>

          <div
            className={`text-xs flex items-center gap-1 font-mono ${
              isLight ? 'text-slate-600' : 'text-zinc-400'
            }`}
          >
            <span>{product.location.flag}</span>
            <span>{product.location.code}</span>
          </div>
        </div>

        {/* Title & Category */}
        <div
          className={`text-[11px] font-semibold uppercase tracking-wider mb-1 ${
            isLight ? 'text-ryusan-blue' : 'text-amber-400/90'
          }`}
        >
          {product.categoryLabel}
        </div>
        <h3
          className={`text-lg font-bold tracking-tight leading-snug ${
            isLight ? 'text-ryusan-dark' : 'text-white'
          }`}
        >
          {product.name}
        </h3>

        {/* Quick Spec Pills */}
        <div className="flex flex-wrap gap-1.5 my-3">
          <span
            className={`text-xs font-mono px-2.5 py-0.5 rounded-lg border font-medium ${
              isLight
                ? 'bg-[#f5f9fc] text-ryusan-dark border-slate-200'
                : 'bg-zinc-800 text-zinc-200 border-zinc-700/60'
            }`}
          >
            {product.specs.cpu.split(' ')[0]} {product.specs.cpu.split(' ')[1]}
          </span>
          <span
            className={`text-xs font-mono px-2.5 py-0.5 rounded-lg border font-medium ${
              isLight
                ? 'bg-[#f5f9fc] text-ryusan-dark border-slate-200'
                : 'bg-zinc-800 text-zinc-200 border-zinc-700/60'
            }`}
          >
            {product.specs.ram}
          </span>
          <span
            className={`text-xs font-mono px-2.5 py-0.5 rounded-lg border font-medium ${
              isLight
                ? 'bg-[#f5f9fc] text-ryusan-dark border-slate-200'
                : 'bg-zinc-800 text-zinc-200 border-zinc-700/60'
            }`}
          >
            {product.specs.storage.split(' ')[0]} {product.specs.storage.split(' ')[1]}
          </span>
        </div>

        {/* Real-time Stock Urgency Bar */}
        <div
          className={`p-2.5 rounded-xl border my-3 ${
            isLight
              ? 'bg-orange-50/50 border-orange-200/70'
              : 'bg-zinc-950/80 border-zinc-800/80'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className={isLight ? 'text-slate-600' : 'text-zinc-400'}>
              Status Ketersediaan
            </span>
            <span
              className={`font-semibold ${
                isLight ? 'text-ryusan-orange' : 'text-amber-400'
              }`}
            >
              Sisa {product.stock} Unit
            </span>
          </div>
          <div
            className={`w-full h-1.5 rounded-full overflow-hidden ${
              isLight ? 'bg-orange-100' : 'bg-zinc-800'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-ryusan-orange to-emerald-500 transition-all duration-500"
              style={{ width: `${stockRatio}%` }}
            />
          </div>
        </div>

        {/* Expandable Spec Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
          className={`flex items-center justify-between w-full text-xs py-1 transition-colors cursor-pointer ${
            isLight
              ? 'text-ryusan-blue hover:text-ryusan-blue-dark font-medium'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <span>{expanded ? 'Sembunyikan Spek Rinci' : 'Lihat Detail Port & OS'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {expanded && (
          <div
            className={`mt-2 p-2.5 rounded-xl space-y-1.5 border font-mono text-[11px] ${
              isLight
                ? 'bg-slate-50 text-slate-700 border-slate-200'
                : 'bg-zinc-950 text-zinc-300 border-zinc-800/60'
            }`}
          >
            <div>
              Port: <span className="font-semibold">{product.specs.portSpeed}</span>
            </div>
            <div>
              Trafik: <span className="font-semibold">{product.specs.bandwidth}</span>
            </div>
            <div>
              OS: <span className="font-semibold">{product.osSupported.slice(0, 3).join(', ')}</span>
            </div>
          </div>
        )}
      </div>

      {/* Pricing & Optional Quick Order Action */}
      <div
        className={`pt-4 mt-3 border-t ${isLight ? 'border-slate-100' : 'border-zinc-800'}`}
      >
        <div className={`flex items-baseline justify-between ${showOrderButton ? 'mb-3' : ''}`}>
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-2xl font-bold font-mono tracking-tight tabular-nums ${
                  isLight ? 'text-ryusan-dark' : 'text-white'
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
              {product.pricing.isOneTime ? 'sekali bayar' : '/ bulan'}
            </div>
          </div>

          <span
            className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
              isLight
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-emerald-950 text-emerald-400 border-emerald-800'
            }`}
          >
            {product.soldCount} Order Selesai
          </span>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-sm transition-all duration-200 shadow-md active:scale-98 cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Pesan Sekarang</span>
          </button>
        )}
      </div>
    </div>
  );
};
