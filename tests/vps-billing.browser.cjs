// usage: node tests/vps-billing.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Manage VPS → Billing tab: auto-renew switch (+ confirm before OFF) and billing history (2026-12-03).
// MOCKED session + API: no backend call, the PUT is recorded and answered by the mock.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = () => ({
  user: { id: 'qa-buyer', role: 'BUYER', email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const SUB = { id: 's1', status: 'ACTIVE', autoRenew: true, cancelledAt: null, nextBillingAt: day(5), currentPeriodEnd: day(5), amount: '85000.00', billingCycle: 'MONTHLY', package: { name: 'VPS Basic 2' } };
const vpsWith = (sub) => ({ id: 'v2', status: 'RUNNING', hostname: 'web.example.id', vmId: 106, osTemplate: 'ubuntu-24.04', ipAddress: '31.56.195.3', node: { type: 'PROXMOX', location: 'Jakarta' }, order: { orderNumber: 'KPT-1760', billingCycle: 'MONTHLY', package: { name: 'VPS Basic 2', vcpu: 2, ramMb: 2048, diskGb: 40, features: {} }, seller: { storeName: 'Kepeed Store' } }, subscription: sub, createdAt: day(-60) });
const ORDERS = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, orderNumber: i ? `KPT-1760-R${12 - i}` : 'KPT-1760-R12', amount: '85000.00', status: i === 0 ? 'PENDING_PAYMENT' : 'ACTIVE', paidAt: i === 0 ? null : day(-30 * i), createdAt: day(-30 * i - 1) }));

async function open(browser, { sub = SUB, hourly = null, width = 1280, locale = 'en', historyFail = false } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  const r = { puts: [], pageerrors: [] };
  let current = sub;
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem('nodekpt:portal', 'BUYER'); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() === 'PUT' && u.pathname === '/api/buyer/subscriptions/s1/auto-renew') {
      const body = JSON.parse(req.postData() || '{}');
      r.puts.push(body);
      current = { ...current, autoRenew: body.autoRenew, cancelledAt: body.autoRenew ? null : day(0) };
      return json({ subscription: current });
    }
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me());
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (u.pathname === '/api/buyer/vps/KPT-1760') return json({ instance: vpsWith(current), hourly });
    if (u.pathname === '/api/buyer/subscriptions/s1') return historyFail ? json({ error: 'boom' }, 500) : json({ subscription: { ...current, orders: ORDERS } });
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    return json({});
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(`${base}/buyer/vps/KPT-1760#billing`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('[data-bill-history], [data-bill-history-error]', { timeout: 15000 }).catch(() => {});
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const sw = '[data-autorenew] input[role="switch"]';
const checked = (page) => page.$eval(sw, (e) => e.checked).catch(() => null);
const dialogOpen = (page) => page.$eval('[data-autorenew-dialog]', (d) => d.open).catch(() => null);

const CASES = {
  async historyShowsNewestTen(b) {
    const { page, r } = await open(b);
    const rows = await page.$$eval('[data-bill-history] tbody tr', (trs) => trs.map((tr) => tr.querySelector('a')?.getAttribute('href')));
    const all = await page.$eval('[data-bill-history-all]', (a) => a.getAttribute('href')).catch(() => null);
    await page.close();
    return { ok: rows.length === 10 && rows[0] === '/buyer/invoices/order/KPT-1760-R12' && all === '/buyer/subscriptions/s1', rows: rows.length, first: rows[0], all, ...r };
  },
  async switchReflectsState(b) {
    const { page, r } = await open(b);
    const on = await checked(page); await page.close();
    const p2 = await open(b, { sub: { ...SUB, autoRenew: false, cancelledAt: day(-1) } });
    const off = await checked(p2.page); await p2.page.close();
    return { ok: on === true && off === false, on, off, ...r };
  },
  async offAsksFirstAndCancelKeepsIt(b) {
    const { page, r } = await open(b);
    await page.click(sw); await sleep(300);
    const opened = await dialogOpen(page);
    const focus = await page.evaluate(() => document.activeElement?.getAttribute('value'));
    await page.click('[data-autorenew-dialog] button[value="keep"]'); await sleep(300);
    const after = { open: await dialogOpen(page), checked: await checked(page), puts: r.puts.length };
    await page.close();
    return { ok: opened === true && focus === 'keep' && after.open === false && after.checked === true && after.puts === 0, opened, focus, after, ...r };
  },
  async escapeAlsoKeepsIt(b) {
    const { page, r } = await open(b);
    await page.click(sw); await sleep(300); await page.keyboard.press('Escape'); await sleep(300);
    const res = { open: await dialogOpen(page), checked: await checked(page), puts: r.puts.length };
    await page.close();
    return { ok: res.open === false && res.checked === true && res.puts === 0, res, ...r };
  },
  async offConfirmedSendsFalse(b) {
    const { page, r } = await open(b);
    await page.click(sw); await sleep(300);
    await page.click('[data-autorenew-dialog] button[value="off"]'); await sleep(1500);
    const res = { puts: r.puts, checked: await checked(page) };
    await page.close();
    return { ok: JSON.stringify(res.puts) === '[{"autoRenew":false}]' && res.checked === false, res, pageerrors: r.pageerrors };
  },
  async onNeedsNoDialog(b) {
    const { page, r } = await open(b, { sub: { ...SUB, autoRenew: false, cancelledAt: day(-1) } });
    await page.click(sw); await sleep(1500);
    const res = { puts: r.puts, checked: await checked(page), dialog: await dialogOpen(page) };
    await page.close();
    return { ok: JSON.stringify(res.puts) === '[{"autoRenew":true}]' && res.checked === true && !res.dialog, res, pageerrors: r.pageerrors };
  },
  async hiddenWhenPastDueOrHourly(b) {
    const a = await open(b, { sub: { ...SUB, status: 'PAST_DUE' } });
    const pastDue = await a.page.$(sw); await a.page.close();
    const h = await open(b, { hourly: { rateIdr: 500, billedThrough: day(0) } });
    const hourly = await h.page.$(sw); await h.page.close();
    return { ok: !pastDue && !hourly, pastDue: !!pastDue, hourly: !!hourly, pageerrors: [...a.r.pageerrors, ...h.r.pageerrors] };
  },
  async historyErrorIsShown(b) {
    const { page, r } = await open(b, { historyFail: true });
    const err = await page.$('[data-bill-history-error]'); await page.close();
    return { ok: !!err, ...r };
  },
  async dialogIsCentered(b) {
    const out = {};
    for (const width of [1280, 390]) {
      const { page } = await open(b, { width });
      await page.click(sw); await sleep(300);
      out[width] = await page.$eval('[data-autorenew-dialog]', (d) => { const r = d.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(innerWidth - r.right), bottom: Math.round(innerHeight - r.bottom) }; }).catch(() => null);
      await page.close();
    }
    const centered = (r) => !!r && r.top >= 16 && Math.abs(r.left - r.right) <= 2 && Math.abs(r.top - r.bottom) <= 2;
    return { ok: centered(out[1280]) && centered(out[390]), out };
  },
  async phoneIndonesian(b) {
    const { page, r } = await open(b, { width: 390, locale: 'id' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.click(sw); await sleep(300);
    const text = await page.$eval('[data-autorenew-dialog]', (d) => d.innerText).catch(() => '');
    await page.close();
    return { ok: overflow <= 0 && /berhenti/i.test(text) && !/stops on/i.test(text), overflow, text: text.slice(0, 120), ...r };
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
