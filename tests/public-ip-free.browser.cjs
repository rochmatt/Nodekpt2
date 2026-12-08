// usage: node tests/public-ip-free.browser.cjs <baseUrl> <label>
// Free public IP from a seller-set RAM minimum (2026-12-05): product page, package editor, upgrade tab.
// MOCKED session + API: no backend call, no real account, nothing written.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = (role) => ({
  user: { id: `qa-${role.toLowerCase()}`, role, email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const variant = (id, gb, price, i) => ({ id, name: `${gb}GB`, provider: 'QA', vcpu: 2, ramMb: gb * 1024, diskGb: 40, bandwidthGb: null, priceMonthly: String(price), stock: 5, isActive: true, sortOrder: i, nodeId: null });
const PKG = {
  id: 'pk1', slug: 'rdp-dedicated-ram-fast-speed', name: 'QA VPS', description: 'QA', productType: 'VARIANT', fulfillmentType: 'AUTO', isActive: true, stock: 10,
  location: 'Jakarta', nodeId: 'n1', ipMode: 'BOTH', publicIpSurchargeMonthly: '25000.00', publicIpSetupFee: '50000.00', publicIpFreeMinRamGb: 6,
  vcpu: 2, ramMb: 4096, diskGb: 40, priceMonthly: '70000.00', osTemplates: [], images: [], seller: { storeName: 'QA Store' },
  variants: [variant('g4', 4, 70000, 0), variant('g8', 8, 130000, 1)], upgradeTargetIds: [],
};
const allErrors = [];

async function open(browser, path, role, routes) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const origin = new URL(base).origin;
  const r = { pageerrors: [], writes: [] };
  await page.setCookie({ name: 'NEXT_LOCALE', value: 'en', url: origin });
  await page.evaluateOnNewDocument((portal) => { try { localStorage.setItem('nodekpt:portal', portal); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} }, role);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, code = 200) => req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() !== 'GET') { r.writes.push({ method: req.method(), path: u.pathname, body: JSON.parse(req.postData() || '{}') }); return json({ package: { id: 'pk1' } }); }
    if (u.pathname === '/api/auth/me') return json(me(role));
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    const hit = routes[u.pathname];
    return json(hit !== undefined ? hit : {});
  });
  page.on('pageerror', (e) => { const m = String(e.message).slice(0, 160); r.pageerrors.push(m); allErrors.push(m); });
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle2', timeout: 45000 });
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const publicCard = (page) => page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /^Public IP/.test(x.innerText.trim()));
  return b ? b.innerText.replace(/\s+/g, ' ').trim() : null;
});
// The page layout SSR-checks the slug against the real backend (public GET), so use a live slug; the browser gets the mock.
const SLUG = 'rdp-dedicated-ram-fast-speed';
const productRoutes = { [`/api/marketplace/packages/${SLUG}`]: { package: PKG }, '/api/buyer/wallet': { balance: 0, spendableBalance: 0 } };

