import React from 'react';
import { Product } from '../../../data/products';
import { ArrowUpRight, Cpu, HardDrive, Network, Server } from 'lucide-react';

interface MobileCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const MobileBentoCard: React.FC<MobileCardProps> = ({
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

  const specTileClass = isLight
    ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
    : 'bg-[#0a1628] border-white/10 text-white';

  return (
    <div
      onClick={() => onOrder(product)}
      className={`relative flex flex-col justify-between border rounded-3xl overflow-hidden p-4 transition-all active:scale-[0.99] cursor-pointer touch-manipulation ${
        isLight
          ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-sm hover:border-ryusan-blue/50'
          : 'bg-[#0f2341] border-white/10 text-white shadow-md hover:border-cyan-400/40'
      }`}
    >
      <div>
        {/* Top Image Thumbnail (16:9 header with overlay) */}
        <div
          className={`relative aspect-[16/9] w-full rounded-2xl overflow-hidden mb-3 border ${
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

          {/* Overlaid Badges */}
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full bg-ryusan-blue text-white text-[10px] font-bold uppercase tracking-wider shadow">
              {product.categoryLabel}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-xs text-white border border-white/15 flex items-center gap-1 font-mono">
              <span>{product.location.flag}</span>
              <span>{product.location.city}</span>
            </span>
          </div>

          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] text-white">
            <span className="flex items-center gap-1 font-mono text-emerald-300 font-bold">
              Ping {product.location.pingMs}ms
            </span>
            <span className="text-[10px] text-slate-200 font-semibold">
              Sisa {product.stock} unit
            </span>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-base font-extrabold tracking-tight leading-snug">
          {product.name}
        </h3>
        <p
          className={`mt-0.5 text-xs line-clamp-1 ${
            isLight ? 'text-ryusan-gray' : 'text-slate-300'
          }`}
        >
          {product.description}
        </p>

        {/* Mobile 4-Tile Spec Grid */}
        <div className="grid grid-cols-2 gap-1.5 my-3 text-[11px] font-mono">
          <div className={`p-2 rounded-xl border flex items-center gap-2 ${specTileClass}`}>
            <Cpu className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
                CPU
              </div>
              <div className="font-bold truncate">{product.specs.cpu.split('(')[0]}</div>
            </div>
          </div>

          <div className={`p-2 rounded-xl border flex items-center gap-2 ${specTileClass}`}>
            <Server className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
                RAM
              </div>
              <div className="font-bold truncate">{product.specs.ram}</div>
            </div>
          </div>

          <div className={`p-2 rounded-xl border flex items-center gap-2 ${specTileClass}`}>
            <HardDrive className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
                NVME
              </div>
              <div className="font-bold truncate">{product.specs.storage}</div>
            </div>
          </div>

          <div className={`p-2 rounded-xl border flex items-center gap-2 ${specTileClass}`}>
            <Network className="w-3.5 h-3.5 text-ryusan-blue shrink-0" />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
                PORT
              </div>
              <div className="font-bold truncate">{product.specs.portSpeed}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar: With or Without Order Button */}
      {showOrderButton ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOrder(product);
          }}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-xs flex items-center justify-between shadow-md active:scale-[0.98] transition-transform cursor-pointer"
        >
          <div className="text-left">
            <div className="text-sm font-mono font-extrabold leading-none">{formattedPrice}</div>
            <div className="text-[9px] font-normal opacity-85 mt-0.5">
              {product.pricing.isOneTime ? 'sekali bayar' : '/ bulan'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 uppercase tracking-wider text-[11px] font-black bg-ryusan-orange px-3 py-1.5 rounded-xl">
            <span>Pesan</span>
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </button>
      ) : (
        <div
          className={`pt-2.5 border-t flex items-center justify-between ${
            isLight ? 'border-slate-200/80' : 'border-white/10'
          }`}
        >
          <div>
            <div className="text-base font-extrabold font-mono text-ryusan-blue tabular-nums">
              {formattedPrice}
            </div>
            <div className={`text-[10px] ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`}>
              {product.pricing.isOneTime ? 'sekali bayar' : '/ bulan'}
            </div>
          </div>
          <div
            className={`text-right text-[11px] font-mono ${
              isLight ? 'text-ryusan-gray' : 'text-slate-400'
            }`}
          >
            <div className={`font-bold ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>
              Sisa {product.stock} unit
            </div>
            <div>{product.soldCount} terjual</div>
          </div>
        </div>
      )}
    </div>
  );
};
