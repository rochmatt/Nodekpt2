// usage: node tests/rdns.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Manage VPS → Network: Reverse DNS per IPv4 for HostHatch VPS (2026-12-04, spec docs/superpowers/specs/2026-12-04-rdns-design.md).
// MOCKED session + API: no backend call, no real account.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const IP = '203.0.113.7';
const me = () => ({
  user: { id: 'qa-buyer', role: 'BUYER', email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const row = (extra) => ({ canControl: true, processing: false, powerState: 'running', status: 'RUNNING', hostname: 'qa.example.id', ipAddress: IP, ipv6: null, os: 'ubuntu-24.04', loginUsername: 'root', password: null, location: 'Singapore', order: { id: 'o1', orderNumber: 'KPT-9001', package: { name: 'Cloud 2' } }, ...extra });
const LISTS = {
  vultr: { vultrVps: [row({ vultr: true, vultrServiceId: 'svc1' })] },
  hosthatch: { hosthatchVps: [row({ hosthatchServiceId: 'svc1' })] },
};
const allErrors = [];

async function open(browser, { width = 1280, locale = 'en', provider = 'hosthatch', available = true } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  const r = { pageerrors: [], rdnsCalls: [] };
  let ptr = 'srv.example.net';
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem('nodekpt:portal', 'BUYER'); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname.endsWith('/rdns')) {
      const body = req.method() === 'PUT' ? JSON.parse(req.postData() || '{}') : null;
      r.rdnsCalls.push({ method: req.method(), path: u.pathname, body });
      if (req.method() === 'GET') return json(available ? { available: true, rows: [{ address: IP, ptr }] } : { available: false });
      if (body?.ptr === 'nope.example.com') return json({ error: 'x', code: 'NO_A_RECORD', name: 'nope.example.com', ip: IP }, 422);
      ptr = body?.ptr || null;
      return json({ rows: [{ address: IP, ptr }] });
    }
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me());
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (u.pathname === '/api/buyer/vps') return json(LISTS[provider] || {});
    if (u.pathname.endsWith('/activity')) return json({ activity: [] });
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    if (u.pathname.startsWith('/api/hold-case/')) return json({ case: null });
    return json({});
  });
  page.on('pageerror', (e) => { const m = String(e.message).slice(0, 160); r.pageerrors.push(m); allErrors.push(m); });
  await page.goto(`${base}/buyer/vps/provider/${provider}/svc1#network`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('[role="tabpanel"]', { timeout: 15000 }).catch(() => {});
  await sleep(400);
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const panelText = (page) => page.$eval('[data-rdns]', (e) => e.innerText).catch(() => null);
// Centre first: on phones the fixed bottom nav covers the lowest ~70px, where a plain click would land.
const tap = async (page, sel) => { await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.click(sel); };
async function edit(page, value) {
  await tap(page, '[data-rdns-edit]');
  await page.waitForSelector('[data-rdns-input]', { timeout: 3000 });
  await page.$eval('[data-rdns-input]', (e) => { e.select(); });
  await page.keyboard.press('Backspace');
  await page.type('[data-rdns-input]', value);
  await tap(page, '[data-rdns-save]');
  await sleep(600);
}

const CASES = {
  async listsEachIpv4WithItsPtr(b) {
    const { page, r } = await open(b);
    const text = await panelText(page); await page.close();
    return { ok: !!text && /Reverse DNS/.test(text) && text.includes(IP) && text.includes('srv.example.net'), text: text?.slice(0, 200), ...r };
  },
  async savesANameAndShowsIt(b) {
    const { page, r } = await open(b);
    await edit(page, 'mail.example.com');
    const text = await panelText(page);
    // The provider saves at once but public DNS shows it minutes later: the toast must say so (2026-12-04 live test).
    const toast = await page.$$eval('[class*="toastMessage"]', (els) => els.map((e) => e.innerText).join(' | ')).catch(() => '');
    await page.close();
    const put = r.rdnsCalls.find((c) => c.method === 'PUT');
    return { ok: !!put && put.body.address === IP && put.body.ptr === 'mail.example.com' && text.includes('mail.example.com') && !text.includes('srv.example.net') && /few minutes/i.test(toast), put, toast, text: text?.slice(0, 200), ...r };
  },
  async missingARecordShowsUnderFieldAndKeepsInput(b) {
    const { page, r } = await open(b);
    await edit(page, 'nope.example.com');
    const alert = await page.$eval('[data-rdns] [role="alert"]', (e) => e.innerText).catch(() => '');
    const value = await page.$eval('[data-rdns-input]', (e) => e.value).catch(() => null);
    await page.close();
    return { ok: alert.includes('nope.example.com') && alert.includes(IP) && value === 'nope.example.com', alert, value, ...r };
  },
  async unavailableKeepsTheNetworkRows(b) {
    const { page, r } = await open(b, { available: false });
    const text = await panelText(page);
    const tab = await page.$eval('[role="tabpanel"]', (e) => e.innerText).catch(() => '');
    await page.close();
    return { ok: !!text && /temporarily unavailable/i.test(text) && tab.includes(IP), text, ...r };
  },
  async otherProvidersHaveNoSection(b) {
    const { page, r } = await open(b, { provider: 'vultr' });
    const text = await panelText(page);
    const tab = await page.$eval('[role="tabpanel"]', (e) => e.innerText).catch(() => '');
    await page.close();
    return { ok: text === null && !/Reverse DNS/.test(tab) && tab.includes(IP) && r.rdnsCalls.length === 0, calls: r.rdnsCalls.length, ...r };
  },
  async indonesian(b) {
    const { page, r } = await open(b, { locale: 'id' });
    const edit = await page.$eval('[data-rdns-edit]', (e) => e.innerText.trim()).catch(() => null);
    await page.close();
    return { ok: edit === 'Ubah', edit, ...r };
  },
  async phoneNoOverflowAndBigTargets(b) {
    const { page, r } = await open(b, { width: 390, locale: 'id' });
    const editH = await page.$eval('[data-rdns-edit]', (e) => e.getBoundingClientRect().height).catch(() => 0);
    await tap(page, '[data-rdns-edit]').catch(() => {});
    await sleep(200);
    const m = await page.evaluate(() => {
      const h = (s) => document.querySelector(s)?.getBoundingClientRect().height || 0;
      return { overflow: document.documentElement.scrollWidth - innerWidth, input: h('[data-rdns-input]'), save: h('[data-rdns-save]') };
    });
    await page.close();
    return { ok: m.overflow <= 0 && editH >= 44 && m.input >= 44 && m.save >= 44, editH, ...m, ...r };
  },
  async noPageErrorsAnywhere() {
    return { ok: allErrors.length === 0, errors: allErrors.slice(0, 3) };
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
