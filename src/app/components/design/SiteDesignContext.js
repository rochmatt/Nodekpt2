'use client';

import { createContext, useContext } from 'react';
import { PRODUCT_IMAGE_ASPECT_RATIO } from '../../lib/productImages';
import s from './design.module.css';

export const DEFAULT_DESIGN = {
  template: 'classic', accent: 'blue', theme: 'visitor', heroBackdrop: 'royal_blue',
  heroModel: 'command', heroVisual: 'character', character: 'raka', divider: 'prism_facets',
  characters: ['raka', 'nadia', 'bima', 'sinta'].map(id => ({ id, name: id[0].toUpperCase() + id.slice(1), url: null })),
  characterRotation: { enabled: false, interval: 1, unit: 'hour', characterIds: ['raka', 'nadia', 'bima', 'sinta'] },
  cardStyle: 'catalog', radius: 16, thumbRatio: 'landscape', mobileColumns: 2,
  desktopCardStyle: 'inherit', desktopColumns: 'auto', cardAccent: 'emerald',
  marketplaceCardStyle: 'inherit', marketplaceColumns: 'inherit', marketplaceImageSource: 'inherit',
  marketplaceMobileCardStyle: 'inherit',
  mobileCardStyle: 'inherit', mobileHeaderStyle: 'inherit', mobileQuickMenu: 'inherit', serviceHubModel: 'inherit',
  mobileDiscountStyle: 'inherit', mobileImageSource: 'product', mobileThumbnailFit: 'contain', mobileThumbnailRatio: 'landscape',
  mobileProductCount: 8, mobileMoreStyle: 'inherit',
  mobileProductSource: 'inherit', mobileProductCategories: ['vps', 'bare', 'proxy'], mobileProductKeys: [],
  discountStyle: 'inherit', proxyCardStyle: 'inherit', extendedSectionStyle: 'inherit', belowCatalogStyle: 'inherit', footerStyle: 'inherit',
  mobileTheme: 'inherit', mobileOrderButton: 'inherit',
  thumbnails: true, useProductImages: false, showOrderButton: true, showSpecs: false, showSold: true,
  sections: ['categories', 'products', 'locations', 'benefits', 'steps', 'uses', 'payments', 'sellers', 'faq'],
  images: { vps: '/design/datacenter.webp', proxy: '/design/proxy.webp', bare: '/design/baremetal.webp' },
  heroCopy: { id: { title: '', subtitle: '' }, en: { title: '', subtitle: '' } },
};
const DesignContext = createContext(DEFAULT_DESIGN);
export function SiteDesignProvider({ config, children }) {
  return <DesignContext.Provider value={config || DEFAULT_DESIGN}>{children}</DesignContext.Provider>;
}
export function useSiteDesign() { return useContext(DesignContext); }
export function designAttributes(config) {
  const desktopColumns = Number.isInteger(config.desktopColumns) && config.desktopColumns >= 1 && config.desktopColumns <= 6 ? config.desktopColumns : 'auto';
  return {
    'data-site-design': config.template,
    'data-card-style': config.cardStyle,
    'data-design-theme': config.theme,
    'data-mobile-columns': config.mobileColumns,
    'data-desktop-columns': desktopColumns,
    'data-desktop-column-mode': config.desktopColumnsMode,
    'data-design-specs': config.showSpecs,
    'data-design-sold': config.showSold,
    'data-design-thumbnails': config.thumbnails,
    'data-design-order': config.showOrderButton,
    style: { '--design-accent': ({ blue: '#0064d2', teal: '#0f766e', indigo: '#4f46e5', orange: '#c2410c' })[config.accent] || '#0064d2',
      '--design-radius': `${config.radius}px`, '--design-ratio': config.thumbRatio === 'square' ? '1' : PRODUCT_IMAGE_ASPECT_RATIO,
      '--design-desktop-columns': desktopColumns === 'auto' ? undefined : desktopColumns,
      '--design-desktop-card-min': config.desktopCardStyle === 'thumb_split' || ((!config.desktopCardStyle || config.desktopCardStyle === 'inherit') && config.cardStyle === 'split') ? '560px' : '280px',
      '--design-vps-image': `url("${config.images.vps}")`, '--design-proxy-image': `url("${config.images.proxy}")`, '--design-bare-image': `url("${config.images.bare}")` },
  };
}
export function DesignScope({ children }) {
  const config = useSiteDesign();
  return <div className={s.scope} {...designAttributes(config)}>{children}</div>;
}
export function catalogImage(p, config) {
  const own = config.useProductImages && (p.images?.[0]?.url || p.image);
  if (own) return own.startsWith('/') ? own : /^https?:\/\//i.test(own) ? own : config.images.vps;
  return config.images[p.kind === 'proxy' ? 'proxy' : p.kind === 'bare' ? 'bare' : 'vps'];
}
