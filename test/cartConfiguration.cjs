// NODEKPT_REACT_TEST_DIR=/tmp/nodekpt-cart-test-runtime node --test test/cartConfiguration.cjs
// The real cart provider and checkout page run with in-memory browser/API boundaries.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const runtime = createRequire(path.join(process.env.NODEKPT_REACT_TEST_DIR, 'package.json'));
const React = runtime('react');
const { create, act } = runtime('react-test-renderer');
const swc = require('../node_modules/next/dist/build/swc');
global.IS_REACT_ACT_ENVIRONMENT = true;
const noop = () => {};
const line = { packageId: 'p1', name: 'VPS', fulfillmentType: 'VPS', billingCycle: 'MONTHLY', billingMode: 'MONTHLY', unitPrice: 50000, osTemplate: 'ubuntu-24', hostname: 'web-01', autoRenew: false };
const plain = value => JSON.parse(JSON.stringify(value));

async function harness(saved = [], product = null) {
  let cart;
  let stored = JSON.stringify(saved);
  let storageListener;
  const requests = [];
  const router = { push: noop, replace: noop };
  const buyer = { id: "buyer" };
  const boundaryErrors = [];
  const rejectBoundary = (message) => { boundaryErrors.push(message); throw new Error(message); };
  const cache = new Map();
  const context = {
    console, process: { env: {} }, URLSearchParams, setTimeout, clearTimeout,
    localStorage: { getItem: () => stored, setItem: (_key, value) => { stored = value; } },
    sessionStorage: { setItem: noop },
    window: { location: { href: '' }, addEventListener: (_name, fn) => { storageListener = fn; }, removeEventListener: noop },
    fetch: async url => {
      if (url === '/api/auth/me') return { ok: true, json: async () => ({ user: buyer, csrfToken: 'fixture' }) };
      if (url === '/api/buyer/payment/gateways') return { ok: true, json: async () => ({ gateways: [] }) };
      return rejectBoundary('Unexpected fetch: ' + url);
    },
  };
  await swc.loadBindings();
  async function load(relative) {
    const file = path.resolve(__dirname, '../src/app', relative);
    if (cache.has(file)) return cache.get(file);
    const source = fs.readFileSync(file, 'utf8');
    const dependencies = new Map();
    for (const match of source.matchAll(/from ['"](\.[^'"]+)['"]/g)) {
      if (['/cart', '/cartConfig', '/billingCycle', '/promo', '/countryFlag', '/geo', '/providerLabel', '/videoEmbed', '/osIcon', '/diskTb', '/QuantityStepper'].some(suffix => match[1].endsWith(suffix))) {
        dependencies.set(match[1], await load(path.relative(path.resolve(__dirname, '../src/app'), path.resolve(path.dirname(file), match[1] + '.js'))));
      }
    }
    const { code } = await swc.transform(source, { filename: file, jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
    const module = { exports: {} };
    vm.runInNewContext(code, { ...context, module, exports: module.exports, require(name) {
      if (dependencies.has(name)) return dependencies.get(name);
      if (name === 'react' || name.startsWith('react/')) return runtime(name);
      if (name === 'next/link') return { __esModule: true, default: ({ children, ...props }) => React.createElement('a', props, children) };
      if (name === 'next-intl') return { useTranslations: () => Object.assign((key) => key, { rich: key => key }) };
      if (name === 'next/navigation') return { useParams: () => ({ slug: 'fixture' }), useRouter: () => router };
      if (name.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_t, key) => key }) };
      if (name === 'lucide-react') return new Proxy({}, { get: () => () => null });
      if (name.endsWith('/adEvents')) return { trackAddToCart: noop, trackInitiateCheckout: noop, useTrackViewContent: noop };
      if (name.endsWith('/AuthProvider')) return { useAuth: () => ({ user: buyer }) };
      if (name.endsWith('/Toast')) return { useToast: () => ({ addToast: noop }) };
      if (name.endsWith('/recentlyViewed')) return { recordView: noop };
      if (name.endsWith('/ProductGallery')) return { __esModule: true, default: () => null };
      if (name.endsWith('/PromoBits')) return { Countdown: () => null, PromoBanner: () => null, VoucherChips: () => null, usePromoErrorText: () => noop, bonusText: noop };
      if (name.endsWith('/billingCycle')) return { CYCLE_BY_ID: { MONTHLY: {} }, labelForCycle: x => x };
      if (name.endsWith('/api')) return { api: {
        get: async url => {
          if (url === '/api/marketplace/packages/fixture' && product) return { package: product };
          if (url === '/api/buyer/wallet') return { spendableBalance: 100000, balance: 100000, hourlyLocked: { total: 0 }, minWalletUsage: 10000, hourlyMinBalance: 20000 };
          if (url === '/api/buyer/packages/p1/review-eligibility') return { reason: 'not_purchased' };
          if (url.startsWith('/api/buyer/checkout-quote?')) return { basePrice: product.priceMonthly, promo: null, bonus: null };
          return rejectBoundary('Unexpected API GET: ' + url);
        },
        post: async (url, body) => {
          if (url !== '/api/buyer/orders') return rejectBoundary('Unexpected API POST: ' + url);
          requests.push({ url, body: plain(body) });
          return { order: { id: 'order-' + requests.length } };
        },
      } };
      if (name.endsWith('/Skeleton')) return { ListSkeleton: () => null, DetailPageSkeleton: () => null };
      if (name.includes('/components/')) return { __esModule: true, default: () => null };
      throw new Error('Unmocked import: ' + name);
    } }, { filename: file });
    cache.set(file, module.exports);
    return module.exports;
  }
  const lib = await load('lib/cart.js');
  const page = await load(product ? 'marketplace/[slug]/page.js' : 'cart/page.js');
  function Capture() { cart = lib.useCart(); return React.createElement(page.default); }
  let tree;
  await act(async () => { tree = create(React.createElement(lib.CartProvider, null, React.createElement(Capture))); });
  return { lib, requests, get cart() { return cart; }, get stored() { return JSON.parse(stored); }, tree,
    async add(item) { await act(async () => cart.addItem(item)); },
    async checkout() { await act(async () => tree.root.findAllByType('button').find(button => button.children.includes('cartCheckout')).props.onClick()); },
    async sync(items) { await act(async () => storageListener({ key: 'nodekpt_cart_v1', newValue: JSON.stringify(items) })); },
    async close() { await act(async () => tree.unmount()); assert.deepEqual(boundaryErrors, [], 'All API boundaries must be explicitly mocked'); },
  };
}

