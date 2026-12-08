// usage: node tests/breadcrumb.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Client-area breadcrumb (2026-12-04, spec docs/superpowers/specs/2026-12-04-breadcrumb-design.md).
// MOCKED session + API: no backend call, never a real account.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const CUID = 'cmf3x9k2a0001abcd1234efgh';
const me = (role) => ({
  user: { id: `qa-${role}`, role, email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const vultr = { canControl: true, processing: false, powerState: 'running', status: 'RUNNING', hostname: 'qa.example.id', ipAddress: '203.0.113.7', os: 'ubuntu-24.04', loginUsername: 'root', location: 'Singapore', vultrServiceId: 'svc1', order: { id: 'o1', orderNumber: 'KPT-9001', package: { name: 'Cloud 2' } } };
const order = { id: 'o9', orderNumber: 'KPT-9', status: 'ACTIVE', createdAt: day(-3), totalAmount: 100000, amount: 100000, billingCycle: 'MONTHLY', package: { name: 'Cloud 2', fulfillmentType: 'VPS' }, seller: { storeName: 'QA Store' }, buyer: { email: 'b@example.invalid', name: 'B' } };
const ticket = { id: CUID, subject: 'Website down', status: 'OPEN', category: 'TECHNICAL', priority: 'NORMAL', createdAt: day(-1), updatedAt: day(-1), messages: [], replies: [] };

function answer(u) {
  const p = u.pathname;
  if (p === '/api/buyer/vps') return { vultrVps: [vultr] };
  if (p === '/api/buyer/orders/KPT-9' || p === '/api/seller/orders/KPT-9') return { order };
  if (p === `/api/support/tickets/${CUID}`) return { ticket };
  if (p.startsWith('/api/hold-case/')) return { case: null };
  if (p.endsWith('/activity')) return { activity: [] };
  if (p === '/api/buyer/renewal-invoices/open') return { invoices: [] };
  if (p === '/api/buyer/disputes') return { disputes: [] };
  if (p.endsWith('/ipblocks')) return { blocks: [], ipBlocks: [] };
  if (p.endsWith('/bridges')) return { bridges: [] };
  return {};
}

async function open(browser, path, { role = 'BUYER', width = 1280, locale = 'en' } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 860 });
  const origin = new URL(base).origin;
  const r = { pageerrors: [] };
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument((portal) => { try { localStorage.setItem('nodekpt:portal', portal); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} }, role);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b) => req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me(role));
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    return json(answer(u));
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('header', { timeout: 15000 }).catch(() => {});
  await sleep(500);
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
// Visible crumbs: [{ text, href, current }]
const crumbs = (page) => page.$$eval('nav[data-breadcrumb] li', (lis) => lis.filter((li) => li.offsetParent).map((li) => {
  const a = li.querySelector('a'), cur = li.querySelector('[aria-current="page"]');
  return { text: (a || cur || li).textContent.trim(), href: a ? a.getAttribute('href') : null, current: !!cur };
}));
const hasTrail = (page) => page.$('nav[data-breadcrumb]').then(Boolean);
// Route "← back" links left outside the breadcrumb (lucide ArrowLeft icon inside a link or button in <main>).
const oldBackLinks = (page) => page.$$eval('main a, main button', (els) => els
  .filter((e) => e.offsetParent && !e.closest('nav[data-breadcrumb]') && e.querySelector('svg.lucide-arrow-left'))
  .map((e) => e.textContent.trim().slice(0, 40)));

const CASES = {
  async trailOnOrderDetail(b) {
    const { page, r } = await open(b, '/buyer/orders/KPT-9');
    const c = await crumbs(page); await page.close();
    return { ok: c.length === 2 && c[0].href === '/buyer/orders' && !c[0].current && c[1].text === 'KPT-9' && c[1].current, c, ...r };
  },
  async noneOnSidebarPage(b) {
    const { page, r } = await open(b, '/buyer/orders');
    const t = await hasTrail(page); await page.close();
    return { ok: !t, trail: t, ...r };
  },
  async noneWithoutParent(b) {
    const { page, r } = await open(b, '/buyer/pay/qris/x');
    const t = await hasTrail(page); await page.close();
    return { ok: !t, trail: t, pageerrors: [] }; // the QRIS page itself is not under test here
  },
  async sellerNodeIpam(b) {
    const { page, r } = await open(b, '/seller/nodes/n1/ipam', { role: 'SELLER' });
    const c = await crumbs(page); await page.close();
    return { ok: c.length === 3 && c[0].href === '/seller/nodes' && c[1].href === '/seller/nodes?node=n1' && c[2].text === 'IPAM' && c[2].current, c, ...r };
  },
  async phoneParentOnly(b) {
    const { page, r } = await open(b, '/buyer/orders/KPT-9', { width: 390, locale: 'id' });
    const m = await page.evaluate(() => {
      const back = document.querySelector('nav[data-breadcrumb] [data-breadcrumb-back]');
      const box = back && back.offsetParent ? back.getBoundingClientRect() : null;
      return { href: back?.getAttribute('href') || null, text: back?.textContent.trim() || null, h: box ? Math.round(box.height) : 0, list: !!document.querySelector('nav[data-breadcrumb] ol')?.offsetParent };
    });
    await page.setViewport({ width: 360, height: 800 }); await sleep(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.close();
    return { ok: m.href === '/buyer/orders' && m.h >= 44 && !m.list && overflow <= 0, ...m, overflow, ...r };
  },
  async realNameReplacesFallback(b) {
    const { page, r } = await open(b, `/buyer/support/${CUID}`);
    const c = await crumbs(page); await page.close();
    return { ok: c.length === 2 && c[0].href === '/buyer/support' && c[1].text === 'Website down', c, ...r };
  },
  async vpsHostname(b) {
    const { page, r } = await open(b, '/buyer/vps/provider/vultr/svc1');
    const c = await crumbs(page); const back = await oldBackLinks(page);
    const allServers = await page.$$eval('main a[href="/buyer/vps"]', (els) => els.filter((e) => !e.closest('nav[data-breadcrumb]')).length);
    await page.close();
    return { ok: c.length === 2 && c[0].href === '/buyer/vps' && c[1].text === 'qa.example.id' && allServers === 0 && !back.length, c, allServers, back, ...r };
  },
  async noOldBackLinks(b) {
    const out = {};
    for (const [path, role] of [['/buyer/orders/KPT-9', 'BUYER'], ['/seller/orders/KPT-9', 'SELLER'], ['/seller/nodes/n1/ipam', 'SELLER'], [`/buyer/support/${CUID}`, 'BUYER']]) {
      const { page } = await open(b, path, { role });
      out[path] = { back: await oldBackLinks(page), trail: await hasTrail(page) };
      await page.close();
    }
    return { ok: Object.values(out).every((v) => v.trail && !v.back.length), out };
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
