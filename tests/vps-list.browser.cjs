// usage: node tests/vps-list.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// My VPS list (/buyer/vps) status chips + visible Manage link (2026-12-03), MOCKED session + API (no backend call, no writes).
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
  await page.waitForSelector(role === 'SELLER' ? '[data-seller-dash]' : (path === '/buyer' ? '[data-dash-hero]' : 'h1'), { timeout: 15000 }).catch(() => {});
  return { page, r };
}
const text = (page) => page.evaluate(() => document.body.innerText);
const attr = (page, sel, a) => page.$eval(sel, (e, x) => e.getAttribute(x), a).catch(() => null);

const STOP = { ...PUB, id: 'v3', status: 'STOPPED', hostname: 'db.example.id', ipAddress: '31.56.195.9', order: { orderNumber: 'KPT-1770', package: pkg('VPS Basic 4') } };
const SUSP = { ...PUB, id: 'v4', status: 'SUSPENDED', hostname: 'old.example.id', ipAddress: '31.56.195.10', order: { orderNumber: 'KPT-1771', package: pkg('VPS Basic 2') } };
const NEW = { ...PUB, id: 'v5', status: 'CREATING', hostname: 'new.example.id', ipAddress: null, vmId: null, order: { orderNumber: 'KPT-1772', package: pkg('VPS Basic 2') } };
const HH = { qdeServiceId: 'hh-77', hosthatch: true, hosthatchServiceId: 77, hostname: 'hh.example.id', status: 'SUSPENDED', qdeStatus: 'SUSPENDED', ipAddress: '45.1.2.3', location: 'Singapore', os: 'ubuntu-24.04', monthlyPriceIdr: 120000, order: { orderNumber: 'KPT-1780', package: pkg('HH 2') } };
const LIST = { '/api/buyer/vps': { instances: [NAT, PUB, STOP, SUSP, NEW], hosthatchVps: [HH] }, '/api/buyer/renewal-invoices/open': { invoices: [{ invoiceNumber: 'INV-039100', dueAt: day(2), amount: 85000, payable: true, subscriptionId: 's1', orderNumber: 'KPT-1760' }] } };
const chips = (page) => page.$$eval('[data-vps-chip]', (els) => els.map((e) => [e.getAttribute('data-vps-chip'), e.querySelector('[data-count]')?.textContent.trim()]));
const hosts = (page) => page.$$eval('[data-vps-row] [data-vps-host]', (els) => els.map((e) => e.textContent.trim()));
const pick = (page, chip) => page.click(`[data-vps-chip="${chip}"]`).then(() => new Promise((s) => setTimeout(s, 150)));
const CASES = {
  async chipCounts(b) {
    const { page, r } = await open(b, { path: '/buyer/vps', api: LIST });
    const got = await chips(page); await page.close();
    const want = [['all', '6'], ['running', '2'], ['stopped', '1'], ['suspended', '2'], ['setup', '1'], ['due', '1']];
    return { ok: JSON.stringify(got) === JSON.stringify(want), got, ...r };
  },
  async chipFilters(b) {
    const { page, r } = await open(b, { path: '/buyer/vps', api: LIST });
    await pick(page, 'stopped'); const stopped = await hosts(page);
    await pick(page, 'due'); const due = await hosts(page);
    await pick(page, 'suspended'); const susp = await hosts(page);
    await pick(page, 'all'); const all = await hosts(page);
    const checked = await page.$eval('[data-vps-chip="all"] input', (e) => e.checked).catch(() => null);
    await page.close();
    return { ok: stopped.join() === 'db.example.id' && due.join() === 'web.example.id' && susp.join() === 'old.example.id,hh.example.id' && all.length === 6 && checked === true, stopped, due, susp, all: all.length, checked, ...r };
  },
  async chipPlusSearch(b) {
    const { page, r } = await open(b, { path: '/buyer/vps', api: LIST });
    await pick(page, 'suspended'); await page.type('input[type="search"]', 'hh.');
    await new Promise((s) => setTimeout(s, 150)); const got = await hosts(page); await page.close();
    return { ok: got.join() === 'hh.example.id', got, ...r };
  },
  async keyboardChips(b) {
    const { page, r } = await open(b, { path: '/buyer/vps', api: LIST });
    await page.focus('[data-vps-chip="all"] input'); await page.keyboard.press('ArrowRight');
    await new Promise((s) => setTimeout(s, 150)); const got = await hosts(page); await page.close();
    return { ok: got.join() === 'rdp-buyer.example.id,web.example.id', got, ...r };
  },
  async manageLinks(b) {
    const { page, r } = await open(b, { path: '/buyer/vps', api: LIST });
    const got = await page.$$eval('[data-vps-manage]', (els) => els.map((e) => e.getAttribute('href'))); await page.close();
    return { ok: got.includes('/buyer/vps/KPT-1760') && got.includes('/buyer/vps/provider/hosthatch/77') && got.length === 6, got, ...r };
  },
  async zeroChipsHidden(b) {
    const { page, r } = await open(b, { path: '/buyer/vps', api: { '/api/buyer/vps': { instances: [NAT, PUB] } } });
    const got = await chips(page); await page.close();
    return { ok: JSON.stringify(got) === JSON.stringify([['all', '2'], ['running', '2']]), got, ...r };
  },
  async noOverlap(b) {
    // A wide "Renewal due" pill must wrap, never sit on top of the address, Manage or the menu button.
    const out = {};
    for (const [w, loc] of [[1280, 'en'], [390, 'id']]) {
      const { page } = await open(b, { path: '/buyer/vps', api: LIST, width: w, locale: loc });
      out[w] = await page.$$eval('[data-vps-row]', (rows) => rows.flatMap((row) => {
        const els = [...row.querySelectorAll('a, button')].filter((e) => e.offsetParent && !e.closest('[role="menu"]'));
        const box = els.map((e) => [e, e.getBoundingClientRect()]);
        const hits = [];
        for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
          const [ea, a] = box[i]; const [eb, c] = box[j];
          if (ea.contains(eb) || eb.contains(ea)) continue;
          if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) hits.push(`${ea.textContent.trim().slice(0, 20)} x ${eb.textContent.trim().slice(0, 20) || eb.getAttribute('aria-label')}`);
        }
        return hits;
      }));
      await page.close();
    }
    return { ok: !out[1280].length && !out[390].length, out };
  },
  async phoneIndonesian(b) {
    const { page, r } = await open(b, { path: '/buyer/vps', api: LIST, width: 390, locale: 'id' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const t = await page.$eval('[data-vps-chips]', (e) => e.innerText).catch(() => '');
    await page.close();
    return { ok: overflow <= 0 && /Berjalan/.test(t) && /Ditangguhkan/.test(t) && !/Running/.test(t), overflow, t, ...r };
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

