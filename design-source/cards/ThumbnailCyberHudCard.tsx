import React from 'react';
import { Product } from '../../data/products';
import { ArrowUpRight, Cpu, HardDrive, Network, Server, Radio } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailCyberHudCard: React.FC<ThumbnailCardProps> = ({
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
      className={`group relative flex flex-col justify-between border ${borderRadius} overflow-hidden p-4 transition-all duration-300 hover:-translate-y-1 font-mono cursor-pointer ${
        isLight
          ? 'bg-gradient-to-b from-white to-[#f0f9ff] border-cyan-300/80 hover:border-cyan-500 hover:shadow-xl text-ryusan-dark'
          : 'bg-[#080d1a] border-cyan-500/20 hover:border-cyan-400/60 hover:shadow-[0_0_25px_rgba(6,182,212,0.18)] text-white'
      }`}
    >
      {/* Corner Bracket Tech Accents */}
      <div
        className={`absolute top-2 left-2 w-2.5 h-2.5 border-t border-l pointer-events-none ${
          isLight ? 'border-cyan-600/70' : 'border-cyan-400/60'
        }`}
      />
      <div
        className={`absolute top-2 right-2 w-2.5 h-2.5 border-t border-r pointer-events-none ${
          isLight ? 'border-cyan-600/70' : 'border-cyan-400/60'
        }`}
      />
      <div
        className={`absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l pointer-events-none ${
          isLight ? 'border-cyan-600/70' : 'border-cyan-400/60'
        }`}
      />
      <div
        className={`absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r pointer-events-none ${
          isLight ? 'border-cyan-600/70' : 'border-cyan-400/60'
        }`}
      />

      <div>
        {/* Top Telemetry Header */}
        <div
          className={`flex items-center justify-between text-[11px] pb-2 mb-2 border-b ${
            isLight
              ? 'border-cyan-200/80 text-cyan-800'
              : 'border-cyan-900/40 text-cyan-400'
          }`}
        >
          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider">
            <Radio className={`w-3.5 h-3.5 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`} />
            <span>NODE · {product.location.code}</span>
          </div>
          <span className={`font-normal ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
            PING:{' '}
            <span className={`font-semibold ${isLight ? 'text-cyan-700' : 'text-cyan-300'}`}>
              {product.location.pingMs}ms
            </span>
          </span>
        </div>

        {/* Thumbnail with Cyber HUD Overlay */}
        <div
          className={`relative aspect-[16/9] w-full rounded-xl overflow-hidden border mb-3 shadow-inner ${
            isLight ? 'bg-slate-900 border-cyan-300' : 'bg-black border-cyan-500/30'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110 opacity-90 group-hover:opacity-100"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-cyan-950/20" />

          {/* HUD Overlay Metrics */}
          <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between text-[10px]">
            <span className="px-2 py-0.5 rounded bg-black/80 backdrop-blur-md text-cyan-300 border border-cyan-400/40 uppercase">
              {product.categoryLabel}
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-950/85 backdrop-blur-md text-emerald-300 border border-emerald-400/40">
              READY
            </span>
          </div>

          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] text-white bg-black/75 backdrop-blur-md px-2 py-1 rounded border border-cyan-400/30">
            <span>SLA 99.98%</span>
            <span>TIER-3 DC</span>
          </div>
        </div>

        {/* Product Title */}
        <h3
          className={`text-base font-bold tracking-tight transition-colors font-sans leading-snug ${
            isLight
              ? 'text-ryusan-dark group-hover:text-cyan-700'
              : 'text-white group-hover:text-cyan-300'
          }`}
        >
          {product.name}
        </h3>
        <p
          className={`mt-1 text-xs line-clamp-1 font-sans ${
            isLight ? 'text-ryusan-gray' : 'text-zinc-400'
          }`}
        >
          {product.description}
        </p>

        {/* Telemetry Hardware Matrix */}
        <div className="grid grid-cols-2 gap-1.5 my-3 text-[11px]">
          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight ? 'bg-white border-cyan-200/90' : 'bg-black/60 border-cyan-950'
            }`}
          >
            <Cpu
              className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`}
            />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-slate-500' : 'text-zinc-500'}`}>
                VCPU CORES
              </div>
              <div
                className={`font-bold truncate ${isLight ? 'text-slate-900' : 'text-zinc-200'}`}
              >
                {product.specs.cpu.split('(')[0]}
              </div>
            </div>
          </div>

          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight ? 'bg-white border-cyan-200/90' : 'bg-black/60 border-cyan-950'
            }`}
          >
            <Server
              className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`}
            />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-slate-500' : 'text-zinc-500'}`}>
                ECC MEMORY
              </div>
              <div
                className={`font-bold truncate ${isLight ? 'text-slate-900' : 'text-zinc-200'}`}
              >
                {product.specs.ram}
              </div>
            </div>
          </div>

          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight ? 'bg-white border-cyan-200/90' : 'bg-black/60 border-cyan-950'
            }`}
          >
            <HardDrive
              className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`}
            />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-slate-500' : 'text-zinc-500'}`}>
                GEN4 NVME
              </div>
              <div
                className={`font-bold truncate ${isLight ? 'text-slate-900' : 'text-zinc-200'}`}
              >
                {product.specs.storage}
              </div>
            </div>
          </div>

          <div
            className={`p-2 rounded-lg border flex items-center gap-2 ${
              isLight ? 'bg-white border-cyan-200/90' : 'bg-black/60 border-cyan-950'
            }`}
          >
            <Network
              className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`}
            />
            <div className="truncate">
              <div className={`text-[9px] uppercase ${isLight ? 'text-slate-500' : 'text-zinc-500'}`}>
                NETWORK PORT
              </div>
              <div
                className={`font-bold truncate ${isLight ? 'text-slate-900' : 'text-zinc-200'}`}
              >
                {product.specs.portSpeed}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pricing & Optional Cyber Action */}
      <div
        className={`pt-3 border-t flex items-center justify-between ${
          isLight ? 'border-cyan-200/80' : 'border-cyan-950/80'
        }`}
      >
        <div>
          <div
            className={`text-lg font-bold tabular-nums ${
              isLight ? 'text-cyan-700' : 'text-cyan-300'
            }`}
          >
            {formattedPrice}
          </div>
          <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-zinc-500'}`}>
            {product.pricing.isOneTime ? 'SEKALI BAYAR' : '/ BULAN'}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs transition-all active:scale-95 uppercase tracking-wider cursor-pointer ${
              isLight
                ? 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm'
                : 'bg-cyan-500 hover:bg-cyan-400 text-zinc-950 shadow-[0_0_15px_rgba(6,182,212,0.3)]'
            }`}
          >
            <span>DEPLOY</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="text-right text-[11px] font-mono">
            <div className={`font-semibold ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>
              STOCK: {product.stock}
            </div>
            <div className="text-slate-400">{product.soldCount} DEPLOYED</div>
          </div>
        )}
      </div>
    </div>
  );
};
