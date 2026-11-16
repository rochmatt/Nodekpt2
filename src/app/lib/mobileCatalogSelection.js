import { normalizeBare, normalizeProxy, interleaveProducts } from './marketplacePreview';

export const MOBILE_PRODUCT_CATEGORIES = ['vps', 'bare', 'proxy'];
export const MOBILE_PRODUCT_SOURCES = ['inherit', 'categories', 'selected'];
export const mobileProductKey = product => `${product.kind}:${product.id}`;

/** Selection only: keep the current public card data, prices and destinations. */
export function selectMobileProducts(products, config) {
  if (config.mobileProductSource === 'selected') {
    const byKey = new Map(products.map(product => [mobileProductKey(product), product]));
    return [...new Set(config.mobileProductKeys || [])].map(key => byKey.get(key)).filter(Boolean);
  }
  if (config.mobileProductSource === 'categories') {
    return products.filter(product => (config.mobileProductCategories || MOBILE_PRODUCT_CATEGORIES).includes(product.kind));
  }
  return products;
}

/** Read all pages of the three public catalogs already used on the homepage. */
export async function loadMobileProductCatalog(getJson, kinds = MOBILE_PRODUCT_CATEGORIES) {
  async function pages(kind) {
    if (!kinds.includes(kind)) return [];
    const result = [];
    for (let page = 1; ; page++) {
      const url = kind === 'vps' ? `/api/marketplace/packages?limit=50&sortBy=newest&page=${page}`
        : kind === 'bare' ? `/api/bare-metal/inventory?pageSize=48&page=${page}` : '/api/marketplace/proxy';
      const response = await getJson(url);
      const rows = response?.[kind === 'vps' ? 'packages' : kind === 'bare' ? 'inventory' : 'products'];
      if (!Array.isArray(rows)) throw new Error('Mobile product catalog unavailable');
      result.push(...rows.map(row => kind === 'vps' ? { ...row, kind } : kind === 'bare' ? normalizeBare(row) : normalizeProxy(row)));
      const totalPages = kind === 'vps' ? response.pagination?.totalPages : kind === 'bare' ? response.totalPages : 1;
      if (!Number.isSafeInteger(totalPages) || totalPages < 0 || totalPages > 50) throw new Error('Mobile product catalog pagination invalid');
      if (page >= totalPages) return result;
    }
  }
  const groups = await Promise.all(MOBILE_PRODUCT_CATEGORIES.map(pages));
  return [...new Map(interleaveProducts(...groups).map(product => [mobileProductKey(product), product])).values()];
}