test('cart keeps each purchase configuration separate, merging only matching quantities', async () => {
  const h = await harness();
  try {
    await h.add(line);
    const variations = [ { osTemplate: 'debian-12' }, { hostname: 'web-02' }, { trafficKey: '2tb' }, { ipKey: 'ipv4' }, { additionalIpv4: 2 }, { autoRenew: true }, { subLocation: 'sg' }, { ipKind: 'NAT' }, { billingMode: 'HOURLY' }, { billingCycle: 'YEARLY' }, { variantId: 'v2' } ];
    for (const changes of variations) await h.add({ ...line, ...changes });
    await h.add({ ...line, qty: 2 });
    assert.equal(h.cart.items.length, 12, 'Different purchase options must not merge into the first line');
    assert.equal(h.cart.items[0].qty, 3);
    assert.equal(h.cart.count, 14);
    const osKey = h.lib.cartKey({ ...line, osTemplate: 'debian-12' });
    await act(async () => h.cart.removeItem(osKey));
    assert.equal(h.cart.items.length, 11);
    assert.equal(h.cart.items[0].osTemplate, 'ubuntu-24');
  } finally { await h.close(); }
});

test('checkout retains explicit renewal choice and additional IPv4 for each order', async () => {
  const h = await harness([{ ...line, fulfillmentType: 'BAREMETAL', additionalIpv4: 3, trafficKey: '2tb', ipKey: 'ipv4', qty: 2 }, { ...line, hostname: 'renewing', autoRenew: true }]);
  try {
    await h.checkout();
    assert.equal(h.requests.length, 3);
    assert.deepEqual(h.requests[0].body, { packageId: 'p1', billingCycle: 'MONTHLY', billingMode: 'MONTHLY', hostname: 'web-01', osTemplate: 'ubuntu-24', trafficKey: '2tb', ipKey: 'ipv4', additionalIpv4: 3, autoRenew: false, expectedAmount: 50000 });
    assert.deepEqual(h.requests[1].body, h.requests[0].body);
    assert.equal(h.requests[2].body.autoRenew, true);
    assert.equal(h.cart.items.length, 0);
  } finally { await h.close(); }
});

