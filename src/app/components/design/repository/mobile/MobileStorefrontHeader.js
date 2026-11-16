'use client';
/* eslint-disable -- Generated from the original MobileSimulator phone header and categories. */
import React from 'react';
import { Sun, Moon } from 'lucide-react';
export function MobileStorefrontHeader({ effectiveLight, setThemeOverride, mobileCategory, setMobileCategory, categories, labels, showHeader = true }) {
    const mutedText = effectiveLight ? 'text-ryusan-gray' : 'text-slate-300';
    return (<>              {/* Mobile App Header */}
              {showHeader && <div data-mobile-header-style="compact" className={`px-4 py-2.5 border-b flex items-center justify-between transition-colors ${effectiveLight
            ? 'bg-white border-slate-200/80'
            : 'bg-[#0f2341] border-white/10'}`}>
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-ryusan-blue to-ryusan-blue-dark text-white font-black flex items-center justify-center text-xs shadow-sm">
                    N
                  </span>
                  <div>
                    <span className="text-sm font-extrabold leading-none block">
                      NodeKPT<span className="text-ryusan-orange">.com</span>
                    </span>
                    <span className={`text-[9px] font-mono ${mutedText}`}>
                      {effectiveLight ? labels.lightTheme : labels.darkTheme}
                    </span>
                  </div>
                </div>

                {/* Quick Theme Toggle Inside Phone Screen */}
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setThemeOverride(effectiveLight ? 'navy' : 'light')} className={`p-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${effectiveLight
            ? 'bg-[#f5f9fc] border-slate-200 text-ryusan-dark'
            : 'bg-[#0a1628] border-white/15 text-white'}`} aria-label={labels.toggleTheme}>
                    {effectiveLight ? (<Sun className="w-3 h-3 text-ryusan-orange"/>) : (<Moon className="w-3 h-3 text-cyan-300"/>)}
                    <span>{effectiveLight ? labels.light : labels.dark}</span>
                  </button>
                </div>
              </div>}

              {/* Mobile Category Scroller */}
              <div className={`px-3 py-2 border-b overflow-x-auto flex items-center gap-1.5 scrollbar-none transition-colors ${effectiveLight
            ? 'bg-white/80 border-slate-200/70'
            : 'bg-[#0a1628] border-white/10'}`}>
                {categories.map((c) => (<button key={c.id} type="button" onClick={() => setMobileCategory(c.id)} aria-pressed={mobileCategory === c.id} className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${mobileCategory === c.id
                ? 'bg-ryusan-blue text-white shadow-sm'
                : effectiveLight
                    ? 'bg-[#f5f9fc] text-ryusan-gray border border-slate-200'
                    : 'bg-[#0f2341] text-slate-300 border border-white/10'}`}>
                    {c.label}
                  </button>))}
              </div>

    </>);
}
