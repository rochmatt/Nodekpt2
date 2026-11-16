import { mobileProduct } from './mobileCatalog';

export const DESKTOP_CARD_STYLES = ['ryusan', 'thumb_top', 'thumb_bento', 'thumb_cyber_hud', 'thumb_clean_ent', 'thumb_gaming_rdp', 'thumb_split', 'thumb_floating', 'thumb_ecommerce', 'style1', 'style2', 'style3', 'style4'];
export const hasRepositoryCards = config => config.template === 'studio' && DESKTOP_CARD_STYLES.includes(config.desktopCardStyle);
const text = value => typeof value === 'string' && value.trim() ? value.trim() : null;

/** The original card layouts consume the existing catalog's price and destination. */
export function repositoryProduct(item, config, now = 0) {
  const product = mobileProduct(item, config, now);
  const data = item.data || item.pkg || item.region || item.card || item.plan || {};
  const spec = data.spec || {};
  return {
    ...product,
    badge: product.statusLabel,
    stockLabel: product.disabled ? 'Segera hadir' : product.stock === '—' ? 'Lihat detail' : Number(product.stock) === 0 ? 'Stok habis' : `Tersedia ${product.stock} unit`,
    slaLabel: text(spec.sla) || text(data.sla) || 'Info layanan',
    datacenterLabel: text(spec.datacenter) || text(data.datacenter) || '—',
    storageLabel: product.specs.storage,
    setupLabel: text(spec.setup) || text(data.setupLabel) || 'Info biaya setup',
    osSupported: Array.isArray(data.osTemplates) ? data.osTemplates.filter(value => typeof value === 'string' && value.trim()) : [],
    stockRatio: null,
    annualDiscountLabel: 'Lihat pilihan tagihan',
    billingLabel: product.periodLabel === '/jam' ? 'Per jam' : product.periodLabel === 'sekali' ? 'Sekali bayar' : 'Bulanan',
    // Cards link to catalog configuration; no unlisted annual offer is calculated here.
    hasYearlyPrice: false,
  };
}
