import React from 'react';
import { Product } from '../../data/products';
import { ShoppingCart, Star, Check } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailEcommerceCard: React.FC<ThumbnailCardProps> = ({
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

  const strikePrice = product.pricing.strikeMonthlyIdr
    ? currency === 'IDR'
      ? `Rp ${product.pricing.strikeMonthlyIdr.toLocaleString('id-ID')}`
      : `$${(product.pricing.strikeMonthlyIdr / 16000).toFixed(2)}`
    : null;

  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex flex-col justify-between border ${borderRadius} p-4 transition-all duration-300 hover:shadow-xl hover:-translate-y-1 cursor-pointer ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue/50 text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-800 hover:border-emerald-500/50 text-white'
      }`}
    >
      <div>
        {/* Square / Rounded Product Thumbnail */}
        <div
          className={`relative aspect-square w-full rounded-xl overflow-hidden mb-3 border ${
            isLight ? 'bg-slate-100 border-slate-200/80' : 'bg-zinc-950 border-zinc-800'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-108"
          />

          {/* Top Left Discount or Status Badge */}
          {strikePrice && (
            <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-ryusan-orange text-white font-bold text-[10px] tracking-wider uppercase shadow">
              Hemat 20%
            </div>
          )}

          {/* Top Right Flag */}
          <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-white text-xs border border-white/10 flex items-center gap-1 font-mono">
            <span>{product.location.flag}</span>
            <span>{product.location.code}</span>
          </div>

          {/* Bottom Overlay Label */}
          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] text-white bg-black/65 backdrop-blur-md px-2.5 py-1 rounded-md border border-white/10">
            <span className="font-semibold text-emerald-400">{product.categoryLabel}</span>
            <span className="font-mono text-zinc-200">{product.location.pingMs}ms</span>
          </div>
        </div>

        {/* Product Title */}
        <h3
          className={`text-base font-bold tracking-tight line-clamp-1 transition-colors ${
            isLight
              ? 'text-ryusan-dark group-hover:text-ryusan-blue'
              : 'text-white group-hover:text-emerald-400'
          }`}
        >
          {product.name}
        </h3>

        {/* Rating and Sales */}
        <div
          className={`flex items-center gap-2 mt-1 mb-2 text-xs ${
            isLight ? 'text-slate-500' : 'text-zinc-400'
          }`}
        >
          <div className="flex items-center gap-0.5 text-amber-500">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            <span className={`font-semibold ${isLight ? 'text-slate-800' : 'text-zinc-200'}`}>
              4.9
            </span>
          </div>
          <span>·</span>
          <span>{product.soldCount} Terjual</span>
          <span>·</span>
          <span
            className={`font-medium ${
              isLight ? 'text-emerald-600' : 'text-emerald-400'
            }`}
          >
            Stok: {product.stock}
          </span>
        </div>

        {/* Bullet Specs */}
        <div
          className={`space-y-1 my-3 text-xs font-mono ${
            isLight ? 'text-slate-700' : 'text-zinc-300'
          }`}
        >
          <div className="flex items-center gap-1.5 truncate">
            <Check
              className={`w-3.5 h-3.5 shrink-0 ${
                isLight ? 'text-ryusan-blue' : 'text-emerald-400'
              }`}
            />
            <span className="truncate">{product.specs.cpu.split('(')[0]}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Check
              className={`w-3.5 h-3.5 shrink-0 ${
                isLight ? 'text-ryusan-blue' : 'text-emerald-400'
              }`}
            />
            <span className="truncate">
              {product.specs.ram} + {product.specs.storage}
            </span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Check
              className={`w-3.5 h-3.5 shrink-0 ${
                isLight ? 'text-ryusan-blue' : 'text-emerald-400'
              }`}
            />
            <span className="truncate">{product.specs.portSpeed}</span>
          </div>
        </div>
      </div>

      {/* Bottom Pricing & Optional Buy Button */}
      <div
        className={`pt-3 border-t ${isLight ? 'border-slate-100' : 'border-zinc-800'}`}
      >
        <div className={`flex items-baseline justify-between ${showOrderButton ? 'mb-2.5' : ''}`}>
          <div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                isLight ? 'text-ryusan-blue' : 'text-white'
              }`}
            >
              {formattedPrice}
            </div>
            {strikePrice && (
              <div className="text-[11px] line-through text-slate-400 font-mono">
                {strikePrice}
              </div>
            )}
          </div>
          <div className={`text-[11px] text-right ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
            {product.pricing.isOneTime ? 'sekali bayar' : '/ bulan'}
          </div>
        </div>

        {showOrderButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold text-xs transition-all shadow-md active:scale-98 cursor-pointer ${
              isLight
                ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Pesan Sekarang</span>
          </button>
        )}
      </div>
    </div>
  );
};
