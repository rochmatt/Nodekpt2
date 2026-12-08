import React from 'react';
import { Product } from '../../../data/products';
import { ArrowUpRight, Star, Cpu, Server, Zap, ShoppingCart, BadgeCheck } from 'lucide-react';

interface MobileTwoGridProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

// 0. Dedicated Clean No-Button 2-Grid Card (Khusus Tanpa Tombol "Pesan" - Full Tap Card)
export const MobileTwoGridNoButtonCard: React.FC<MobileTwoGridProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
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
      className={`group relative flex flex-col justify-between border rounded-2xl overflow-hidden p-2.5 transition-all duration-200 active:scale-[0.98] cursor-pointer shadow-sm touch-manipulation ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue/50 text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-800 hover:border-emerald-500/50 text-white'
      }`}
    >
      <div>
        {/* Top Thumbnail (16:10 aspect) */}
        <div
          className={`relative aspect-[16/10] w-full rounded-xl overflow-hidden mb-2 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-zinc-950 border-zinc-800/80'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />

          {/* Category Tag */}
          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-md text-[9px] font-bold text-emerald-400 uppercase tracking-wider border border-white/10">
            {product.categoryLabel.split(' ')[0]}
          </div>

          {/* Discount Tag if available */}
          {strikePrice && (
            <div className="absolute top-1.5 right-1.5 px-1.5 py-0.2 rounded bg-ryusan-orange text-white font-bold text-[8px] uppercase">
              -20%
            </div>
          )}

          {/* Bottom Location & Latency */}
          <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[9px] font-mono text-zinc-200">
            <span className="bg-black/65 px-1.5 py-0.2 rounded backdrop-blur-sm">
              {product.location.flag} {product.location.code}
            </span>
            <span className="bg-black/65 px-1.5 py-0.2 rounded text-emerald-400 backdrop-blur-sm">
              {product.location.pingMs}ms
            </span>
          </div>
        </div>

        {/* Product Title */}
        <h3
          className={`text-xs font-bold tracking-tight leading-snug line-clamp-2 transition-colors ${
            isLight
              ? 'text-ryusan-dark group-hover:text-ryusan-blue'
              : 'text-white group-hover:text-emerald-400'
          }`}
        >
          {product.name}
        </h3>

        {/* Clean Spec Summary */}
        <div className="grid grid-cols-2 gap-1 my-2 text-[10px] font-mono">
          <div
            className={`p-1 rounded border truncate text-center font-medium ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-300'
            }`}
          >
            {product.specs.cpu.split(' ')[0]} {product.specs.cpu.split(' ')[1] || ''}
          </div>
          <div
            className={`p-1 rounded border truncate text-center font-medium ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-300'
            }`}
          >
            {product.specs.ram.split(' ')[0]} {product.specs.ram.split(' ')[1] || ''}
          </div>
        </div>
      </div>

      {/* Bottom Price & Metadata Only (NO PESAN BUTTON) */}
      <div
        className={`pt-2 mt-1 border-t ${
          isLight ? 'border-slate-100' : 'border-zinc-800/80'
        }`}
      >
        <div className="flex items-baseline gap-1.5">
          <span
            className={`text-xs font-extrabold font-mono truncate tabular-nums ${
              isLight ? 'text-ryusan-blue' : 'text-emerald-400'
            }`}
          >
            {formattedPrice}
          </span>
          <span className="text-[9px] text-slate-400">
            {product.pricing.isOneTime ? 'sekali' : '/bln'}
          </span>
        </div>

        {strikePrice && (
          <div className="text-[9px] line-through text-slate-400 font-mono leading-tight">
            {strikePrice}
          </div>
        )}

        <div
          className={`flex items-center justify-between text-[9px] mt-1.5 pt-1 border-t ${
            isLight
              ? 'text-slate-500 border-slate-100'
              : 'text-zinc-400 border-zinc-800/40'
          }`}
        >
          <span className="flex items-center gap-0.5 text-amber-500 font-semibold">
            <Star className="w-2.5 h-2.5 fill-amber-400" />
            4.9
          </span>
          <span>{product.soldCount} terjual</span>
          <span className={`font-mono ${isLight ? 'text-ryusan-dark' : 'text-zinc-300'}`}>
            Sisa {product.stock}
          </span>
        </div>
      </div>
    </div>
  );
};

// 1. Cyber 2-Grid (Clean Top Thumbnail & Spec Micro-Badges)
export const MobileTwoGridCyberCard: React.FC<MobileTwoGridProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  showOrderButton = true,
  variant = 'light',
}) => {
  const price =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(price / 1000).toLocaleString('id-ID')}rb`
      : `$${(price / 16000).toFixed(1)}`;

  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex flex-col justify-between border rounded-2xl overflow-hidden p-2.5 transition-all duration-200 active:scale-[0.98] cursor-pointer shadow-sm touch-manipulation min-h-[215px] ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue/50 text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-800 hover:border-emerald-500/50 text-white'
      }`}
    >
      <div>
        <div
          className={`relative aspect-[16/10] w-full rounded-xl overflow-hidden mb-2 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-zinc-950 border-zinc-800/80'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />

          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-md text-[9px] font-bold text-emerald-400 uppercase tracking-wider border border-white/10">
            {product.categoryLabel.split(' ')[0]}
          </div>

          <div className="absolute bottom-1 right-1.5 flex items-center gap-1 text-[9px] font-mono text-zinc-200 bg-black/60 px-1.5 py-0.2 rounded backdrop-blur-sm">
            <span>{product.location.flag}</span>
            <span>{product.location.pingMs}ms</span>
          </div>
        </div>

        <h3
          className={`text-xs font-bold tracking-tight leading-tight line-clamp-2 transition-colors ${
            isLight
              ? 'text-ryusan-dark group-hover:text-ryusan-blue'
              : 'text-white group-hover:text-emerald-400'
          }`}
        >
          {product.name}
        </h3>

        <div className="grid grid-cols-2 gap-1 my-2 text-[10px] font-mono">
          <div
            className={`p-1 rounded border truncate text-center ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-300'
            }`}
          >
            {product.specs.cpu.split(' ')[0]} {product.specs.cpu.split(' ')[1] || ''}
          </div>
          <div
            className={`p-1 rounded border truncate text-center ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/70 text-zinc-300'
            }`}
          >
            {product.specs.ram.split(' ')[0]} {product.specs.ram.split(' ')[1] || ''}
          </div>
        </div>

        <div
          className={`text-[10px] truncate font-mono ${
            isLight ? 'text-slate-500' : 'text-zinc-400'
          }`}
        >
          Disk: {product.specs.storage.split(' ')[0]} {product.specs.storage.split(' ')[1] || ''}
        </div>
      </div>

      {/* Bottom Pricing */}
      <div
        className={`pt-2 mt-1.5 border-t flex items-center justify-between gap-1.5 ${
          isLight ? 'border-slate-100' : 'border-zinc-800/80'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div
            className={`text-xs font-extrabold font-mono truncate tabular-nums ${
              isLight ? 'text-ryusan-blue' : 'text-white'
            }`}
          >
            {formattedPrice}
          </div>
          <div className="text-[9px] text-slate-400 leading-none">
            {product.pricing.isOneTime ? 'sekali' : '/bln'}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`min-h-[30px] px-2.5 py-1 rounded-lg font-bold text-[10px] flex items-center gap-1 shadow shrink-0 ${
              isLight
                ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
            }`}
          >
            <span>Pesan</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        ) : (
          <div className="text-right shrink-0">
            <div
              className={`text-[9px] font-mono font-semibold ${
                isLight ? 'text-emerald-600' : 'text-emerald-400'
              }`}
            >
              Sisa {product.stock}
            </div>
            <div className="text-[8px] text-slate-400">{product.soldCount} terjual</div>
          </div>
        )}
      </div>
    </div>
  );
};

// 2. E-Commerce 2-Grid (Gaya Tokopedia/Shopee Mobile)
export const MobileTwoGridEcommerceCard: React.FC<MobileTwoGridProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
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
      className={`group relative flex flex-col justify-between border rounded-2xl overflow-hidden p-2.5 transition-all duration-200 active:scale-[0.98] cursor-pointer shadow-sm touch-manipulation min-h-[215px] ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue/50 text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700 text-white'
      }`}
    >
      <div>
        <div
          className={`relative aspect-square w-full rounded-xl overflow-hidden mb-2 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-zinc-950 border-zinc-800/80'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          />

          {strikePrice && (
            <div className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-ryusan-orange text-white font-extrabold text-[8px] uppercase tracking-wider">
              20%
            </div>
          )}

          <div className="absolute top-1 right-1 px-1 rounded bg-black/60 text-[9px] text-white font-mono">
            {product.location.flag}
          </div>

          <div className="absolute bottom-1 left-1.5 right-1.5 text-[9px] text-zinc-200 bg-black/70 backdrop-blur-md px-1.5 py-0.5 rounded flex items-center justify-between">
            <span className="font-semibold text-emerald-400">
              {product.categoryLabel.split(' ')[0]}
            </span>
            <span>{product.location.pingMs}ms</span>
          </div>
        </div>

        <h3
          className={`text-xs font-bold tracking-tight leading-tight line-clamp-2 ${
            isLight ? 'text-ryusan-dark' : 'text-white'
          }`}
        >
          {product.name}
        </h3>

        <div
          className={`flex items-center gap-1 text-[10px] mt-1 ${
            isLight ? 'text-slate-500' : 'text-zinc-400'
          }`}
        >
          <span className="flex items-center text-amber-500 font-bold gap-0.5">
            <Star className="w-2.5 h-2.5 fill-amber-400" />
            4.9
          </span>
          <span>·</span>
          <span>{product.soldCount} terjual</span>
        </div>
      </div>

      {/* Bottom Pricing */}
      <div
        className={`pt-2 mt-1.5 border-t ${
          isLight ? 'border-slate-100' : 'border-zinc-800/80'
        }`}
      >
        <div className={showOrderButton ? 'mb-1.5' : 'flex items-end justify-between'}>
          <div>
            <div
              className={`text-xs font-bold font-mono truncate tabular-nums ${
                isLight ? 'text-ryusan-blue' : 'text-white'
              }`}
            >
              {formattedPrice}
            </div>
            {strikePrice && (
              <div className="text-[9px] line-through text-slate-400 font-mono">
                {strikePrice}
              </div>
            )}
          </div>
          {!showOrderButton && (
            <span className="text-[9px] font-mono text-slate-400">
              {product.location.city.split(' ')[0]}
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
            className={`w-full min-h-[32px] py-1.5 px-2 rounded-xl font-bold text-[10px] flex items-center justify-center gap-1 shadow ${
              isLight
                ? 'bg-ryusan-blue hover:bg-ryusan-blue-dark text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
            }`}
          >
            <ShoppingCart className="w-3 h-3" />
            <span>Beli Instan</span>
          </button>
        )}
      </div>
    </div>
  );
};

