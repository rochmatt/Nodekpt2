// node --test test/mobileBentoCard.cjs
// Mobile storefront card data (store link, real reviews, country, promo) and the 16:10 crop geometry.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const swc = require('../node_modules/next/dist/build/swc');

// Load the app's ESM lib files as CommonJS (extensionless relative imports, like the bundler).
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const { code } = swc.transformSync(fs.readFileSync(file, 'utf8'), { filename: file, jsc: { parser: { syntax: 'ecmascript', jsx: true }, target: 'es2020' }, module: { type: 'commonjs' } });
  const mod = new Module(file);
  cache.set(file, mod);
  mod.require = spec => spec.startsWith('.') ? load(path.resolve(path.dirname(file), spec.endsWith('.js') ? spec : `${spec}.js`)) : require(spec);
  mod._compile(code, file);
  return mod.exports;
}
const lib = name => load(path.join(__dirname, '../src/app/lib', `${name}.js`));
const { mobileProduct, mobileCardConfig } = lib('mobileCatalog');
const crop = lib('imageCrop');

const config = mobileCardConfig({ useProductImages: true, discountStyle: 'savings_badge', images: { vps: '/v.webp', bare: '/b.webp', proxy: '/p.webp' } });
const pkg = over => ({ id: 'p1', slug: 'vps-1', name: 'VPS', priceMonthly: 50000, location: 'Indonesia', stock: 20, soldTotal: 6, sellerId: 'seller-uuid', seller: { storeName: 'Kepeed Store', rating: '5' }, rating: 0, reviewCount: 0, ...over });

test('seller with a store record links to its store page; slug wins over id', () => {
  assert.equal(mobileProduct({ kind: 'pkg', pkg: pkg() }, config).sellerHref, '/marketplace/store/seller-uuid');
  const withSlug = mobileProduct({ kind: 'pkg', pkg: pkg({ seller: { storeName: 'Kepeed Store', slug: 'kepeed-store' } }) }, config);
  assert.equal(withSlug.sellerHref, '/marketplace/store/kepeed-store');
  assert.equal(withSlug.sellerLabel, 'Kepeed Store');
});

test('feeds without a seller stay NodeKPT and never link (proxy, reseller bare metal)', () => {
  const proxy = mobileProduct({ kind: 'home', data: { id: 'x', name: 'Residential 5 ip', priceMonthly: 5000, fulfillmentType: 'PROXY_9PROXY', proxyConfig: { numberOfIps: 5 } }, href: '/marketplace/proxy/x', price: { value: 5000, unit: 'oneTime' } }, config);
  assert.equal(proxy.sellerLabel, 'NodeKPT');
  assert.equal(proxy.sellerHref, null);
  const bare = mobileProduct({ kind: 'baremetal', data: { id: 'b', cpu: 'Intel i7-7700', country: 'Finland', provider: 'SECRET-SUPPLIER', monthlyIdr: 600000, billing: 'monthly' } }, config);
  assert.equal(bare.sellerLabel, 'NodeKPT');
  assert.equal(bare.sellerHref, null);
  assert.ok(!JSON.stringify([bare.sellerLabel, bare.countryLabel, bare.name]).includes('SECRET'), 'supplier name must not surface');
  const named = mobileProduct({ kind: 'pkg', pkg: pkg({ seller: 'Plain Name' }) }, config);
  assert.equal(named.sellerHref, null, 'a bare string seller has no store id to link');
});

test('store rating fills an unrated card, then product reviews automatically take precedence', () => {
  const data = pkg();
  const before = mobileProduct({ kind: 'pkg', pkg: data }, config);
  assert.deepEqual([before.ratingLabel, before.rating, before.reviewCount, before.ratingSource], ['5.0', 5, 0, 'seller']);
  data.rating = '4.5'; data.reviewCount = 2;
  const rated = mobileProduct({ kind: 'pkg', pkg: data }, config);
  assert.deepEqual([rated.ratingLabel, rated.rating, rated.reviewCount, rated.ratingSource], ['4.5', 4.5, 2, 'product']);
  const desktop = lib('repositoryCards').repositoryProduct({ kind: 'pkg', pkg: data }, config);
  assert.equal(desktop.ratingLabel, '4.5');
  assert.equal(data.seller.rating, '5', 'display selection must not overwrite store reputation');
});

