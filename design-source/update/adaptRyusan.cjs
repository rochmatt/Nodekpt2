// Replace demo pricing and voucher claims before the existing catalog transformer runs.
module.exports = function adaptRyusan(source) {
  source = source.replace("import { DiscountNotificationStyle } from './ProductDiscountOverlay';", "import { DiscountNotificationStyle } from './ProductDiscountOverlay';\nimport RepositoryPromo from '../../RepositoryPromo';\nimport RyusanPrice from '../../RyusanPrice';\nimport { catalogDiscount } from '../../../../lib/repositoryUpdate';\nimport { useNow } from '../../../promo/PromoBits';");
  const start = source.indexOf('  const basePrice =');
  const end = source.indexOf('\n  return (', start);
  if (start < 0 || end < 0) throw Error('Ryusan preamble boundary changed');
  source = source.slice(0, start) + `  const now = useNow();
  const promo = catalogDiscount(product, now);
  const isLight = variant === 'light';
  if (!promo) discountStyle = 'none';
` + source.slice(end);
  const topStart = source.indexOf("          {discountStyle === 'dual_pill_expiry' && (");
  const topEnd = source.indexOf('\n\n          <h3', topStart);
  if (topStart < 0 || topEnd < 0) throw Error('Ryusan top promotion boundary changed');
  source = source.slice(0, topStart) + source.slice(topEnd);
  const inlineStart = source.indexOf("          {discountStyle === 'coupon_box_inline' && (");
  const inlineEnd = source.indexOf('\n        </div>\n      </div>', inlineStart);
  if (inlineStart < 0 || inlineEnd < 0) throw Error('Ryusan inline promotion boundary changed');
  source = source.slice(0, inlineStart) + `          {discountStyle !== 'neon_purple_glow' && <RepositoryPromo product={product} style={discountStyle} dark={!isLight} />}` + source.slice(inlineEnd);
  source = source.replace(/\{\(discountStyle === 'savings_badge' \|\| discountStyle === 'ribbon_corner'\) && \([\s\S]*?\n            \)\}/, '');
  source = source.replaceAll("/{billingPeriod === 'yearly' ? 'thn' : 'bln'}", '{product.periodLabel}')
    .replaceAll("/ {billingPeriod === 'yearly' ? '1 tahun' : 'bulan'}", '{product.periodLabel}');
  source = source.replace('  return (\n    <div', `  return (\n    <div data-discount-style={discountStyle === 'neon_purple_glow' ? discountStyle : undefined} data-discount-saving={discountStyle === 'neon_purple_glow' ? promo?.saving : undefined}`);
  // No locally claimed voucher is used to alter a production card or checkout price.
  source = source.replace("  discountStyle = 'dual_pill_expiry',", "  discountStyle = 'none',").replace('  claimedVoucher,\n  onClaimVoucher,', '');
  source = source.replace(/\{claimedVoucher && \([\s\S]*?\n              \)\}/g, '').replaceAll('claimedVoucher', 'false');
  const footerStart = source.indexOf("      {discountStyle === 'neon_purple_glow' ? (");
  const footerEnd = source.lastIndexOf('\n    </div>\n  );');
  if (footerStart < 0 || footerEnd <= footerStart) throw Error('Ryusan price footer boundary changed');
  source = source.slice(0, footerStart) + '      <RyusanPrice product={product} promo={promo} discountStyle={discountStyle} isLight={isLight} showOrderButton={showOrderButton} onOrder={onOrder} />' + source.slice(footerEnd);
  // Align thumbnail frames while keeping every edge of the original image visible.
  const imageFrame = 'className={`relative aspect-[4/3] overflow-hidden';
  const imageClasses = 'className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"';
  if (source.split(imageFrame).length !== 2 || source.split(imageClasses).length !== 2) throw Error('Ryusan thumbnail boundary changed');
  source = source.replace(imageFrame, 'style={{ aspectRatio: \'var(--design-ratio, 16 / 10)\' }} className={`relative overflow-hidden')
    .replace(imageClasses, 'className="absolute inset-0 block w-full h-full" style={{ objectFit: \'contain\' }}')
    .replace('Top 4:3 Image Header — Exact ryusan.id proportion & badges', 'Uniform thumbnail frame preserves the original image without cropping');
  // Remove the requested description and specification cells from the card.
  const ts = require('../../node_modules/typescript');
  const parsed = ts.createSourceFile('RyusanCard.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const cells = [];
  const descriptions = [];
  function findCells(node) {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(parsed) === 'p'
      && node.children.some(child => ts.isJsxExpression(child) && child.expression?.getText(parsed) === 'product.description')) {
      descriptions.push({ start: node.getStart(parsed), end: node.end });
      return;
    }
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(parsed) === 'div'
      && node.children.some(child => ts.isJsxElement(child) && child.openingElement.tagName.getText(parsed) === 'span'
        && child.children.some(value => ts.isJsxExpression(value) && ['product.specs.storage', 'product.specs.portSpeed'].includes(value.expression?.getText(parsed))))) {
      cells.push({ start: node.getStart(parsed), end: node.end });
      return;
    }
    ts.forEachChild(node, findCells);
  }
  findCells(parsed);
  if (cells.length !== 2) throw Error('Ryusan specification boundary changed');
  if (descriptions.length !== 1) throw Error('Ryusan description boundary changed');
  for (const cell of [...cells, ...descriptions].sort((a, b) => b.start - a.start)) source = source.slice(0, cell.start) + source.slice(cell.end);
  return source;
};