// 3. Minimalist Slate 2-Grid (Clean Spec-First)
export const MobileTwoGridSlateCard: React.FC<MobileTwoGridProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  showOrderButton = true,
  variant = 'light',
}) => {
  const price =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(price / 1000).toLocaleString('id-ID')}rb`
      : `$${(price / 16000).toFixed(1)}`;

  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex flex-col justify-between border rounded-2xl overflow-hidden p-2.5 transition-all duration-200 active:scale-[0.98] cursor-pointer shadow-sm touch-manipulation min-h-[210px] ${
        isLight
          ? 'bg-white border-slate-200 hover:border-ryusan-blue text-ryusan-dark'
          : 'bg-zinc-950 border-zinc-800/90 hover:border-zinc-600 text-white'
      }`}
    >
      <div>
        <div
          className={`relative aspect-[16/9] w-full rounded-xl overflow-hidden mb-2 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-zinc-900 border-zinc-800'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
          <div className="absolute bottom-1 left-1.5 text-[9px] font-mono text-white">
            {product.location.flag} {product.location.city.split(' ')[0]}
          </div>
        </div>

        <h3
          className={`text-xs font-bold tracking-tight leading-tight line-clamp-1 ${
            isLight ? 'text-ryusan-dark' : 'text-white'
          }`}
        >
          {product.name}
        </h3>

        <div className="space-y-1 my-2 text-[10px] font-mono">
          <div className="flex items-center gap-1 truncate">
            <Cpu className="w-3 h-3 text-ryusan-blue shrink-0" />
            <span className={`truncate ${isLight ? 'text-slate-700' : 'text-zinc-200'}`}>
              {product.specs.cpu.split('(')[0]}
            </span>
          </div>
          <div className="flex items-center gap-1 truncate">
            <Server className="w-3 h-3 text-emerald-500 shrink-0" />
            <span className={`truncate ${isLight ? 'text-slate-700' : 'text-zinc-200'}`}>
              {product.specs.ram}
            </span>
          </div>
          <div className="flex items-center gap-1 truncate">
            <Zap className="w-3 h-3 text-amber-500 shrink-0" />
            <span className={`truncate ${isLight ? 'text-slate-700' : 'text-zinc-200'}`}>
              {product.specs.storage.split(' ')[0]}
            </span>
          </div>
        </div>
      </div>

      {/* Pricing */}
      <div
        className={`pt-2 border-t flex items-center justify-between ${
          isLight ? 'border-slate-100' : 'border-zinc-800/80'
        }`}
      >
        <div>
          <div
            className={`text-xs font-bold font-mono tabular-nums ${
              isLight ? 'text-ryusan-blue' : 'text-white'
            }`}
          >
            {formattedPrice}
          </div>
          <div className="text-[9px] text-slate-400">
            {product.pricing.isOneTime ? 'sekali' : '/bln'}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`min-h-[30px] px-2.5 py-1 rounded-lg font-bold text-[10px] flex items-center gap-1 shadow ${
              isLight
                ? 'bg-ryusan-dark hover:bg-ryusan-blue text-white'
                : 'bg-zinc-100 hover:bg-white text-zinc-950'
            }`}
          >
            <span>Pesan</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        ) : (
          <span className="text-[9px] font-mono text-slate-500">
            {product.location.pingMs}ms · Ready
          </span>
        )}
      </div>
    </div>
  );
};

// 4. Scarcity & Fast Deploy 2-Grid (Urgensi Stok & Kecepatan)
export const MobileTwoGridScarcityCard: React.FC<MobileTwoGridProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
  showOrderButton = true,
  variant = 'light',
}) => {
  const price =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const formattedPrice =
    currency === 'IDR'
      ? `Rp ${Math.round(price / 1000).toLocaleString('id-ID')}rb`
      : `$${(price / 16000).toFixed(1)}`;

  const isLight = variant === 'light';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`group relative flex flex-col justify-between border rounded-2xl overflow-hidden p-2.5 transition-all duration-200 active:scale-[0.98] cursor-pointer shadow-sm touch-manipulation min-h-[215px] ${
        isLight
          ? 'bg-white border-orange-200 hover:border-ryusan-orange text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-800 hover:border-amber-500/50 text-white'
      }`}
    >
      <div>
        <div
          className={`relative aspect-[16/10] w-full rounded-xl overflow-hidden mb-2 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-zinc-950 border-zinc-800'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />

          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-ryusan-orange text-white font-black text-[9px] uppercase tracking-wider shadow">
            Sisa {product.stock}
          </div>

          <div className="absolute bottom-1 right-1.5 text-[9px] font-mono text-white bg-black/60 px-1 rounded">
            {product.location.flag} {product.location.code}
          </div>
        </div>

        <h3
          className={`text-xs font-bold tracking-tight leading-tight line-clamp-1 ${
            isLight ? 'text-ryusan-dark' : 'text-white'
          }`}
        >
          {product.name}
        </h3>

        <div
          className={`inline-flex items-center gap-1 text-[9px] font-semibold my-1 ${
            isLight ? 'text-ryusan-orange' : 'text-amber-400'
          }`}
        >
          <Zap className="w-3 h-3 fill-amber-400/20" />
          <span>Aktivasi &lt;60 Detik</span>
        </div>

        <div className="grid grid-cols-2 gap-1 my-1.5 text-[10px] font-mono">
          <div
            className={`p-1 rounded border text-center truncate ${
              isLight
                ? 'bg-orange-50/50 border-orange-200/70 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800 text-zinc-300'
            }`}
          >
            {product.specs.cpu.split(' ')[0]}
          </div>
          <div
            className={`p-1 rounded border text-center truncate ${
              isLight
                ? 'bg-orange-50/50 border-orange-200/70 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800 text-zinc-300'
            }`}
          >
            {product.specs.ram}
          </div>
        </div>
      </div>

      {/* Pricing */}
      <div
        className={`pt-2 border-t flex items-center justify-between ${
          isLight ? 'border-slate-100' : 'border-zinc-800/80'
        }`}
      >
        <div>
          <div
            className={`text-xs font-bold font-mono tabular-nums ${
              isLight ? 'text-ryusan-dark' : 'text-white'
            }`}
          >
            {formattedPrice}
          </div>
          <div className="text-[9px] text-slate-400">
            {product.pricing.isOneTime ? 'sekali' : '/bln'}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-ryusan-orange hover:bg-orange-600 text-white font-bold text-[10px] flex items-center gap-1 shadow"
          >
            <span>Pesan</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        ) : (
          <span
            className={`text-[9px] font-mono font-semibold ${
              isLight ? 'text-ryusan-orange' : 'text-amber-400'
            }`}
          >
            {product.soldCount} terjual
          </span>
        )}
      </div>
    </div>
  );
};

