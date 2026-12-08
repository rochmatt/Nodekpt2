// usage: node tests/global-search.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Header global search (2026-12-04, spec docs/superpowers/specs/2026-12-04-global-search-design.md).
// MOCKED session + API: no backend call. Search requests are recorded (q + time) and answered by the mock.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = (role) => ({
  user: { id: `qa-${role}`, role, email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE', ...(role === 'ADMIN' ? { adminRole: 'SUPER' } : {}) },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const row = { canControl: true, processing: false, powerState: 'running', status: 'RUNNING', hostname: 'qa.example.id', ipAddress: '203.0.113.7', os: 'ubuntu-24.04', loginUsername: 'root', location: 'Singapore', vultrServiceId: 'svc1', order: { id: 'o1', orderNumber: 'KPT-9001', package: { name: 'Cloud 2' } } };
const BUYER = { groups: [
  { key: 'vps', items: [{ id: 'v1', title: 'web.example.id', subtitle: '203.0.113.7 · KPT-1', status: 'RUNNING', href: '/buyer/vps/KPT-1' }] },
  { key: 'orders', items: [{ id: 'o2', title: 'KPT-2', subtitle: 'Cloud 2', status: 'ACTIVE', href: '/buyer/orders/KPT-2' }] },
  { key: 'invoices', items: [{ id: 'm1', title: 'MINV-1', subtitle: 'Renewal web', status: 'UNPAID', href: '/buyer/invoices/MINV-1' }] },
  { key: 'tickets', items: [{ id: 't1', title: 'web down', subtitle: null, status: 'OPEN', href: '/buyer/support/t1' }] },
] };
const SELLER = { groups: [
  { key: 'nodes', items: [{ id: 'n1', title: 'pve-node', subtitle: 'pve.example.id', status: 'ACTIVE', href: '/seller/nodes/n1/vms' }] },
  { key: 'vms', items: [{ id: 'a', title: 'node-vm', subtitle: '192.168.1.100 · VMID 102', status: 'READY', href: '/seller/nodes/n1/vms/102' }] },
  { key: 'customerVps', items: [{ id: 'c1', title: 'node-web', subtitle: '31.56.195.3', status: 'RUNNING', href: '/seller/customer-vps/c1' }] },
] };
const PATHS = { BUYER: '/buyer/vps/provider/vultr/svc1', SELLER: '/seller/orders', ADMIN: '/admin' };

async function open(browser, { role = 'BUYER', width = 1280, locale = 'en', delays = {}, fail = [] } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 860 });
  const origin = new URL(base).origin;
  const r = { searches: [], pageerrors: [] };
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument((portal) => { try { localStorage.setItem('nodekpt:portal', portal); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} }, role);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me(role));
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (u.pathname === '/api/buyer/search' || u.pathname === '/api/seller/search') {
      const q = u.searchParams.get('q');
      r.searches.push({ q, at: Date.now() });
      const answer = () => (fail.includes(q) ? json({ error: 'boom' }, 500) : q === 'zzzz' ? json({ q, groups: [] }) : json({ q, ...(u.pathname.startsWith('/api/seller') ? SELLER : BUYER), ...(q === 'abc' ? { groups: [{ key: 'tickets', items: [{ id: 't9', title: 'abc ticket', subtitle: null, status: 'OPEN', href: '/buyer/support/t9' }] }] } : {}) }));
      return delays[q] ? setTimeout(answer, delays[q]) : answer();
    }
    if (u.pathname === '/api/buyer/vps') return json({ vultrVps: [row] });
    if (u.pathname.endsWith('/activity')) return json({ activity: [] });
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    return json({});
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(`${base}${PATHS[role]}`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('header', { timeout: 15000 }).catch(() => {});
  await sleep(300);
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const isOpen = (page) => page.$eval('dialog[data-global-search]', (d) => d.open).catch(() => false);
const optionHrefs = (page) => page.$$eval('dialog[data-global-search] [role="option"]', (els) => els.map((e) => e.dataset.href));
const groupKeys = (page) => page.$$eval('dialog[data-global-search] [data-group]', (els) => els.map((e) => e.dataset.group));
async function openByClick(page) { await page.click('[data-global-search-open]'); await sleep(250); }
async function type(page, text, delay = 30) { await page.type('[data-global-search-input]', text, { delay }); }

const CASES = {
  async opensByClickCtrlKAndSlash(b) {
    const { page, r } = await open(b);
    await openByClick(page); const click = await isOpen(page);
    await page.keyboard.press('Escape'); await sleep(200);
    await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control'); await sleep(250);
    const ctrlK = await isOpen(page);
    const focused = await page.evaluate(() => document.activeElement?.hasAttribute('data-global-search-input'));
    await page.keyboard.press('Escape'); await sleep(200);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('/'); await sleep(250);
    const slash = await isOpen(page);
    await page.close();
    return { ok: click && ctrlK && focused && slash, click, ctrlK, focused, slash, ...r };
  },
  async pagesWithoutRequest(b) {
    const { page, r } = await open(b);
    await openByClick(page); await type(page, 'w'); await sleep(600);
    const hrefs = await optionHrefs(page); await page.close();
    return { ok: hrefs.includes('/buyer/wallet') && r.searches.length === 0, hrefs, searches: r.searches.length, pageerrors: r.pageerrors };
  },
  async debounceOneRequest(b) {
    const { page, r } = await open(b);
    await openByClick(page); await type(page, 'web.ex'); await sleep(700);
    await page.close();
    return { ok: r.searches.length === 1 && r.searches[0].q === 'web.ex', searches: r.searches.map((s) => s.q), pageerrors: r.pageerrors };
  },
  async resultsGroupedInOrder(b) {
    const { page, r } = await open(b);
    await openByClick(page); await type(page, 'web'); await sleep(700);
    const keys = await groupKeys(page);
    const marks = await page.$$eval('dialog[data-global-search] mark', (els) => els.map((e) => e.textContent));
    await page.close();
    return { ok: JSON.stringify(keys) === JSON.stringify(['vps', 'orders', 'invoices', 'tickets']) && marks.includes('web'), keys, marks: marks.slice(0, 4), ...r };
  },
  async keyboardEnterNavigates(b) {
    const { page, r } = await open(b);
    await openByClick(page); await type(page, 'web'); await sleep(700);
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    const target = await page.$eval('dialog[data-global-search] [role="option"][aria-selected="true"]', (e) => e.dataset.href).catch(() => null);
    const active = await page.$eval('[data-global-search-input]', (e) => e.getAttribute('aria-activedescendant')).catch(() => null);
    await page.keyboard.press('Enter');
    await page.waitForFunction((t) => location.pathname === t, { timeout: 10000 }, target).catch(() => {});
    const path = await page.evaluate(() => location.pathname);
    const stillOpen = await isOpen(page);
    await page.close();
    return { ok: target === '/buyer/invoices/MINV-1' && !!active && path === target && !stillOpen, target, active, path, stillOpen, pageerrors: r.pageerrors.filter((e) => !/Failed to fetch|NetworkError/.test(e)) };
  },
  async escRestoresFocus(b) {
    const { page, r } = await open(b);
    await openByClick(page); await page.keyboard.press('Escape'); await sleep(250);
    const closed = !(await isOpen(page));
    const back = await page.evaluate(() => document.activeElement?.hasAttribute('data-global-search-open'));
    await page.close();
    return { ok: closed && back, closed, back, ...r };
  },
  async emptyState(b) {
    const { page, r } = await open(b);
    await openByClick(page); await type(page, 'zzzz'); await sleep(700);
    const text = await page.$eval('[data-global-search-empty]', (e) => e.innerText).catch(() => null);
    await page.close();
    return { ok: !!text && text.includes('zzzz'), text, ...r };
  },
  async errorKeepsPages(b) {
    const { page, r } = await open(b, { fail: ['inv'] });
    await openByClick(page); await type(page, 'inv'); await sleep(700);
    const err = await page.$('[data-global-search-error]');
    const hrefs = await optionHrefs(page);
    await page.close();
    return { ok: !!err && hrefs.includes('/buyer/invoices'), err: !!err, hrefs, ...r };
  },
  async staleResponseIgnored(b) {
    const { page, r } = await open(b, { delays: { ab: 900, abc: 50, zz: 800 } });
    await openByClick(page); await type(page, 'ab'); await sleep(400); await type(page, 'c'); await sleep(1300);
    const hrefs = await optionHrefs(page);
    await page.click('[data-global-search-input]', { clickCount: 3 }); await type(page, 'zz', 10); await sleep(350);
    await page.keyboard.press('Escape'); await sleep(900);
    const reopened = await isOpen(page);
    await page.close();
    return { ok: JSON.stringify(hrefs) === JSON.stringify(['/buyer/support/t9']) && !reopened, hrefs, reopened, searches: r.searches.map((s) => s.q), pageerrors: r.pageerrors };
  },
  async slashIgnoredInInputs(b) {
    const { page, r } = await open(b);
    await page.evaluate(() => { const i = document.createElement('input'); i.id = 'qa-field'; document.querySelector('main, body').prepend(i); });
    await page.focus('#qa-field'); await page.keyboard.press('/'); await sleep(250);
    const opened = await isOpen(page);
    const value = await page.$eval('#qa-field', (i) => i.value);
    await page.close();
    return { ok: !opened && value === '/', opened, value, ...r };
  },
  async sellerGroups(b) {
    const { page, r } = await open(b, { role: 'SELLER' });
    await openByClick(page); await type(page, 'node'); await sleep(700);
    const keys = await groupKeys(page);
    const hrefs = await optionHrefs(page);
    await page.close();
    return { ok: JSON.stringify(keys.filter((k) => k !== 'pages')) === JSON.stringify(['nodes', 'vms', 'customerVps']) && hrefs.includes('/seller/nodes/n1/vms/102') && r.searches.length === 1, keys, searches: r.searches.length, pageerrors: r.pageerrors };
  },
  async hiddenForAdmin(b) {
    const { page, r } = await open(b, { role: 'ADMIN' });
    const trigger = await page.$('[data-global-search-open]');
    const header = await page.$('header');
    await page.close();
    return { ok: !trigger && !!header, trigger: !!trigger, header: !!header, ...r };
  },
  async phoneIndonesian(b) {
    const { page, r } = await open(b, { width: 390, locale: 'id' });
    const before = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await openByClick(page);
    const box = await page.$eval('dialog[data-global-search]', (d) => { const x = d.getBoundingClientRect(); return { w: Math.round(x.width), left: Math.round(x.left) }; }).catch(() => null);
    const placeholder = await page.$eval('[data-global-search-input]', (i) => i.placeholder).catch(() => '');
    await page.close();
    return { ok: before <= 0 && !!box && box.w >= 370 && /Cari/.test(placeholder), before, box, placeholder, ...r };
  },
  // Live buyer phone header (before search) is 2 rows, ~120px: icons row + Katalog/Keranjang row. The search icon must not add a 3rd.
  async phoneBuyerHeaderTwoRows(b) {
    const { page, r } = await open(b, { width: 390, locale: 'id' });
    const m = await page.evaluate(() => {
      const top = (el) => (el ? Math.round(el.getBoundingClientRect().top) : null);
      const header = document.querySelector('header');
      return { height: Math.round(header.getBoundingClientRect().height), trigger: top(document.querySelector('[data-global-search-open]')), shortcut: top(header.querySelector('a[href="/marketplace"]')) };
    });
    await page.close();
    return { ok: m.height <= 125 && m.trigger !== null && Math.abs(m.trigger - m.shortcut) <= 2, ...m, ...r };
  },
  // Live buyer tablet header (820px, drawer mode) is one 69px row; the search trigger must not wrap it.
  async tabletBuyerHeaderOneRow(b) {
    const { page, r } = await open(b, { width: 820 });
    const m = await page.evaluate(() => ({ height: Math.round(document.querySelector('header').getBoundingClientRect().height), trigger: !!document.querySelector('[data-global-search-open]')?.offsetParent }));
    await page.close();
    return { ok: m.trigger && m.height <= 75, ...m, ...r };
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
