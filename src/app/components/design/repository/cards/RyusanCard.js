'use client';
import React from 'react';
import CatalogImage from '../../CatalogImage';
import s from './ryusan-card.module.css';
import { BadgeCheck, Star, Cpu, Server, } from 'lucide-react';
import RepositoryPromo from '../../RepositoryPromo';
import RyusanPrice from '../../RyusanPrice';
import { catalogDiscount } from '../../../../lib/repositoryUpdate';
import { useDealEndNow } from '../../../promo/PromoBits';
export const RyusanCard = ({ product, billingPeriod, currency, onOrder, showOrderButton = true, variant = 'light', discountStyle = 'none', compactPromo = false, }) => {
    const now = useDealEndNow(product.deal);
    const promo = catalogDiscount(product, now);
    const isLight = variant === 'light';
    if (!promo)
        discountStyle = 'none';
    return (<div data-discount-style={discountStyle === 'neon_purple_glow' ? discountStyle : undefined} data-discount-saving={discountStyle === 'neon_purple_glow' ? promo?.saving : undefined} onClick={() => onOrder(product)} className={`${s.card} group rounded-2xl overflow-hidden border transition-all duration-300 hover-lift cursor-pointer flex flex-col justify-between ${isLight
            ? 'bg-white border-gray-100 hover:border-ryusan-blue/30 hover:shadow-xl text-ryusan-dark'
            : 'bg-[#0f2341] border-white/10 hover:border-ryusan-blue-light/50 hover:shadow-xl text-white'}`}>
      {/* Uniform thumbnail frame preserves the original image without cropping */}
      <div>
        <div data-mobile-thumbnail="header" style={{ aspectRatio: 'var(--design-ratio, 16 / 10)' }} className={`relative overflow-hidden ${isLight ? 'bg-ryusan-blue-pale' : 'bg-[#0a1628]'}`}>
          <CatalogImage data-product-thumbnail src={product.image} alt={product.name} referrerPolicy="no-referrer" className="absolute inset-0 block w-full h-full" style={{ objectFit: 'contain' }}/>
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15"/>

          {/* Top Left Category Pill (ryusan.id style) */}
          <div className="absolute top-3 left-3">
            <span className="bg-ryusan-dark/85 backdrop-blur-sm text-white text-xs font-medium px-3 py-1 rounded-full capitalize">
              {product.categoryLabel}
            </span>
          </div>

          {/* Top Right Condition / Promo Pill (ryusan.id Blue or Orange) */}
          <div className="absolute top-3 right-3">
            <span className={`text-xs font-semibold px-3 py-1 rounded-full shadow-sm ${product.popular
            ? 'bg-ryusan-orange text-ryusan-dark'
            : 'bg-ryusan-blue text-white'}`}>
              {product.statusLabel ?? "Lihat detail"}
            </span>
          </div>

          {/* Bottom Location & Latency Pill */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 bg-ryusan-dark/80 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded-lg">
              <span>{product.location.flag}</span>
              <span>{product.location.city}</span>
              <span className="text-white/50">·</span>
              <span className="text-emerald-400 font-mono font-semibold">
                {product.location.pingMs}ms
              </span>
            </span>
          </div>
        </div>

        {/* Card Body — ryusan.id p-5 layout fused with NodeKPT specs */}
        <div className={s.body} data-ryusan-body>
          {/* MODEL 1: DUAL PILL BADGES ABOVE TITLE (Matching Gambar 1) */}


          <h3 className={`${s.title} font-bold text-lg mb-1.5 line-clamp-2 group-hover:text-ryusan-blue transition-colors ${isLight ? 'text-ryusan-dark' : 'text-white'}`}>
            {product.name}
          </h3>
          

          {/* Fused NodeKPT Hardware Spec Grid inside Ryusan Card */}
          <div className={s.specs}>
            <div className={`${s.spec} rounded-xl flex items-center gap-2 text-xs ${isLight
            ? 'bg-ryusan-light border border-blue-100/80 text-ryusan-dark'
            : 'bg-[#0a1628]/80 border border-white/10 text-slate-200'}`}>
              <Cpu className="w-3.5 h-3.5 text-ryusan-blue shrink-0"/>
              <span className="font-medium truncate">{product.specs.cpu.split('(')[0]}</span>
            </div>
            <div className={`${s.spec} rounded-xl flex items-center gap-2 text-xs ${isLight
            ? 'bg-ryusan-light border border-blue-100/80 text-ryusan-dark'
            : 'bg-[#0a1628]/80 border border-white/10 text-slate-200'}`}>
              <Server className="w-3.5 h-3.5 text-ryusan-blue shrink-0"/>
              <span className="font-medium truncate">{product.specs.ram}</span>
            </div>
            
            
          </div>

          {/* Exact ryusan.id Seller / Verified Row */}
          <div className={`${s.seller} flex items-center border-b ${isLight ? 'border-gray-100' : 'border-white/10'}`}>
            <div className={`${s.avatar} rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${isLight
            ? 'bg-ryusan-blue/10 text-ryusan-blue'
            : 'bg-ryusan-blue text-white'}`}>
              N
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-1">
                <span className={`text-sm font-semibold truncate ${isLight ? 'text-ryusan-dark' : 'text-white'}`}>{product.sellerLabel ?? "\u2014"}</span>
                {product.verified === false ? <Server className="w-4 h-4 text-ryusan-blue shrink-0 fill-ryusan-blue/15"/> : <BadgeCheck className="w-4 h-4 text-ryusan-blue shrink-0 fill-ryusan-blue/15"/>}
              </div>
              <div className={`${s.metadata} ${isLight ? 'text-ryusan-gray' : 'text-slate-400'}`} data-ryusan-seller-details>
                <span><Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400"/>{product.ratingLabel ?? '\u2014'}</span>
                <span>{product.soldCount ?? 0} terjual</span>
                <span className="text-emerald-700 dark:text-emerald-400">{product.slaLabel || 'Info layanan'}</span>
              </div>
            </div>
          </div>

          {/* =====================================================================
            INLINE DISCOUNT SECTION IN LOWER CARD BODY (Area "Daerah Sini")
            Placed right between NodeKPT Official and Price Footer
        ===================================================================== */}
          <div data-ryusan-promo>
            {discountStyle !== 'neon_purple_glow' && <RepositoryPromo product={product} style={discountStyle} dark={!isLight} compact/>}
          </div>
        </div>
      </div>

      {/* =====================================================================
            FOOTER — PRICE & "BELI" BUTTON AREA (Adapts to active discount style)
        ===================================================================== */}
      <RyusanPrice product={product} promo={promo} discountStyle={discountStyle} isLight={isLight} showOrderButton={showOrderButton} onOrder={onOrder}/>
    </div>);
};