// 5. Ryusan.id x NodeKPT 2-Grid Card (Verified Seller + Spec Chips + Clean Blue/Orange Accents)
export const MobileTwoGridRyusanCard: React.FC<MobileTwoGridProps> = ({
  product,
  billingPeriod,
  currency,
  onOrder,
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
      className={`group rounded-2xl overflow-hidden border transition-all flex flex-col justify-between cursor-pointer active:scale-[0.98] ${
        isLight
          ? 'bg-white border-gray-200 hover:border-ryusan-blue/40 shadow-sm text-ryusan-dark'
          : 'bg-[#0f2341] border-white/10 hover:border-ryusan-blue-light/40 shadow-md text-white'
      }`}
    >
      <div>
        {/* 4:3 Image Thumbnail */}
        <div
          className={`relative aspect-[4/3] w-full overflow-hidden ${
            isLight ? 'bg-ryusan-blue-pale' : 'bg-[#0a1628]'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15" />

          {/* Top Left Location */}
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-ryusan-dark/80 text-white text-[9px] font-medium flex items-center gap-1">
            <span>{product.location.flag}</span>
            <span>{product.location.code}</span>
          </span>

          {/* Top Right Badge */}
          <span
            className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[9px] font-semibold text-white ${
              product.popular ? 'bg-ryusan-orange' : 'bg-ryusan-blue'
            }`}
          >
            {product.popular ? 'Promo' : 'Ready'}
          </span>
        </div>

        {/* Body */}
        <div className="p-2.5 pb-1.5">
          <h4
            className={`text-xs font-bold line-clamp-2 leading-snug min-h-[2rem] ${
              isLight ? 'text-ryusan-dark' : 'text-white'
            }`}
          >
            {product.name}
          </h4>

          {/* Compact Hardware Chips */}
          <div className="flex flex-wrap gap-1 mt-1.5">
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-medium truncate max-w-full ${
                isLight
                  ? 'bg-ryusan-light text-ryusan-blue border border-blue-100'
                  : 'bg-[#0a1628] text-ryusan-blue-light border border-white/10'
              }`}
            >
              {product.specs.cpu.split(' ').slice(0, 2).join(' ')}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-medium ${
                isLight
                  ? 'bg-ryusan-light text-ryusan-dark border border-gray-200'
                  : 'bg-[#0a1628] text-slate-300 border border-white/10'
              }`}
            >
              {product.specs.ram.replace(' RAM', '')}
            </span>
          </div>

          {/* Verified Node Row */}
          <div
            className={`flex items-center justify-between mt-2 pt-1.5 border-t text-[10px] ${
              isLight ? 'border-gray-100 text-ryusan-gray' : 'border-white/10 text-slate-400'
            }`}
          >
            <div className="flex items-center gap-1 truncate">
              <BadgeCheck className="w-3 h-3 text-ryusan-blue shrink-0" />
              <span className="truncate font-medium">NodeKPT</span>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <Star className="w-2.5 h-2.5 text-yellow-400 fill-yellow-400" />
              <span>4.9</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-2.5 pb-2.5 pt-1 flex items-end justify-between gap-1.5">
        <div className="min-w-0">
          <div className={`text-[9px] ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
            Harga
          </div>
          <div
            className={`text-xs font-bold tabular-nums truncate ${
              isLight ? 'text-ryusan-blue' : 'text-ryusan-blue-light'
            }`}
          >
            {formattedPrice}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className="px-2.5 py-1 rounded-lg bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-semibold text-[10px] shrink-0 transition-colors"
          >
            Beli
          </button>
        ) : (
          <div className={`text-[9px] shrink-0 ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
            {product.soldCount} terjual
          </div>
        )}
      </div>
    </div>
  );
};