test('unrated products use only real store data and never invent a review count', () => {
  const withCount = mobileProduct({ kind: 'pkg', pkg: pkg({ seller: { rating: '4.8', reviewCount: 12 } }) }, config);
  assert.deepEqual([withCount.ratingLabel, withCount.reviewCount, withCount.ratingSource], ['4.8', 12, 'seller']);
  for (const seller of [undefined, null, 'Store name', { rating: 0 }, { rating: 'invalid' }]) {
    const none = mobileProduct({ kind: 'pkg', pkg: pkg({ seller }) }, config);
    assert.deepEqual([none.ratingLabel, none.rating, none.reviewCount, none.ratingSource], ['—', 0, 0, null]);
  }
  const orphanCount = mobileProduct({ kind: 'pkg', pkg: pkg({ rating: 0, reviewCount: 3, seller: null }) }, config);
  assert.deepEqual([orphanCount.rating, orphanCount.reviewCount], [0, 0], 'a count without a rating shows no stars');
  assert.equal(mobileProduct({ kind: 'pkg', pkg: pkg({ rating: 9, reviewCount: 1 }) }, config).rating, 5);
  const average = mobileProduct({ kind: 'pkg', pkg: pkg({ averageRating: '4.2', reviewCount: 3 }) }, config);
  assert.equal(average.ratingLabel, '4.2');
});

test('country is the last part of the location', () => {
  const c = loc => mobileProduct({ kind: 'pkg', pkg: pkg({ location: loc }) }, config).countryLabel;
  assert.equal(c('lincoln, nebraska, United States'), 'United States');
  assert.equal(c('Frankfurt, Germany'), 'Germany');
  assert.equal(c('Indonesia'), 'Indonesia');
  assert.equal(c(''), 'Global');
});

test('promo: running deal shows saving, strike and end date; the "none" style hides it', () => {
  const deal = { kind: 'DISCOUNT', endsAt: '2099-12-30T23:42:00.000Z', fromPrice: 50000, fromPriceAfter: 35000 };
  const p = mobileProduct({ kind: 'pkg', pkg: pkg({ deal }) }, config, Date.parse('2026-11-30T00:00:00Z'));
  assert.equal(p.pricing.monthlyIdr, 35000);
  assert.deepEqual({ ...p.saving }, { current: 35000, strike: 50000, saving: 15000, percent: 30, endsAt: deal.endsAt });
  const off = mobileProduct({ kind: 'pkg', pkg: pkg({ deal }) }, mobileCardConfig({ ...config, mobileDiscountStyle: 'none' }), Date.parse('2026-11-30T00:00:00Z'));
  assert.equal(off.saving, null);
  assert.equal(mobileProduct({ kind: 'pkg', pkg: pkg() }, config).saving, null, 'no discount, no promo line');
});

test('stock values the card reads', () => {
  assert.equal(mobileProduct({ kind: 'pkg', pkg: pkg({ stock: 0 }) }, config).stock, 0);
  assert.equal(mobileProduct({ kind: 'pkg', pkg: pkg({ stock: 4 }) }, config).stock, 4);
  assert.equal(mobileProduct({ kind: 'pkg', pkg: pkg({ stock: 999999 }) }, config).stock, '999+');
  assert.equal(mobileProduct({ kind: 'pkg', pkg: pkg({ orderable: false }) }, config).stock, 0);
});

test('crop: largest 16:10 box at zoom 1, centred, clamped inside the image', () => {
  assert.deepEqual(crop.cropSize(1280, 800, 1), { w: 1280, h: 800 });
  assert.deepEqual(crop.cropSize(1000, 1000, 1), { w: 1000, h: 625 });
  assert.deepEqual(crop.cropSize(2000, 500, 1), { w: 800, h: 500 });
  assert.deepEqual(crop.sourceRect({ x: 500, y: 500 }, 1000, 1000, 1), { sx: 0, sy: 187.5, sw: 1000, sh: 625 });
  assert.deepEqual(crop.sourceRect({ x: -50, y: 9999 }, 1000, 1000, 1), { sx: 0, sy: 375, sw: 1000, sh: 625 });
  const z = crop.sourceRect({ x: 0, y: 0 }, 1000, 1000, 2);
  assert.deepEqual(z, { sx: 0, sy: 0, sw: 500, sh: 312.5 });
});

test('crop: output is 1280×800, never upscaled; ratio + type checks', () => {
  assert.deepEqual(crop.outputSize(3000), { width: 1280, height: 800 });
  assert.deepEqual(crop.outputSize(640), { width: 640, height: 400 });
  assert.ok(crop.hasCropRatio(1280, 800));
  assert.ok(crop.hasCropRatio(1279, 800));
  assert.ok(!crop.hasCropRatio(1280, 720));
  assert.ok(!crop.hasCropRatio(0, 0));
  assert.ok(crop.isCroppable({ type: 'image/png' }));
  assert.ok(!crop.isCroppable({ type: 'image/gif' }), 'animated GIF uploads untouched');
  assert.ok(!crop.isCroppable({ type: 'image/svg+xml' }));
});
