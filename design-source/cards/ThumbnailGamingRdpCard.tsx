import React from 'react';
import { Product } from '../../data/products';
import { ArrowUpRight, Cpu, HardDrive, Gamepad2, Gauge, Zap } from 'lucide-react';

interface ThumbnailCardProps {
  product: Product;
  billingPeriod: 'monthly' | 'yearly';
  currency: 'IDR' | 'USD';
  onOrder: (product: Product) => void;
  borderRadius?: string;
  showOrderButton?: boolean;
  variant?: 'light' | 'dark';
}

export const ThumbnailGamingRdpCard: React.FC<ThumbnailCardProps> = ({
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
      className={`group relative flex flex-col justify-between border ${borderRadius} p-5 transition-all duration-300 hover:-translate-y-1 cursor-pointer ${
        isLight
          ? 'bg-white border-emerald-200/80 hover:border-emerald-500 hover:shadow-xl text-ryusan-dark'
          : 'bg-zinc-900 border-zinc-800 hover:border-emerald-500/60 hover:shadow-xl text-white'
      }`}
    >
      <div>
        {/* Top Header Tag */}
        <div
          className={`flex items-center justify-between pb-3 mb-3 border-b ${
            isLight ? 'border-slate-100' : 'border-zinc-800'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-xs font-semibold ${
              isLight ? 'text-emerald-700' : 'text-emerald-400'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span>RDP & Low Latency Node</span>
          </div>

          <span
            className={`text-xs font-mono flex items-center gap-1 ${
              isLight ? 'text-slate-600' : 'text-zinc-300'
            }`}
          >
            <span>{product.location.flag}</span>
            <span>{product.location.city}</span>
          </span>
        </div>

        {/* Thumbnail Preview */}
        <div
          className={`relative aspect-[16/9] w-full rounded-xl overflow-hidden mb-3 border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-zinc-950 border-zinc-800'
          }`}
        >
          <img
            src={product.image}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-108"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />

          {/* Benchmark pill on image */}
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-md text-[11px] font-mono text-emerald-400 border border-emerald-500/40 flex items-center gap-1.5 shadow">
            <Gauge className="w-3.5 h-3.5" />
            <span>NVMe Gen4 7000 MB/s</span>
          </div>

          <div className="absolute bottom-2 left-3 text-xs text-white font-medium flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-400" />
            <span>Port Uplink {product.specs.portSpeed}</span>
          </div>
        </div>

        {/* Title */}
        <h3
          className={`text-lg font-bold tracking-tight transition-colors ${
            isLight
              ? 'text-ryusan-dark group-hover:text-emerald-600'
              : 'text-white group-hover:text-emerald-400'
          }`}
        >
          {product.name}
        </h3>
        <p className={`mt-1 text-xs line-clamp-1 ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
          {product.description}
        </p>

        {/* OS Support Badge Bar */}
        <div className="flex items-center gap-1.5 my-3 flex-wrap">
          <span
            className={`text-[10px] font-semibold uppercase ${
              isLight ? 'text-slate-500' : 'text-zinc-500'
            }`}
          >
            OS Ready:
          </span>
          {product.osSupported.slice(0, 3).map((os) => (
            <span
              key={os}
              className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                isLight
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
                  : 'bg-zinc-950 text-zinc-300 border-zinc-800'
              }`}
            >
              {os.split(' ')[0]} {os.split(' ')[1] || ''}
            </span>
          ))}
        </div>

        {/* Specs 2-Col Box */}
        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <div
            className={`p-2 rounded-lg border flex items-center gap-1.5 ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/80 text-zinc-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate font-semibold">{product.specs.cpu.split('(')[0]}</span>
          </div>
          <div
            className={`p-2 rounded-lg border flex items-center gap-1.5 ${
              isLight
                ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
                : 'bg-zinc-950 border-zinc-800/80 text-zinc-200'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate font-semibold">{product.specs.ram}</span>
          </div>
        </div>
      </div>

      {/* Pricing & Optional CTA */}
      <div
        className={`pt-3.5 mt-3 border-t flex items-center justify-between ${
          isLight ? 'border-slate-100' : 'border-zinc-800'
        }`}
      >
        <div>
          <div
            className={`text-xl font-bold font-mono tabular-nums ${
              isLight ? 'text-emerald-700' : 'text-white'
            }`}
          >
            {formattedPrice}
          </div>
          <div className={`text-[11px] ${isLight ? 'text-ryusan-gray' : 'text-zinc-400'}`}>
            {product.pricing.isOneTime ? 'sekali bayar' : '/ bulan'}
          </div>
        </div>

        {showOrderButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrder(product);
            }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer ${
              isLight
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
            }`}
          >
            <span>Pesan RDP / VPS</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="text-right text-xs font-mono">
            <div
              className={`font-semibold ${
                isLight ? 'text-emerald-600' : 'text-emerald-400'
              }`}
            >
              Ping {product.location.pingMs}ms
            </div>
            <div className="text-[11px] text-slate-400">Sisa {product.stock} unit</div>
          </div>
        )}
      </div>
    </div>
  );
};
