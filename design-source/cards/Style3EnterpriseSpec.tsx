import React, { useState } from 'react';
import { Check, ShieldCheck, ArrowRight } from 'lucide-react';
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

export const Style3EnterpriseSpec: React.FC<StyleProps> = ({
  product,
  billingPeriod: defaultPeriod,
  currency,
  onOrder,
  borderRadius = 'rounded-2xl',
  showOrderButton = true,
  variant = 'light',
}) => {
  const [localPeriod, setLocalPeriod] = useState<'monthly' | 'yearly'>(defaultPeriod);

  const price =
    localPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(price).toLocaleString('id-ID')}`
      : `$${(price / 16000).toFixed(2)}`;

  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`relative flex flex-col justify-between border ${borderRadius} p-6 transition-all duration-200 hover:shadow-xl cursor-pointer ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-700/80 hover:border-zinc-500 text-white'
      }`}
    >
      {/* Header with Enterprise ID */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span
              className={`text-[11px] font-mono uppercase px-2.5 py-0.5 rounded border font-semibold ${
                isLight
                  ? 'bg-ryusan-light text-ryusan-blue border-blue-200'
                  : 'bg-zinc-800 text-zinc-300 border-zinc-700'
              }`}
            >
              {product.categoryLabel}
            </span>
            <span
              className={`text-xs font-medium ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              {product.location.flag} {product.location.city}
            </span>
          </div>

          <div
            className={`flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border font-semibold ${
              isLight
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : 'text-emerald-400 bg-emerald-950/40 border-emerald-900/60'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>SLA 99.98%</span>
          </div>
        </div>

        <h3
          className={`text-xl font-bold tracking-tight ${
            isLight ? 'text-ryusan-dark' : 'text-white'
          }`}
        >
          {product.name}
        </h3>
        <p className={`mt-1 text-xs ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
          {product.description}
        </p>

        {/* Local Billing Period Selector on the Card */}
        {!product.pricing.isOneTime && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex items-center gap-1 p-1 mt-4 rounded-xl border text-xs ${
              isLight
                ? 'bg-slate-100 border-slate-200'
                : 'bg-zinc-950 border-zinc-800'
            }`}
          >
            <button
              type="button"
              onClick={() => setLocalPeriod('monthly')}
              className={`flex-1 py-1.5 px-2 rounded-lg font-semibold transition-colors cursor-pointer ${
                localPeriod === 'monthly'
                  ? isLight
                    ? 'bg-white text-ryusan-dark shadow-sm'
                    : 'bg-zinc-800 text-white shadow-sm'
                  : isLight
                  ? 'text-slate-500 hover:text-slate-800'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setLocalPeriod('yearly')}
              className={`flex-1 py-1.5 px-2 rounded-lg font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                localPeriod === 'yearly'
                  ? isLight
                    ? 'bg-white text-ryusan-blue shadow-sm'
                    : 'bg-zinc-800 text-emerald-400 shadow-sm'
                  : isLight
                  ? 'text-slate-500 hover:text-slate-800'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>Tahunan</span>
              <span className="text-[10px] px-1.5 rounded bg-ryusan-orange text-white font-bold">
                -20%
              </span>
            </button>
          </div>
        )}

        {/* Technical Specification Rows */}
        <div
          className={`mt-5 space-y-2.5 divide-y text-xs ${
            isLight ? 'divide-slate-100' : 'divide-zinc-800/60'
          }`}
        >
          <div className="flex items-center justify-between pt-2">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Prosesor / CPU
            </span>
            <span
              className={`font-semibold font-mono text-right truncate max-w-[170px] ${
                isLight ? 'text-ryusan-dark' : 'text-zinc-200'
              }`}
            >
              {product.specs.cpu}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Memori RAM
            </span>
            <span
              className={`font-semibold font-mono ${
                isLight ? 'text-ryusan-dark' : 'text-zinc-200'
              }`}
            >
              {product.specs.ram}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              NVMe Storage
            </span>
            <span
              className={`font-semibold font-mono ${
                isLight ? 'text-ryusan-dark' : 'text-zinc-200'
              }`}
            >
              {product.specs.storage}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Port & Traffic
            </span>
            <span
              className={`font-semibold font-mono text-right truncate max-w-[170px] ${
                isLight ? 'text-ryusan-dark' : 'text-zinc-200'
              }`}
            >
              {product.specs.portSpeed}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span
              className={`flex items-center gap-1.5 ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              DDoS Shield
            </span>
            <span
              className={`font-semibold text-right truncate max-w-[170px] ${
                isLight ? 'text-emerald-600' : 'text-emerald-400'
              }`}
            >
              {product.specs.ddosProtection || 'Included'}
            </span>
          </div>
        </div>
      </div>

      {/* Pricing & Optional Deploy Button */}
      <div
        className={`pt-5 mt-5 border-t ${isLight ? 'border-slate-100' : 'border-zinc-800'}`}
      >
        <div className={`flex items-baseline justify-between ${showOrderButton ? 'mb-4' : ''}`}>
          <div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums ${
                isLight ? 'text-ryusan-blue' : 'text-white'
              }`}
            >
              {formattedPrice}
            </div>
            <div className={`text-[11px] ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
              {product.pricing.isOneTime
                ? 'biaya sekali bayar'
                : `per bulan ${localPeriod === 'yearly' ? '(billing tahunan)' : ''}`}
            </div>
          </div>
          <div className="text-right">
            <div className={`text-xs font-mono ${isLight ? 'text-slate-600' : 'text-zinc-300'}`}>
              Setup:{' '}
              <span
                className={`font-semibold ${
                  isLight ? 'text-emerald-600' : 'text-emerald-400'
                }`}
              >
                Gratis
              </span>
            </div>
            <div className="text-[11px] text-slate-400">Sisa {product.stock} unit</div>
          </div>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-sm transition-all duration-200 shadow-sm hover:shadow cursor-pointer ${
              isLight
                ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white'
                : 'bg-zinc-100 hover:bg-white text-zinc-900'
            }`}
          >
            <span>Deploy Spesifikasi Ini</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
