import React, { useState } from 'react';
import { Product } from '../data/products';
import { ThumbnailTopBannerCard } from './cards/ThumbnailTopBannerCard';
import { ThumbnailBentoGridCard } from './cards/ThumbnailBentoGridCard';
import { ThumbnailCyberHudCard } from './cards/ThumbnailCyberHudCard';
import { ThumbnailCleanEnterpriseCard } from './cards/ThumbnailCleanEnterpriseCard';
import { ThumbnailGamingRdpCard } from './cards/ThumbnailGamingRdpCard';
import { ThumbnailSplitCard } from './cards/ThumbnailSplitCard';
import { ThumbnailFloatingCard } from './cards/ThumbnailFloatingCard';
import { ThumbnailEcommerceCard } from './cards/ThumbnailEcommerceCard';
import { Style1CyberSlate } from './cards/Style1CyberSlate';
import { Style2ImmersiveBackdrop } from './cards/Style2ImmersiveBackdrop';
import { Style3EnterpriseSpec } from './cards/Style3EnterpriseSpec';
import { Style4CompactMarketplace } from './cards/Style4CompactMarketplace';
import {
  MobileTwoGridNoButtonCard,
  MobileTwoGridCyberCard,
  MobileTwoGridEcommerceCard,
  MobileTwoGridSlateCard,
  MobileTwoGridScarcityCard,
} from './cards/mobile/MobileTwoGridCards';
import { Sliders, Copy, Check, Sparkles, MousePointerClick } from 'lucide-react';

interface CustomizerProps {
  product: Product;
  currency: 'IDR' | 'USD';
  billingPeriod: 'monthly' | 'yearly';
  onOrder: (product: Product) => void;
  showOrderButton: boolean;
  onToggleOrderButton: (show: boolean) => void;
}

