'use client';
/* eslint-disable -- Generated from the original MobileSimulator intro panel. */
import React from 'react';
import { Grid, List, Sun, Moon, MousePointerClick } from 'lucide-react';
export function MobileSimulatorControls({ mobileStyle, setMobileStyle, effectiveLight, setThemeOverride, showOrderButton, onToggleOrderButton, disabled }) {
    const surfaceCard = effectiveLight
        ? 'bg-white border-slate-200/90 text-ryusan-dark shadow-sm'
        : 'bg-[#0f2341] border-white/10 text-white shadow-xl';
    const subBox = effectiveLight
        ? 'bg-[#f5f9fc] border-slate-200/80 text-ryusan-dark'
        : 'bg-[#0a1628] border-white/10 text-slate-100';
    const mutedText = effectiveLight ? 'text-ryusan-gray' : 'text-slate-300';
    return (<div className={`p-6 md:p-8 rounded-3xl border transition-colors ${surfaceCard}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-ryusan-blue uppercase tracking-wider mb-2">
              <Grid className="w-4 h-4 text-ryusan-orange"/>
              <span>
                Simulator Mobile HP ({effectiveLight ? 'Mode Terang Aktif' : 'Mode Navy Aktif'})
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">
              Desain Kotak Box Mobile (2 Kolom & 1 Kolom)
            </h2>
            <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
              Layar HP di bawah beserta seluruh <strong>10 model kartu mobile</strong> kini otomatis mengikuti <strong>Mode Terang</strong> (putih bersih & biru cerah) maupun <strong>Mode Navy</strong> (biru gelap elegan). Anda juga bisa menguji opsi <strong>Tanpa Tombol "Pesan"</strong> atau <strong>Dengan Tombol "Pesan"</strong>.
            </p>

            {/* Controls Row: Theme Mode + Button Mode Switcher */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {/* Theme Switcher inside Mobile Simulator */}
              <div className={`inline-flex items-center gap-1 p-1.5 rounded-xl border ${subBox}`}>
                <span className={`text-[11px] font-bold px-2 ${mutedText}`}>Tema Layar HP:</span>
                <button type="button" onClick={() => setThemeOverride('light')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${effectiveLight
            ? 'bg-ryusan-blue text-white shadow-sm'
            : 'opacity-75 hover:opacity-100'}`} disabled={disabled} aria-pressed={effectiveLight}>
                  <Sun className="w-3.5 h-3.5 text-amber-300"/>
                  <span>Mode Terang</span>
                </button>
                <button type="button" onClick={() => setThemeOverride('navy')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${!effectiveLight
            ? 'bg-ryusan-blue text-white shadow-sm'
            : 'opacity-75 hover:opacity-100'}`} disabled={disabled} aria-pressed={!effectiveLight}>
                  <Moon className="w-3.5 h-3.5"/>
                  <span>Mode Navy</span>
                </button>
              </div>

              {/* Global Button Mode Switcher */}
              <div className={`inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl border ${subBox}`}>
                <span className={`text-[11px] font-bold px-2 flex items-center gap-1 ${mutedText}`}>
                  <MousePointerClick className="w-3.5 h-3.5 text-ryusan-orange"/>
                  <span>Tombol:</span>
                </span>
                <button type="button" onClick={() => onToggleOrderButton(false)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${!showOrderButton
            ? 'bg-ryusan-orange text-white shadow-sm'
            : 'opacity-75 hover:opacity-100'}`} disabled={disabled} aria-pressed={!showOrderButton}>
                  ✨ Tanpa Tombol "Pesan"
                </button>
                <button type="button" onClick={() => {
            onToggleOrderButton(true);
            if (mobileStyle === 'two_grid_nobtn') {
                setMobileStyle('two_grid_ryusan');
            }
        }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${showOrderButton && mobileStyle !== 'two_grid_nobtn'
            ? 'bg-ryusan-blue text-white shadow-sm'
            : 'opacity-75 hover:opacity-100'}`} disabled={disabled} aria-pressed={showOrderButton && mobileStyle !== 'two_grid_nobtn'}>
                  🔘 Pakai Tombol "Pesan"
                </button>
              </div>
            </div>
          </div>

          {/* Quick Style Selector (10 Mobile Card Styles) */}
          <div className={`p-4 rounded-2xl border flex flex-col gap-2.5 shrink-0 w-full lg:w-[360px] ${subBox}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-ryusan-blue uppercase tracking-wider">
                Pilih Tampilan Kartu HP:
              </span>
              <span className={`text-[10px] font-mono ${mutedText}`}>10 Opsi Tersedia</span>
            </div>

            {/* 2-Grid Options Category */}
            <div>
              <div className={`text-[10px] font-bold uppercase mb-1.5 flex items-center gap-1 ${mutedText}`}>
                <Grid className="w-3 h-3 text-ryusan-orange"/>
                <span>Pilihan 2 Kolom (2-Grid Mobile):</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-xs mb-1.5">
                <button type="button" onClick={() => setMobileStyle('two_grid_ryusan')} className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${mobileStyle === 'two_grid_ryusan'
            ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
            : `${surfaceCard} hover:border-ryusan-blue/50`}`} disabled={disabled} aria-pressed={mobileStyle === 'two_grid_ryusan'}>
                  <div className="truncate">2-Grid: Ryusan ⭐</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Header biru + bersih
                  </div>
                </button>

                <button type="button" onClick={() => {
            setMobileStyle('two_grid_nobtn');
            onToggleOrderButton(false);
        }} className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${mobileStyle === 'two_grid_nobtn'
            ? 'bg-ryusan-orange text-white border-ryusan-orange shadow-sm'
            : `${surfaceCard} hover:border-ryusan-orange/50`}`} disabled={disabled} aria-pressed={mobileStyle === 'two_grid_nobtn'}>
                  <div className="truncate">✨ 2-Grid: No-Btn</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Tanpa tombol pesan
                  </div>
                </button>

                <button type="button" onClick={() => setMobileStyle('two_grid_cyber')} className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${mobileStyle === 'two_grid_cyber'
            ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
            : `${surfaceCard} hover:border-ryusan-blue/50`}`} disabled={disabled} aria-pressed={mobileStyle === 'two_grid_cyber'}>
                  <div className="truncate">2-Grid: Cyber</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    16:10 Thumbnail + chips
                  </div>
                </button>

                <button type="button" onClick={() => setMobileStyle('two_grid_ecom')} className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${mobileStyle === 'two_grid_ecom'
            ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
            : `${surfaceCard} hover:border-ryusan-blue/50`}`} disabled={disabled} aria-pressed={mobileStyle === 'two_grid_ecom'}>
                  <div className="truncate">2-Grid: E-Comm</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Kotak 1:1 + diskon
                  </div>
                </button>

                <button type="button" onClick={() => setMobileStyle('two_grid_slate')} className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${mobileStyle === 'two_grid_slate'
            ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
            : `${surfaceCard} hover:border-ryusan-blue/50`}`} disabled={disabled} aria-pressed={mobileStyle === 'two_grid_slate'}>
                  <div className="truncate">2-Grid: Minimal</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Spek padat & rapi
                  </div>
                </button>

                <button type="button" onClick={() => setMobileStyle('two_grid_scarcity')} className={`px-2.5 py-2 rounded-xl font-bold transition-all text-left cursor-pointer border ${mobileStyle === 'two_grid_scarcity'
            ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
            : `${surfaceCard} hover:border-ryusan-blue/50`}`} disabled={disabled} aria-pressed={mobileStyle === 'two_grid_scarcity'}>
                  <div className="truncate">2-Grid: Scarcity</div>
                  <div className="text-[9px] font-normal opacity-80 truncate">
                    Bar stok & flash
                  </div>
                </button>
              </div>
            </div>

            {/* 1-Col & Swipe Options Category */}
            <div className={`pt-2 border-t ${effectiveLight ? 'border-slate-200' : 'border-white/10'}`}>
              <div className={`text-[10px] font-bold uppercase mb-1.5 flex items-center gap-1 ${mutedText}`}>
                <List className="w-3 h-3 text-ryusan-blue"/>
                <span>Pilihan 1 Kolom & Carousel:</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {[
            { id: 'tap_row', label: 'M1. Compact Row' },
            { id: 'bento', label: 'M2. Bento Mobile' },
            { id: 'swipe', label: 'M3. Swipe Carousel' },
            { id: 'quick_add', label: 'M4. Quick E-Comm' },
        ].map((m) => (<button key={m.id} type="button" onClick={() => setMobileStyle(m.id)} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer border ${mobileStyle === m.id
                ? 'bg-ryusan-blue text-white border-ryusan-blue shadow-sm'
                : `${surfaceCard} hover:border-ryusan-blue/50`}`} disabled={disabled} aria-pressed={mobileStyle === m.id}>
                    {m.label}
                  </button>))}
              </div>
            </div>
          </div>
        </div>
      </div>);
}
