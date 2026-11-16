// Marketplace presentation is independent of the homepage. Missing preferences
// retain the published design, including designs saved before these controls.
export function marketplaceDesign(config) {
  const out = { ...config };
  const desktop = config.marketplaceCardStyle || 'inherit';
  const mobile = config.marketplaceMobileCardStyle || 'inherit';
  if (desktop !== 'inherit' || mobile !== 'inherit'
    || (config.marketplaceColumns !== undefined && config.marketplaceColumns !== 'inherit')
    || (config.marketplaceImageSource !== undefined && config.marketplaceImageSource !== 'inherit')) {
    out.template = 'studio';
    // A classic site's inactive Studio preferences must not suddenly apply to
    // the other device when only one marketplace card model is changed.
    if (config.template !== 'studio') {
      out.desktopCardStyle = 'inherit';
      out.mobileCardStyle = 'inherit';
    }
  }
  if (desktop !== 'inherit') {
    out.desktopCardStyle = desktop === 'classic' ? 'inherit' : desktop;
    if (desktop === 'classic') out.cardStyle = 'catalog';
  }
  if (mobile !== 'inherit') out.mobileCardStyle = mobile;
  if (config.marketplaceColumns !== undefined && config.marketplaceColumns !== 'inherit') {
    out.desktopColumns = config.marketplaceColumns;
    if (Number.isInteger(config.marketplaceColumns)) out.desktopColumnsMode = 'fixed';
  }
  if (['product', 'category'].includes(config.marketplaceImageSource)) {
    out.useProductImages = config.marketplaceImageSource === 'product';
    out.thumbnails = true;
  }
  return out;
}
