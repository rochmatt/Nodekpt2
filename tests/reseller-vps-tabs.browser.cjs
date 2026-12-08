// usage: node tests/reseller-vps-tabs.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Manage VPS for reseller providers shows only the tabs that provider supports (2026-12-04).
// Before: Graphs/Snapshots/Console (and Upgrade/Reinstall for most providers) were tabs whose whole content was "Unavailable".
// MOCKED session + API: no backend call.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = () => ({
  user: { id: 'qa-buyer', role: 'BUYER', email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const row = (extra) => ({ canControl: true, processing: false, powerState: 'running', status: 'RUNNING', hostname: 'qa.example.id', ipAddress: '203.0.113.7', ipv6: null, os: 'ubuntu-24.04', loginUsername: 'root', password: null, location: 'Singapore', order: { id: 'o1', orderNumber: 'KPT-9001', package: { name: 'Cloud 2' } }, ...extra });
const LISTS = {
  vultr: { vultrVps: [row({ vultr: true, vultrServiceId: 'svc1' })] },
  hosthatch: { hosthatchVps: [row({ hosthatchServiceId: 'svc1' })] },
  webhorizon: { webhorizonVps: [row({ webhorizonServiceId: 'svc1', canReinstall: true })] },
};
const NODE_VPS = { id: 'v2', status: 'RUNNING', hostname: 'web.example.id', vmId: 106, osTemplate: 'ubuntu-24.04', ipAddress: '31.56.195.3', node: { type: 'PROXMOX', location: 'Jakarta' }, order: { orderNumber: 'KPT-1760', billingCycle: 'MONTHLY', package: { name: 'VPS Basic 2', vcpu: 2, ramMb: 2048, diskGb: 40, features: {} }, seller: { storeName: 'Kepeed Store' } }, subscription: null, createdAt: day(-60) };

async function open(browser, path, { width = 1280, locale = 'en', provider = 'vultr' } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  const r = { pageerrors: [] };
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem('nodekpt:portal', 'BUYER'); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me());
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (u.pathname === '/api/buyer/vps') return json(LISTS[provider] || {});
    if (u.pathname === '/api/buyer/vps/KPT-1760') return json({ instance: NODE_VPS, hourly: null });
    if (u.pathname.endsWith('/activity')) return json({ activity: [] });
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    return json({});
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('[role="tab"]', { timeout: 15000 }).catch(() => {});
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const tabs = (page) => page.$$eval('[role="tab"]', (els) => els.map((e) => e.id.split('-').pop()));
const selected = (page) => page.$eval('[role="tab"][aria-selected="true"]', (e) => e.id.split('-').pop()).catch(() => null);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const reseller = (provider, hash = '') => `/buyer/vps/provider/${provider}/svc1${hash}`;

const CASES = {
  async vultrShowsOnlyRealTabs(b) {
    const { page, r } = await open(b, reseller('vultr'), { provider: 'vultr' });
    const got = await tabs(page); await page.close();
    return { ok: same(got, ['overview', 'network', 'billing']), got, ...r };
  },
  async hosthatchKeepsUpgrade(b) {
    const { page, r } = await open(b, reseller('hosthatch'), { provider: 'hosthatch' });
    const got = await tabs(page); await page.close();
    return { ok: same(got, ['overview', 'network', 'upgrade', 'billing']), got, ...r };
  },
  async webhorizonKeepsReinstall(b) {
    const { page, r } = await open(b, reseller('webhorizon'), { provider: 'webhorizon' });
    const got = await tabs(page); await page.close();
    return { ok: same(got, ['overview', 'network', 'reinstall', 'billing']), got, ...r };
  },
  async oldLinkToHiddenTabOpensOverview(b) {
    const { page, r } = await open(b, reseller('vultr', '#graphs'), { provider: 'vultr' });
    await sleep(300);
    const sel = await selected(page);
    const text = await page.$eval('[role="tabpanel"]', (e) => e.innerText).catch(() => '');
    await page.close();
    return { ok: sel === 'overview' && !/through this provider integration/i.test(text), sel, text: text.slice(0, 120), ...r };
  },
  async keyboardMovesOnlyThroughShownTabs(b) {
    const { page, r } = await open(b, reseller('vultr'), { provider: 'vultr' });
    await page.focus('[role="tab"][aria-selected="true"]');
    await page.keyboard.press('ArrowRight'); const first = await selected(page);
    await page.keyboard.press('End'); const last = await selected(page);
    await page.keyboard.press('ArrowRight'); const wrapped = await selected(page);
    await page.close();
    return { ok: first === 'network' && last === 'billing' && wrapped === 'overview', first, last, wrapped, ...r };
  },
  async phoneIndonesianNoOverflow(b) {
    const { page, r } = await open(b, reseller('hosthatch'), { provider: 'hosthatch', width: 390, locale: 'id' });
    const got = await tabs(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.close();
    return { ok: got.length === 4 && overflow <= 0, got, overflow, ...r };
  },
  async nodeVpsKeepsAllItsTabs(b) {
    const { page, r } = await open(b, '/buyer/vps/KPT-1760');
    const got = await tabs(page); await page.close();
    return { ok: same(got, ['overview', 'graphs', 'network', 'snapshots', 'console', 'reinstall', 'upgrade', 'billing']), got, ...r };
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
