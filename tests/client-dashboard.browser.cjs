// usage: node tests/client-dashboard.browser.cjs <baseUrl> <label>
// Buyer + seller dashboards (2026-12-03) with a MOCKED session and MOCKED API (no backend call, no writes).
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = (role) => ({
  user: { id: `qa-${role}`, role, email: 'qa@example.invalid', name: 'Nor Rohmat', fullName: 'Nor Rohmat', emailVerified: true, isVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, profileCompletedAt: day(-30), status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const pkg = (name) => ({ name, vcpu: 2, ramMb: 2048, diskGb: 40, features: {} });
const NAT = { id: 'v1', status: 'RUNNING', hostname: 'rdp-buyer.example.id', vmId: 105, osTemplate: 'win-server-2022', ipAddress: '192.168.1.100', publicAccess: { host: '103.157.146.167', loginPort: 30012, loginProtocol: 'RDP' }, node: { type: 'PROXMOX', location: 'Jakarta' }, order: { orderNumber: 'KPT-1812', package: pkg('VPS RDP 2') }, createdAt: day(-6) };
const PUB = { id: 'v2', status: 'RUNNING', hostname: 'web.example.id', vmId: 106, osTemplate: 'ubuntu-24.04', ipAddress: '31.56.195.3', node: { type: 'PROXMOX', location: 'Jakarta' }, order: { orderNumber: 'KPT-1760', package: pkg('VPS Basic 2') }, createdAt: day(-9) };
const sub = (id, d, extra = {}) => ({ id, status: 'ACTIVE', autoRenew: true, nextBillingAt: day(d), currentPeriodEnd: day(d), amount: '85000.00', package: pkg('VPS Basic 2'), vpsInstance: { hostname: `${id}.example.id` }, ...extra });
const order = (id, status, amount, d) => ({ id, orderNumber: `KPT-${id}`, status, amount: String(amount), createdAt: day(d), package: pkg('VPS Basic 2'), seller: { storeName: 'Kepeed Store' } });

const CLEAR = {
  '/api/buyer/orders': { orders: [order('1900', 'ACTIVE', 85000, -2)], reviewSummary: { ready: 0 } },
  '/api/buyer/vps': { instances: [NAT, PUB] },
  '/api/buyer/wallet': { balance: 249942, recentRefunds: [] },
  '/api/buyer/renewal-invoices/open': { invoices: [] },
  '/api/buyer/subscriptions': { subscriptions: [sub('far', 25)] },
};
const DUE = {
  ...CLEAR,
  '/api/buyer/orders': { orders: [order('1901', 'PENDING_PAYMENT', 1250000, -0.1), order('1902', 'PENDING_PAYMENT', 0, -0.2)], reviewSummary: { ready: 0 } },
  '/api/buyer/renewal-invoices/open': { invoices: [{ invoiceNumber: 'INV-039100', dueAt: day(2), amount: 85000, payable: true, subscriptionId: 's1', orderNumber: 'KPT-1760' }] },
  '/api/buyer/subscriptions': { subscriptions: [sub('s1', 2), sub('s2', 5)] },
};
const SELLER = (nodes, orders) => ({
  '/api/seller/profile': { profile: { storeName: 'Kepeed Store', balance: '4250000', totalSales: 12, _count: { packages: 3 } } },
  '/api/seller/orders': { orders },
  '/api/seller/nodes': { nodes },
});
const NODE_OK = { id: 'n1', name: 'pve', type: 'PROXMOX', location: 'Jakarta', healthOk: true, healthCheckedAt: day(0), totalRamMb: 65536, usedRamMb: 32768, _count: { vpsInstances: 7 } };
const NODE_DOWN = { ...NODE_OK, id: 'n2', name: 'srv1', healthOk: false };

async function open(browser, { role = 'BUYER', path = '/buyer', api, locale = 'en', width = 1280, fail = [] }) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument((r) => { try { localStorage.setItem('nodekpt:portal', r); localStorage.setItem('nodekpt:push-prompt-dismissed', '1'); } catch {} }, role);
  await page.setRequestInterception(true);
  const r = { pageerrors: [] };
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me(role));
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (fail.includes(u.pathname)) return json({ error: 'boom' }, 500);
    return json(api[u.pathname] ?? {});
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(base + path, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector(role === 'SELLER' ? '[data-seller-dash]' : '[data-dash-hero]', { timeout: 15000 }).catch(() => {});
  return { page, r };
}
const text = (page) => page.evaluate(() => document.body.innerText);
const attr = (page, sel, a) => page.$eval(sel, (e, x) => e.getAttribute(x), a).catch(() => null);

const CASES = {
  async 'buyer hero shows wallet, amount due and a due sentence'(b) {
    const { page, r } = await open(b, { api: DUE });
    r.key = await attr(page, '[data-dash-status]', 'data-key');
    r.due = await page.$eval('[data-dash-due]', (e) => e.innerText).catch(() => null);
    r.wallet = await page.$eval('[data-dash-wallet]', (e) => e.innerText).catch(() => null);
    r.ok = r.key === 'due' && /1[.,]335[.,]000/.test(r.due || '') && /249[.,]942/.test(r.wallet || '');
    return r;
  },
  async 'buyer all clear sentence when nothing is due'(b) {
    const { page, r } = await open(b, { api: CLEAR });
    r.key = await attr(page, '[data-dash-status]', 'data-key');
    r.emptyDue = !!(await page.$('[data-due-empty]'));
    r.ok = r.key === 'clear' && r.emptyDue;
    return r;
  },
  async 'upcoming payments: one row per bill, renewal listed, no duplicate'(b) {
    const { page, r } = await open(b, { api: DUE });
    r.rows = await page.$$eval('[data-due-row]', (els) => els.map((e) => e.getAttribute('data-due-row')));
    r.ok = JSON.stringify(r.rows) === JSON.stringify(['order', 'invoice', 'renewal']);
    return r;
  },
  async 'vps cards link to the manage page with the public address only'(b) {
    const { page, r } = await open(b, { api: CLEAR });
    r.links = await page.$$eval('a[data-vps-card]', (els) => els.map((e) => [new URL(e.href).pathname, e.innerText.includes('103.157.146.167:30012')]));
    r.private = (await text(page)).includes('192.168.');
    r.ok = r.links.length === 2 && r.links[0][0] === '/buyer/vps/KPT-1812' && r.links[0][1] && !r.private;
    return r;
  },
  async 'duplicate stat cards and marketing hero are gone'(b) {
    const { page, r } = await open(b, { api: CLEAR });
    const t = await text(page);
    r.found = ['Deploy in under 60 seconds', 'Across all sellers', 'A marketplace where anyone can sell'].filter((s) => t.includes(s));
    r.ok = r.found.length === 0 && !!(await page.$('[data-dash-hero]'));
    return r;
  },
  async 'a failed renewal-invoice request is never reported as all clear'(b) {
    const { page, r } = await open(b, { api: CLEAR, fail: ['/api/buyer/renewal-invoices/open'] });
    r.key = await attr(page, '[data-dash-status]', 'data-key');
    r.error = !!(await page.$('[data-due-error]'));
    r.ok = r.key === 'unknown' && r.error;
    return r;
  },
  async 'buyer Indonesian copy and 390px without horizontal scroll'(b) {
    const { page, r } = await open(b, { api: DUE, locale: 'id', width: 390 });
    r.overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    r.sentence = await page.$eval('[data-dash-status]', (e) => e.innerText).catch(() => null);
    r.ok = r.overflow <= 0 && /tagihan/i.test(r.sentence || '');
    return r;
  },
  async 'seller EN shows no hard-coded Indonesian'(b) {
    const { page, r } = await open(b, { role: 'SELLER', path: '/seller', api: SELLER([NODE_OK], []) });
    const t = await text(page);
    r.found = ['Selamat datang kembali', 'Kelola Node', 'Saldo Seller Siap Tarik', 'Node Terhubung', 'Pesanan Terbaru', 'Riwayat Payout'].filter((s) => t.includes(s));
    r.ok = r.found.length === 0 && t.includes('Welcome back');
    return r;
  },
  async 'seller ID keeps the Indonesian copy'(b) {
    const { page, r } = await open(b, { role: 'SELLER', path: '/seller', api: SELLER([NODE_OK], []), locale: 'id' });
    const t = await text(page);
    r.ok = t.includes('Selamat datang kembali') && t.includes('Node Terhubung');
    return r;
  },
  async 'seller attention line links pending orders and offline nodes'(b) {
    const orders = [{ ...order('2001', 'SELLER_REVIEW', 85000, -0.1), buyer: { name: 'Budi' } }, { ...order('2002', 'PAID', 85000, -0.2), buyer: { name: 'Sari' } }];
    const { page, r } = await open(b, { role: 'SELLER', path: '/seller', api: SELLER([NODE_OK, NODE_DOWN], orders) });
    r.links = await page.$$eval('[data-seller-attention] a', (els) => els.map((e) => [new URL(e.href).pathname, e.innerText.trim()]));
    const clean = await open(b, { role: 'SELLER', path: '/seller', api: SELLER([NODE_OK], []) });
    r.hiddenWhenClear = !(await clean.page.$('[data-seller-attention]'));
    r.ok = r.links.length === 2 && r.links[0][0] === '/seller/orders' && /2/.test(r.links[0][1]) && r.links[1][0] === '/seller/nodes' && /1/.test(r.links[1][1]) && r.hiddenWhenClear;
    return r;
  },
};

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  const out = { label, base, at: new Date().toISOString(), results: {} };
  let pass = 0;
  for (const [name, fn] of Object.entries(CASES)) {
    try { out.results[name] = await fn(browser); } catch (e) { out.results[name] = { ok: false, error: String(e.message).slice(0, 200) }; }
    const res = out.results[name];
    if (res.ok && !(res.pageerrors || []).length) pass++; else res.ok = false;
    console.log(`${res.ok ? 'PASS' : 'FAIL'}  ${name}${res.ok ? '' : '  ' + JSON.stringify(res).slice(0, 300)}`);
  }
  await browser.close();
  console.log(`${pass}/${Object.keys(CASES).length} passed (${label})`);
  if (process.env.QA_OUT) require('fs').writeFileSync(process.env.QA_OUT, JSON.stringify(out, null, 2));
  process.exit(pass === Object.keys(CASES).length ? 0 : 1);
})();