test('legacy and cross-tab cart lines default to renewal off and show that choice', async () => {
  const legacy = { ...line }; delete legacy.autoRenew;
  const h = await harness([legacy]);
  try {
    assert.equal(h.cart.items[0].autoRenew, false);
    assert.equal(h.stored[0].autoRenew, false);
    assert.ok(JSON.stringify(h.tree.toJSON()).includes('cartAutoRenewOff'));
    await h.sync([{ ...legacy, hostname: 'other-tab' }]);
    assert.equal(h.cart.items[0].autoRenew, false);
    await h.checkout();
    assert.equal(h.requests[0].body.autoRenew, false);
  } finally { await h.close(); }
});

test('hourly, manual and proxy lines never promise unsupported auto-renewal', async () => {
  const h = await harness([{ ...line, billingMode: 'HOURLY', autoRenew: true }, { ...line, fulfillmentType: 'MANUAL', autoRenew: true }, { ...line, fulfillmentType: 'PROXY_9PROXY', autoRenew: true }]);
  try {
    assert.ok(h.cart.items.every(item => item.autoRenew === false));
    await h.checkout();
    assert.equal(h.requests.length, 3);
    assert.ok(h.requests.every(request => request.body.autoRenew === false));
    assert.equal(h.requests[0].body.expectedAmount, undefined);
  } finally { await h.close(); }
});


const productFixture = {
  id: 'p1', slug: 'fixture', name: 'Fixture VPS', productType: 'SINGLE', fulfillmentType: 'AUTO',
  stock: 10, priceMonthly: 50000, ipMode: 'NAT', osTemplates: [], variants: [], images: [],
  vcpu: 2, ramMb: 2048, diskGb: 40, seller: { id: 'seller', storeName: 'Fixture Seller' },
};

for (const renewal of [true, false]) {
  test(`product renewal ${renewal} survives adding, storage reload and checkout`, async () => {
    const h = await harness([], productFixture);
    let saved;
    try {
      const renewalInput = h.tree.root.findAllByType('input').find(input => input.props.type === 'checkbox' && input.props.checked === true);
      assert.ok(renewalInput, 'Monthly VPS must offer auto-renew');
      await act(async () => renewalInput.props.onChange({ target: { checked: renewal } }));
      const add = h.tree.root.findAllByType('button').find(button => JSON.stringify(button.children.filter(child => typeof child === 'string')).includes('dpAddToCart'));
      assert.ok(add, 'Product add-to-cart action must be rendered');
      await act(async () => add.props.onClick());
      saved = h.stored;
      assert.equal(saved.length, 1);
      assert.equal(saved[0].autoRenew, renewal);
    } finally { await h.close(); }
    const reloaded = await harness(saved);
    try {
      await reloaded.checkout();
      assert.equal(reloaded.requests.length, 1);
      assert.equal(reloaded.requests[0].body.autoRenew, renewal);
    } finally { await reloaded.close(); }
  });
}

for (const fulfillmentType of ['MANUAL', 'PROXY_9PROXY']) {
  test(`${fulfillmentType} product does not offer unsupported auto-renew and submits false`, async () => {
    const h = await harness([], { ...productFixture, fulfillmentType });
    try {
      assert.equal(h.tree.root.findAllByType('label').filter(label => label.props.className === 'autoRenewBox').length, 0);
      await act(async () => h.tree.root.findByType('form').props.onSubmit({ preventDefault: noop }));
      assert.equal(h.requests.length, 1);
      assert.equal(h.requests[0].body.autoRenew, false);
    } finally { await h.close(); }
  });
}

function buttonWithText(tree, text) {
  return tree.root.findAllByType('button').find(button => button.findAll(node => node.children?.some(child => child === text)).length > 0 || button.children.includes(text));
}

