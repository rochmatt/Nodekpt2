import React from 'react';
import { Product } from '../../../data/products';
import { ShoppingBag, Star, Zap, ShieldCheck } from 'lucide-react';

interface MobileCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const MobileQuickAddCard: React.FC<MobileCardProps> = ({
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

  const strikePrice = product.pricing.strikeMonthlyIdr
    ? currency === 'IDR'
      ? `Rp ${product.pricing.strikeMonthlyIdr.toLocaleString('id-ID')}`
      : `$${(product.pricing.strikeMonthlyIdr / 16000).toFixed(2)}`
    : null;

  return (
    <div
      onClick={() => onOrder(product)}
      className={`relative flex flex-col justify-between border rounded-2xl p-3.5 active:scale-[0.99] cursor-pointer touch-manipulation transition-all ${
        isLight
          ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-sm hover:border-ryusan-blue/50'
          : 'bg-[#0f2341] border-white/10 text-white shadow-md hover:border-cyan-400/40'
      }`}
    >
      <div>
        {/* Top Split Header: Image + Essential Info */}
        <div className="flex gap-3 mb-2.5">
          {/* Thumbnail */}
          <div
            className={`relative w-20 h-20 shrink-0 rounded-xl overflow-hidden border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0a1628] border-white/10'
            }`}
          >
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            {strikePrice && (
              <div className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-ryusan-orange text-white font-bold text-[8px] uppercase">
                PROMO
              </div>
            )}
            <div className="absolute bottom-1 right-1 px-1 rounded bg-black/70 text-[9px] font-mono text-white">
              {product.location.flag}
            </div>
          </div>

          {/* Title & Rating */}
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-bold text-ryusan-blue uppercase tracking-wider">
              {product.categoryLabel}
            </div>
            <h3 className="text-sm font-extrabold tracking-tight leading-snug line-clamp-1">
              {product.name}
            </h3>

            <div
              className={`flex items-center gap-1.5 mt-1 text-[11px] ${
                isLight ? 'text-ryusan-gray' : 'text-slate-300'
              }`}
            >
              <span className="flex items-center text-amber-500 font-bold gap-0.5">
                <Star className="w-3 h-3 fill-amber-400" />
                4.9
              </span>
              <span>·</span>
              <span>{product.soldCount} Terjual</span>
            </div>

            <div
              className={`text-[10px] mt-1 truncate font-mono ${
                isLight ? 'text-ryusan-gray' : 'text-slate-400'
              }`}
            >
              {product.specs.cpu.split('(')[0]} · {product.specs.ram}
            </div>
          </div>
        </div>

        {/* Feature Pills */}
        <div
          className={`flex items-center gap-1.5 py-1.5 border-t text-[10px] ${
            isLight ? 'border-slate-200/80 text-ryusan-gray' : 'border-white/10 text-slate-300'
          }`}
        >
          <span className="flex items-center gap-1 font-semibold">
            <Zap className="w-3 h-3 text-ryusan-orange" />
            Instant &lt;45s
          </span>
          <span>·</span>
          <span className="flex items-center gap-1 font-semibold">
            <ShieldCheck className="w-3 h-3 text-ryusan-blue" />
            Anti-DDoS
          </span>
          <span>·</span>
          <span
            className={`font-bold ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}
          >
            Stok: {product.stock}
          </span>
        </div>
      </div>

      {/* Bottom Price & Optional Action Bar */}
      <div
        className={`pt-2.5 mt-1 border-t flex items-center justify-between gap-2 ${
          isLight ? 'border-slate-200/80' : 'border-white/10'
        }`}
      >
        <div>
          <div className="text-sm font-extrabold font-mono text-ryusan-blue tabular-nums">
            {formattedPrice}
          </div>
          {strikePrice && (
            <div
              className={`text-[9px] line-through font-mono ${
                isLight ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {strikePrice}
            </div>
          )}
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-xs flex items-center gap-1.5 shadow active:scale-95 transition-transform cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Beli Instan</span>
          </button>
        ) : (
          <span
            className={`text-[10px] font-mono ${
              isLight ? 'text-ryusan-gray' : 'text-slate-400'
            }`}
          >
            {product.location.city} · {product.location.pingMs}ms
          </span>
        )}
      </div>
    </div>
  );
};