const CASES = {
  async productBelowTierPaysAndSeesHint(b) {
    const { page, r } = await open(b, `/marketplace/${SLUG}`, 'BUYER', productRoutes);
    await page.waitForSelector('[data-plan-id="g4"]', { timeout: 15000 }).catch(() => {});
    await page.click('[data-plan-id="g4"]').catch(() => {});
    await sleep(400);
    const card = await publicCard(page);
    await page.close();
    return { ok: /\+Rp\s?25\.000/.test(card || '') && /setup/.test(card || '') && /Free on plans with 6 GB RAM or more/.test(card || '') && !/Free on this plan/.test(card || ''), card, pageerrors: r.pageerrors };
  },
  async productFreeTierShowsFree(b) {
    const { page, r } = await open(b, `/marketplace/${SLUG}`, 'BUYER', productRoutes);
    await page.waitForSelector('[data-plan-id="g8"]', { timeout: 15000 }).catch(() => {});
    await page.click('[data-plan-id="g8"]').catch(() => {});
    await sleep(400);
    const card = await publicCard(page);
    await page.close();
    return { ok: /Free on this plan/.test(card || '') && !/25\.000/.test(card || '') && !/setup/.test(card || ''), card, pageerrors: r.pageerrors };
  },
  async planCardsShowFreeBadge(b) {
    const badge = (page, id) => page.$eval(`[data-plan-id="${id}"] [data-free-ip]`, (e) => e.innerText.trim()).catch(() => null);
    const { page, r } = await open(b, `/marketplace/${SLUG}`, 'BUYER', productRoutes);
    await page.waitForSelector('[data-plan-id="g8"]', { timeout: 15000 }).catch(() => {});
    const g4 = await badge(page, 'g4'); const g8 = await badge(page, 'g8');
    await page.close();
    // A NAT-only package never shows the badge, even with a stale threshold.
    const nat = await open(b, `/marketplace/${SLUG}`, 'BUYER', { ...productRoutes, [`/api/marketplace/packages/${SLUG}`]: { package: { ...PKG, ipMode: 'NAT' } } });
    await nat.page.waitForSelector('[data-plan-id="g8"]', { timeout: 15000 }).catch(() => {});
    const natG8 = await badge(nat.page, 'g8');
    await nat.page.close();
    return { ok: g4 === null && g8 === 'Free public IP' && natG8 === null, g4, g8, natG8, pageerrors: r.pageerrors.concat(nat.r.pageerrors) };
  },
  async editorShowsQualifyingPlansAndSaves(b) {
    const routes = { '/api/seller/nodes': { nodes: [{ id: 'n1', name: 'node-1', type: 'PROXMOX', status: 'ACTIVE' }] }, '/api/seller/packages': { packages: [PKG] }, '/api/seller/nodes/n1/os-images': { images: [] } };
    const { page, r } = await open(b, '/seller/packages/editor/pk1', 'SELLER', routes);
    await page.waitForSelector('#pkg-ipfree', { timeout: 15000 }).catch(() => {});
    const val = await page.$eval('#pkg-ipfree', (e) => e.value).catch(() => null);
    const note = () => page.$eval('#pkg-ipfree', (e) => [...e.parentElement.querySelectorAll('p')].map((p) => p.innerText).join(' | ')).catch(() => null);
    const at6 = await note();
    await page.click('#pkg-ipfree', { clickCount: 3 }); await page.keyboard.type('4'); await sleep(200);
    const at4 = await note();
    await page.click('#pkg-ipfree', { clickCount: 3 }); await page.keyboard.type('64'); await sleep(200);
    const at64 = await note();
    await page.click('#pkg-ipfree', { clickCount: 3 }); await page.keyboard.type('6'); await sleep(200);
    await page.click('button[type="submit"]').catch(() => {});
    await sleep(1500);
    // Why a save did not go out (browser validation or an editor toast), for the report.
    const blocked = await page.evaluate(() => [...document.querySelectorAll('input,select,textarea')].filter((e) => !e.checkValidity()).map((e) => `${e.id || e.name}: ${e.validationMessage}`)
      .concat([...document.querySelectorAll('[role="status"],[role="alert"]')].map((e) => e.innerText.trim()).filter(Boolean)).slice(0, 6));
    const put = r.writes.find((w) => w.method === 'PUT' && w.path === '/api/seller/packages/pk1');
    await page.close();
    return {
      ok: val === '6' && /Free on: 8 GB/.test(at6 || '') && /Free on: 4 GB, 8 GB/.test(at4 || '') && /No plan in this package/.test(at64 || '') && put?.body?.publicIpFreeMinRamGb === 6,
      val, at6, at4, at64, saved: put ? put.body.publicIpFreeMinRamGb : 'no PUT', blocked: put ? undefined : blocked, pageerrors: r.pageerrors,
    };
  },
  async upgradeTabTagsFreePlan(b) {
    const vps = { id: 'v9', hostname: 'qa.example.id', status: 'RUNNING', vmId: '101', ipAddress: '203.0.113.9', specs: { vcpu: 2, ramMb: 4096, diskGb: 40 }, billingMode: 'MONTHLY', node: { type: 'PROXMOX' }, subscription: { status: 'ACTIVE', billingCycle: 'MONTHLY', amount: 95000, nextBillingAt: day(15), currentPeriodEnd: day(15) } };
    const plans = { current: { name: 'QA VPS · 4GB', vcpu: 2, ramMb: 4096, diskGb: 40, amount: 95000 }, cycle: 'MONTHLY', daysRemaining: 15, daysInCycle: 30, periodEnd: day(15),
      plans: [{ packageId: 'pk1', variantId: 'g8', name: 'QA VPS · 8GB', vcpu: 2, ramMb: 8192, diskGb: 40, price: 130000, newAmount: 130000, amount: 17500, publicIpFree: true }] };
    const routes = { '/api/buyer/vps/v9': { instance: vps }, '/api/buyer/vps/v9/plan-upgrades': plans, '/api/buyer/wallet': { balance: 0 }, '/api/buyer/renewal-invoices/open': { invoices: [] } };
    const { page, r } = await open(b, '/buyer/vps/v9#upgrade', 'BUYER', routes);
    await page.waitForFunction(() => /QA VPS · 8GB/.test(document.body.innerText), { timeout: 15000 }).catch(() => {});
    const body = await page.evaluate(() => document.body.innerText);
    await page.close();
    const card = (body.match(/QA VPS · 8GB[\s\S]{0,200}/) || [''])[0].replace(/\s+/g, ' ');
    return { ok: /Public IP free on this plan/.test(card), card: card.slice(0, 160), pageerrors: r.pageerrors };
  },
};

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const out = {};
  for (const [name, fn] of Object.entries(CASES)) {
    try { out[name] = await fn(browser); } catch (e) { out[name] = { ok: false, error: String(e.message).slice(0, 200) }; }
  }
  await browser.close();
  const passed = Object.values(out).filter((x) => x.ok).length;
  console.log(JSON.stringify({ label, passed, total: Object.keys(out).length, out }, null, 2));
  if (process.env.QA_OUT) require('fs').writeFileSync(process.env.QA_OUT, JSON.stringify(out, null, 2));
  process.exit(passed === Object.keys(out).length ? 0 : 1);
})();