for (const quantity of [1, 3]) {
  test(`configured product preserves OS, hostname, city, add-ons and renewal for quantity ${quantity}`, async () => {
    const h = await harness([], {
      ...productFixture, fulfillmentType: 'WEBHORIZON_MONTHLY',
      osTemplates: ['Ubuntu 24.04 LTS', 'Debian 12'], subLocations: [{ code: 'sg', label: 'Singapore' }],
      webhorizonAddons: {
        traffic: [{ key: 'traffic-1tb', label: '1 TB', monthlyIdr: 0 }, { key: 'traffic-2tb', label: '2 TB', monthlyIdr: 10000 }],
        ip: [{ key: 'ip-default', label: 'Default', monthlyIdr: 0 }, { key: 'ip-extra', label: 'Extra IP', monthlyIdr: 20000 }],
      },
    });
    let saved;
    try {
      await act(async () => buttonWithText(h.tree, 'Debian 12').props.onClick());
      await act(async () => buttonWithText(h.tree, 'Singapore').props.onClick());
      await act(async () => h.tree.root.findByProps({ placeholder: 'dpVpsNamePlaceholder' }).props.onChange({ target: { value: 'web-02' } }));
      await act(async () => h.tree.root.findAllByType('select').find(select => select.props.value === 'traffic-1tb').props.onChange({ target: { value: 'traffic-2tb' } }));
      await act(async () => h.tree.root.findAllByType('select').find(select => select.props.value === 'ip-default').props.onChange({ target: { value: 'ip-extra' } }));
      await act(async () => h.tree.root.findByProps({ className: 'autoRenewBox' }).findByType('input').props.onChange({ target: { checked: false } }));
      if (quantity > 1) {
        for (let n = 1; n < quantity; n++) await act(async () => h.tree.root.findByProps({ 'aria-label': 'increaseQty' }).props.onClick());
        await act(async () => h.tree.root.findByType('form').props.onSubmit({ preventDefault: noop }));
      } else {
        await act(async () => buttonWithText(h.tree, 'dpAddToCart').props.onClick());
      }
      saved = h.stored;
      assert.equal(saved.length, 1);
      assert.equal(saved[0].qty, quantity);
      assert.equal(saved[0].unitPrice, 80000);
    } finally { await h.close(); }
    const reloaded = await harness(saved);
    try {
      const view = JSON.stringify(reloaded.tree.toJSON());
      for (const text of ['Debian 12', 'web-02', 'Singapore', 'traffic-2tb', 'ip-extra', 'cartAutoRenewOff']) assert.ok(view.includes(text));
      await reloaded.checkout();
      assert.equal(reloaded.requests.length, quantity);
      for (const { body } of reloaded.requests) assert.deepEqual(body, {
        packageId: 'p1', billingCycle: 'MONTHLY', billingMode: 'MONTHLY', hostname: 'web-02',
        osTemplate: 'Debian 12', subLocation: 'sg', trafficKey: 'traffic-2tb', ipKey: 'ip-extra', autoRenew: false, expectedAmount: 80000,
      });
    } finally { await reloaded.close(); }
  });
}

test('bare-metal product extra IPv4 and OS survive cart reload and checkout', async () => {
  const h = await harness([], { ...productFixture, fulfillmentType: 'BAREMETAL', addonPriceIpv4: 10000 });
  let saved;
  try {
    await act(async () => buttonWithText(h.tree, 'Debian 12').props.onClick());
    for (let n = 0; n < 2; n++) await act(async () => h.tree.root.findByProps({ 'aria-label': 'increaseQty' }).props.onClick());
    await act(async () => buttonWithText(h.tree, 'dpAddToCart').props.onClick());
    saved = h.stored;
    assert.equal(saved[0].additionalIpv4, 2);
    assert.equal(saved[0].unitPrice, 70000);
  } finally { await h.close(); }
  const reloaded = await harness(saved);
  try {
    await reloaded.checkout();
    assert.equal(reloaded.requests.length, 1);
    assert.equal(reloaded.requests[0].body.additionalIpv4, 2);
    assert.equal(reloaded.requests[0].body.osTemplate, 'Debian 12');
    assert.equal(reloaded.requests[0].body.expectedAmount, 70000);
  } finally { await reloaded.close(); }
});