export const CardCustomizer: React.FC<CustomizerProps> = ({
  product,
  currency,
  billingPeriod,
  onOrder,
  showOrderButton,
  onToggleOrderButton,
}) => {
  const [selectedBaseStyle, setSelectedBaseStyle] = useState<string>('thumb_top');
  const [accentColor, setAccentColor] = useState<'emerald' | 'cyan' | 'blue' | 'amber'>('emerald');
  const [borderRadius, setBorderRadius] = useState<'rounded-lg' | 'rounded-2xl' | 'rounded-3xl'>('rounded-2xl');
  const [copied, setCopied] = useState(false);

  const getTailwindSnippet = () => {
    if (selectedBaseStyle === 'm_two_grid_nobtn' || (selectedBaseStyle.startsWith('m_two_grid') && !showOrderButton)) {
      return `<!-- Kotak Box NodeKPT: Mobile 2-Grid TANPA Tombol "Pesan" (Full Clickable Card) -->
<div class="grid grid-cols-2 gap-2.5">
  <a href="/order/${product.id}" class="group flex flex-col justify-between bg-zinc-900 border border-zinc-800 ${borderRadius} p-2.5 hover:border-emerald-500/50 active:scale-[0.98] transition-all">
    <div>
      <div class="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-zinc-950 mb-2">
        <img src="${product.image}" class="w-full h-full object-cover" />
        <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-emerald-400">VPS</span>
        <span class="absolute bottom-1 right-1 px-1 bg-black/65 rounded text-[9px] text-white">${product.location.flag} ${product.location.pingMs}ms</span>
      </div>
      <h3 class="text-xs font-bold text-white line-clamp-2 leading-tight">${product.name}</h3>
      <div class="grid grid-cols-2 gap-1 my-2 text-[10px] font-mono">
        <div class="p-1 bg-zinc-950 rounded text-center text-zinc-300">${product.specs.cpu.split(' ')[0]}</div>
        <div class="p-1 bg-zinc-950 rounded text-center text-zinc-300">${product.specs.ram.split(' ')[0]}</div>
      </div>
    </div>
    <!-- Harga & Info Stok (Tanpa Tombol Pesan) -->
    <div class="pt-2 border-t border-zinc-800/80">
      <div class="text-xs font-extrabold font-mono text-emerald-400">Rp ${product.pricing.monthlyIdr.toLocaleString('id-ID')}<span class="text-[9px] text-zinc-500">/bln</span></div>
      <div class="flex items-center justify-between text-[9px] text-zinc-400 mt-1 pt-1 border-t border-zinc-800/40">
        <span class="text-amber-400 font-semibold">★ 4.9</span>
        <span>${product.soldCount} terjual</span>
        <span class="text-zinc-300 font-mono">Sisa ${product.stock}</span>
      </div>
    </div>
  </a>
</div>`;
    }

    if (selectedBaseStyle === 'm_two_grid_cyber') {
      return `<!-- Kotak Box NodeKPT: Mobile 2-Grid Cyber (16:10 Thumbnail) -->
<div class="grid grid-cols-2 gap-2.5">
  <div class="flex flex-col justify-between bg-zinc-900 border border-zinc-800 ${borderRadius} p-2.5 hover:border-emerald-500/50">
    <div class="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-zinc-950 mb-2">
      <img src="${product.image}" class="w-full h-full object-cover" />
      <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-emerald-400">VPS</span>
      <span class="absolute bottom-1 right-1 px-1 bg-black/60 rounded text-[9px] text-white">${product.location.flag} ${product.location.pingMs}ms</span>
    </div>
    <h3 class="text-xs font-bold text-white line-clamp-2 leading-tight">${product.name}</h3>
    <div class="grid grid-cols-2 gap-1 my-2 text-[10px] font-mono">
      <div class="p-1 bg-zinc-950 rounded text-center text-zinc-300">${product.specs.cpu.split(' ')[0]}</div>
      <div class="p-1 bg-zinc-950 rounded text-center text-zinc-300">${product.specs.ram.split(' ')[0]}</div>
    </div>
    <div class="pt-2 border-t border-zinc-800 flex items-center justify-between">
      <div class="text-xs font-bold font-mono text-white">Rp 250rb<span class="text-[9px] text-zinc-500">/bln</span></div>
      <button class="min-h-[30px] px-2.5 py-1 rounded-lg bg-emerald-500 text-zinc-950 font-bold text-[10px]">Pesan ↗</button>
    </div>
  </div>
</div>`;
    }

    if (!showOrderButton) {
      return `<!-- Kotak Box NodeKPT Desktop TANPA Tombol "Pesan" (Full Clickable Card) -->
<a href="/order/${product.id}" class="group relative flex flex-col justify-between bg-zinc-900 border border-zinc-800 ${borderRadius} overflow-hidden transition-all duration-300 hover:border-${accentColor}-500/50 hover:shadow-xl hover:-translate-y-1 cursor-pointer">
  <div class="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
    <img src="${product.image}" alt="${product.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
    <div class="absolute inset-0 bg-gradient-to-t from-zinc-900 via-transparent to-black/30"></div>
    <div class="absolute top-3 left-3 right-3 flex items-center justify-between">
      <span class="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-semibold text-white uppercase">${product.categoryLabel}</span>
      <span class="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-xs text-zinc-200">${product.location.flag} ${product.location.city} · ${product.location.pingMs}ms</span>
    </div>
  </div>

  <div class="p-5 flex-1 flex flex-col justify-between">
    <div>
      <h3 class="text-lg font-bold text-white group-hover:text-${accentColor}-400 transition-colors">${product.name}</h3>
      <p class="mt-1 text-xs text-zinc-400">${product.description}</p>
      <div class="grid grid-cols-2 gap-2 my-4 text-xs font-mono">
        <div class="p-2 rounded bg-zinc-950 border border-zinc-800">CPU: ${product.specs.cpu.split('(')[0]}</div>
        <div class="p-2 rounded bg-zinc-950 border border-zinc-800">RAM: ${product.specs.ram}</div>
        <div class="p-2 rounded bg-zinc-950 border border-zinc-800">Disk: ${product.specs.storage}</div>
        <div class="p-2 rounded bg-zinc-950 border border-zinc-800">Port: ${product.specs.portSpeed}</div>
      </div>
    </div>

    <!-- Bottom Price & Stock Info (Tanpa Tombol Pesan) -->
    <div class="pt-4 border-t border-zinc-800 flex items-center justify-between">
      <div>
        <div class="text-xl font-bold font-mono text-white">Rp ${product.pricing.monthlyIdr.toLocaleString('id-ID')}</div>
        <div class="text-[11px] text-zinc-400">/ bulan</div>
      </div>
      <div class="text-right text-xs font-mono">
        <div class="text-${accentColor}-400 font-semibold">Sisa ${product.stock} unit</div>
        <div class="text-[11px] text-zinc-500">${product.soldCount} terjual</div>
      </div>
    </div>
  </div>
</a>`;
    }

    return `<!-- Kotak Box NodeKPT (${selectedBaseStyle}) -->
<div class="relative flex flex-col justify-between bg-zinc-900/95 border border-zinc-800 ${borderRadius} p-6 transition-all duration-300 hover:border-${accentColor}-500/50 hover:shadow-xl hover:-translate-y-1">
  <div class="flex items-center justify-between pb-3 border-b border-zinc-800">
    <span class="text-xs font-semibold px-2.5 py-1 rounded-md text-${accentColor}-400 bg-${accentColor}-950/60 border border-${accentColor}-800/40">${product.categoryLabel}</span>
    <span class="text-xs text-zinc-400">${product.location.flag} ${product.location.city} · ${product.location.pingMs}ms</span>
  </div>
  <h3 class="mt-4 text-xl font-bold text-white tracking-tight">${product.name}</h3>
  <div class="grid grid-cols-2 gap-2 my-4 text-xs font-mono">
    <div class="p-2 bg-zinc-950 rounded border border-zinc-800/60">CPU: ${product.specs.cpu.split('(')[0]}</div>
    <div class="p-2 bg-zinc-950 rounded border border-zinc-800/60">RAM: ${product.specs.ram}</div>
  </div>
  <div class="pt-4 border-t border-zinc-800 flex items-center justify-between">
    <div class="text-2xl font-bold font-mono text-white">Rp ${product.pricing.monthlyIdr.toLocaleString('id-ID')}</div>
    <button class="px-4 py-2.5 rounded-xl bg-${accentColor}-500 hover:bg-${accentColor}-400 text-zinc-950 font-bold text-sm">Pesan ↗</button>
  </div>
</div>`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getTailwindSnippet());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
          <Sliders className="w-4 h-4" />
          <span>Interactive Box Studio</span>
        </div>
        <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
          Card Studio: Kustomisasi Kotak Box (Dengan / Tanpa Tombol "Pesan")
        </h2>
        <p className="mt-1 text-sm text-zinc-300 max-w-3xl leading-relaxed">
          Ubah opsi tombol Pesan, warna aksen, kelengkungan sudut (radius), dan gaya dasar secara langsung. Salin kode Tailwind CSS yang dihasilkan untuk dipasang di <code>nodekpt.com</code>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Controls (5 Cols) */}
        <div className="lg:col-span-5 bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6 space-y-6">
          <h3 className="text-base font-bold text-white flex items-center gap-2 border-b border-zinc-800 pb-3">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <span>Pengaturan Desain Box</span>
          </h3>

          {/* Toggle Show / Hide Order Button */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2 flex items-center gap-1.5">
              <MousePointerClick className="w-3.5 h-3.5 text-emerald-400" />
              <span>1. Opsi Tombol "Pesan":</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onToggleOrderButton(false)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  !showOrderButton
                    ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold text-emerald-400">✨ Tanpa Tombol "Pesan"</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Klik kartu langsung · Bersih</div>
              </button>

              <button
                onClick={() => onToggleOrderButton(true)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  showOrderButton
                    ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold text-white">🔘 Pakai Tombol "Pesan"</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Tampilkan tombol CTA bawah</div>
              </button>
            </div>
          </div>

          {/* Base Style Selection */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">
              2. Pilih Model Dasar Kotak:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setSelectedBaseStyle('m_two_grid_nobtn');
                  onToggleOrderButton(false);
                }}
                className={`col-span-2 p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'm_two_grid_nobtn'
                    ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-emerald-400 mb-0.5">📱 2-Grid: Tanpa Tombol "Pesan" (Clean Feed ⭐)</div>
                <div className="text-[11px] text-zinc-400">Desain khusus 2-kolom HP full-tap tanpa tombol</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('m_two_grid_cyber')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'm_two_grid_cyber'
                    ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-emerald-400 mb-0.5">📱 2-Grid: Cyber ⭐</div>
                <div className="text-[11px] text-zinc-400">16:10 Thumbnail + micro chips</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('m_two_grid_ecom')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'm_two_grid_ecom'
                    ? 'border-sky-500 bg-sky-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-sky-400 mb-0.5">📱 2-Grid: E-Commerce</div>
                <div className="text-[11px] text-zinc-400">1:1 Square + Harga coret</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('thumb_top')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'thumb_top'
                    ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-white mb-0.5">Desktop: Top Banner ⭐</div>
                <div className="text-[11px] text-zinc-400">16:10 Foto atas + bodi spek</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('thumb_bento')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'thumb_bento'
                    ? 'border-violet-500 bg-violet-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-white mb-0.5">Desktop: Bento Grid ✨</div>
                <div className="text-[11px] text-zinc-400">Tile modular Apple/Vercel</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('thumb_cyber_hud')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'thumb_cyber_hud'
                    ? 'border-cyan-500 bg-cyan-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-white mb-0.5">Desktop: Cyber HUD ⚡</div>
                <div className="text-[11px] text-zinc-400">Telemetry developer console</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('thumb_clean_ent')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'thumb_clean_ent'
                    ? 'border-zinc-400 bg-zinc-800 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-white mb-0.5">Desktop: Enterprise 🏛️</div>
                <div className="text-[11px] text-zinc-400">Monokrom platinum B2B</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('thumb_ecommerce')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'thumb_ecommerce'
                    ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-white mb-0.5">Desktop: E-Commerce</div>
                <div className="text-[11px] text-zinc-400">Foto kotak + rating & diskon</div>
              </button>

              <button
                onClick={() => setSelectedBaseStyle('style1')}
                className={`p-3 text-left rounded-xl border text-xs transition-all ${
                  selectedBaseStyle === 'style1'
                    ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="font-bold text-white mb-0.5">Non-Foto: Cyber Slate</div>
                <div className="text-[11px] text-zinc-400">Glassmorphism & spec chip</div>
              </button>
            </div>
          </div>

          {/* Accent Color Theme */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">
              3. Warna Aksen (Accent Color):
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['emerald', 'cyan', 'blue', 'amber'] as const).map((color) => (
                <button
                  key={color}
                  onClick={() => setAccentColor(color)}
                  className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                    accentColor === color ? 'border-emerald-500 bg-emerald-950/30' : 'border-zinc-800 bg-zinc-950'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full ${
                      color === 'emerald'
                        ? 'bg-emerald-400'
                        : color === 'cyan'
                        ? 'bg-cyan-400'
                        : color === 'blue'
                        ? 'bg-blue-500'
                        : 'bg-amber-400'
                    }`}
                  />
                  <span className="text-[11px] text-zinc-300 font-medium capitalize">{color}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Border Radius */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">
              4. Kelengkungan Sudut (Border Radius):
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setBorderRadius('rounded-lg')}
                className={`p-2.5 rounded-xl border text-center transition-all ${
                  borderRadius === 'rounded-lg' ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold' : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                <div className="text-xs font-medium">Sharp (8px)</div>
                <div className="text-[10px] text-zinc-500 font-mono">rounded-lg</div>
              </button>

              <button
                onClick={() => setBorderRadius('rounded-2xl')}
                className={`p-2.5 rounded-xl border text-center transition-all ${
                  borderRadius === 'rounded-2xl' ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold' : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                <div className="text-xs font-medium">Modern (16px)</div>
                <div className="text-[10px] text-zinc-500 font-mono">rounded-2xl</div>
              </button>

              <button
                onClick={() => setBorderRadius('rounded-3xl')}
                className={`p-2.5 rounded-xl border text-center transition-all ${
                  borderRadius === 'rounded-3xl' ? 'border-emerald-500 bg-emerald-950/30 text-white font-semibold' : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                <div className="text-xs font-medium">Bold (24px)</div>
                <div className="text-[10px] text-zinc-500 font-mono">rounded-3xl</div>
              </button>
            </div>
          </div>

          {/* Copy Button */}
          <div className="pt-2">
            <button
              onClick={handleCopy}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-medium text-xs transition-colors border border-zinc-700"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Tersalin ke Clipboard!' : 'Salin Snippet Tailwind CSS'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Live Interactive Card Preview (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800/80">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800/80 px-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-300">
                  Live Preview ({showOrderButton && selectedBaseStyle !== 'm_two_grid_nobtn' ? 'Dengan Tombol Pesan' : 'Tanpa Tombol Pesan — Klik Kartu'})
                </span>
              </div>
              <span className="text-xs text-zinc-400 font-mono">
                {product.name}
              </span>
            </div>

            <div className="max-w-md mx-auto py-2">
              {selectedBaseStyle === 'm_two_grid_nobtn' && (
                <div className="max-w-[240px] mx-auto">
                  <MobileTwoGridNoButtonCard
                    product={product}
                    billingPeriod={billingPeriod}
                    currency={currency}
                    onOrder={onOrder}
                  />
                </div>
              )}
              {selectedBaseStyle === 'm_two_grid_cyber' && (
                <div className="max-w-[240px] mx-auto">
                  <MobileTwoGridCyberCard
                    product={product}
                    billingPeriod={billingPeriod}
                    currency={currency}
                    onOrder={onOrder}
                    showOrderButton={showOrderButton}
                  />
                </div>
              )}
              {selectedBaseStyle === 'm_two_grid_ecom' && (
                <div className="max-w-[240px] mx-auto">
                  <MobileTwoGridEcommerceCard
                    product={product}
                    billingPeriod={billingPeriod}
                    currency={currency}
                    onOrder={onOrder}
                    showOrderButton={showOrderButton}
                  />
                </div>
              )}
              {selectedBaseStyle === 'm_two_grid_slate' && (
                <div className="max-w-[240px] mx-auto">
                  <MobileTwoGridSlateCard
                    product={product}
                    billingPeriod={billingPeriod}
                    currency={currency}
                    onOrder={onOrder}
                    showOrderButton={showOrderButton}
                  />
                </div>
              )}
              {selectedBaseStyle === 'm_two_grid_scarcity' && (
                <div className="max-w-[240px] mx-auto">
                  <MobileTwoGridScarcityCard
                    product={product}
                    billingPeriod={billingPeriod}
                    currency={currency}
                    onOrder={onOrder}
                    showOrderButton={showOrderButton}
                  />
                </div>
              )}
              {selectedBaseStyle === 'thumb_top' && (
                <ThumbnailTopBannerCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  accentColor={accentColor}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'thumb_bento' && (
                <ThumbnailBentoGridCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'thumb_cyber_hud' && (
                <ThumbnailCyberHudCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'thumb_clean_ent' && (
                <ThumbnailCleanEnterpriseCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'thumb_gaming_rdp' && (
                <ThumbnailGamingRdpCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'thumb_split' && (
                <ThumbnailSplitCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'thumb_floating' && (
                <ThumbnailFloatingCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'thumb_ecommerce' && (
                <ThumbnailEcommerceCard
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'style1' && (
                <Style1CyberSlate
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  accentColor={accentColor}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'style2' && (
                <Style2ImmersiveBackdrop
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'style3' && (
                <Style3EnterpriseSpec
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
              {selectedBaseStyle === 'style4' && (
                <Style4CompactMarketplace
                  product={product}
                  billingPeriod={billingPeriod}
                  currency={currency}
                  onOrder={onOrder}
                  borderRadius={borderRadius}
                  showOrderButton={showOrderButton}
                />
              )}
            </div>
          </div>

          {/* Design Rationale Advice for NodeKPT */}
          <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 space-y-3">
            <div className="font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>Tips Penggunaan Kartu Tanpa Tombol "Pesan" di nodekpt.com:</span>
            </div>
            <ul className="space-y-1.5 list-disc pl-5 text-zinc-400 leading-relaxed">
              <li>
                <strong className="text-zinc-200">Bungkus seluruh kartu dengan tag <code>&lt;a href="..."&gt;</code> atau <code>onClick</code>:</strong> Dengan menjadikan seluruh kartu sebagai area klik, pengunjung di HP maupun desktop bisa langsung menekan gambar, judul, atau harga untuk masuk ke halaman konfigurasi server.
              </li>
              <li>
                <strong className="text-zinc-200">Tampilkan Sisa Stok & Terjual di sebelah Harga:</strong> Ruang yang tadinya dipakai oleh tombol "Pesan" kini bisa diisi informasi ketersediaan unit (misal: <code>Sisa 5 unit · 84 terjual</code>) sehingga kartu tetap seimbang dan informatif.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
