// usage: node tests/rescue.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Manage VPS → Console → Rescue mode for node VPS (2026-12-04, spec docs/superpowers/specs/2026-12-04-rescue-mode-design.md).
// MOCKED session + API: no backend call, no real account, no VPS touched.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = () => ({
  user: { id: 'qa-buyer', role: 'BUYER', email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const VPS = (o = {}) => ({ id: 'v9', status: 'RUNNING', hostname: 'rescue.example.id', vmId: 108, osTemplate: 'ubuntu-22.04', ipAddress: '31.56.195.9', node: { type: 'PROXMOX', location: 'Jakarta' }, order: { orderNumber: 'KPT-1900', billingCycle: 'MONTHLY', expiresAt: day(20), package: { name: 'VPS 2', vcpu: 2, ramMb: 4096, diskGb: 40 } }, ...o });
const READY = { available: true, active: false, reason: null, version: '13.03' };
const ON = { available: true, active: true, reason: null, version: '13.03' };
const allErrors = [];

async function open(browser, { width = 1280, locale = 'en', status = READY, vps = VPS(), post = null } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  const r = { pageerrors: [], posts: [], gets: 0 };
  let current = status;
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem('nodekpt:portal', 'BUYER'); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, code = 200) => req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/api/buyer/vps/v9/rescue') {
      if (req.method() === 'GET') { r.gets++; return json(current); }
      const body = JSON.parse(req.postData() || '{}');
      r.posts.push(body);
      if (post) return json(post.body, post.code);
      current = { ...current, active: body.action === 'enable' };
      return setTimeout(() => json(current), 300);
    }
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me());
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (u.pathname === '/api/buyer/vps/KPT-1900') return json({ instance: vps, hourly: null });
    if (u.pathname === '/api/buyer/vps/v9/dashboard') return json({ instance: vps, capabilities: { console: true }, activity: [], bandwidth: null, usage: null });
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    return json({});
  });
  page.on('pageerror', (e) => { const m = String(e.message).slice(0, 160); r.pageerrors.push(m); allErrors.push(m); });
  await page.goto(`${base}/buyer/vps/KPT-1900#console`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('[data-rescue] [role="status"], [data-rescue-state]', { timeout: 8000 }).catch(() => {});
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const text = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => null);
// Centre first: on phones the fixed bottom nav covers the lowest ~70px.
const tap = async (page, sel) => { await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.click(sel); };

const CASES = {
  async readyNeedsTickThenEnables(b) {
    const { page, r } = await open(b);
    const before = await page.$eval('[data-rescue-action]', (e) => e.disabled).catch(() => null);
    await tap(page, '[data-rescue-ack]');
    const after = await page.$eval('[data-rescue-action]', (e) => e.disabled).catch(() => null);
    await tap(page, '[data-rescue-action]');
    const busy = await text(page, '[data-rescue-action]');
    await page.waitForSelector('[data-rescue-state="on"]', { timeout: 5000 }).catch(() => {});
    const panel = await text(page, '[data-rescue]');
    const tick = await page.$eval('[data-rescue-ack]', (e) => e.checked).catch(() => null);
    await page.close();
    return { ok: before === true && after === false && /Starting rescue mode/.test(busy || '') && r.posts[0]?.action === 'enable' && /Rescue mode is on/.test(panel || '') && /Exit rescue mode/.test(panel || '') && /lsblk/.test(panel || '') && tick === false, before, after, busy, posts: r.posts, panel: panel?.slice(0, 300), pageerrors: r.pageerrors };
  },
  async activeExits(b) {
    const { page, r } = await open(b, { status: ON });
    await tap(page, '[data-rescue-ack]');
    await tap(page, '[data-rescue-action]');
    await page.waitForSelector('[data-rescue-state="off"]', { timeout: 5000 }).catch(() => {});
    const state = await page.$eval('[data-rescue-state]', (e) => e.dataset.rescueState).catch(() => null);
    await page.close();
    return { ok: r.posts[0]?.action === 'disable' && state === 'off', state, posts: r.posts, pageerrors: r.pageerrors };
  },
  async secureBootExplained(b) {
    const { page, r } = await open(b, { status: { available: false, active: false, reason: 'secure-boot', version: null } });
    const msg = await text(page, '[data-rescue-reason]');
    const button = await page.$('[data-rescue-action]');
    await page.close();
    return { ok: /Secure Boot/.test(msg || '') && !button, msg, pageerrors: r.pageerrors };
  },
  async errorShowsUnderButton(b) {
    const { page, r } = await open(b, { post: { code: 409, body: { error: 'x', code: 'NO_ISO' } } });
    await tap(page, '[data-rescue-ack]');
    await tap(page, '[data-rescue-action]');
    await sleep(500);
    const alert = await text(page, '[data-rescue] [role="alert"]');
    const state = await page.$eval('[data-rescue-state]', (e) => e.dataset.rescueState).catch(() => null);
    await page.close();
    return { ok: /isn.t available on this server yet/.test(alert || '') && state === 'off', alert, pageerrors: r.pageerrors };
  },
  async notSupportedHidesSection(b) {
    const { page, r } = await open(b, { status: { available: false, active: false, reason: 'not-supported', version: null } });
    const section = await page.$('[data-rescue]');
    const consoleCard = await text(page, '[role="tabpanel"]');
    await page.close();
    return { ok: !section && /console/i.test(consoleCard || ''), pageerrors: r.pageerrors };
  },
  async nonProxmoxNeverAsks(b) {
    const { page, r } = await open(b, { vps: VPS({ node: { type: 'VIRTUALIZOR', location: 'Jakarta' } }) });
    const section = await page.$('[data-rescue]');
    await page.close();
    return { ok: !section && r.gets === 0, gets: r.gets, pageerrors: r.pageerrors };
  },
  async indonesian(b) {
    const { page, r } = await open(b, { locale: 'id' });
    const panel = await text(page, '[data-rescue]');
    await page.close();
    return { ok: /Mode rescue/.test(panel || '') && /Mulai mode rescue/.test(panel || '') && /konsol/.test(panel || ''), panel: panel?.slice(0, 200), pageerrors: r.pageerrors };
  },
  async phoneBigTargetsNoOverflow(b) {
    const { page, r } = await open(b, { width: 390, locale: 'id', status: ON });
    const m = await page.evaluate(() => {
      const h = (sel) => document.querySelector(sel)?.getBoundingClientRect().height || 0;
      return { overflow: document.documentElement.scrollWidth - innerWidth, button: h('[data-rescue-action]'), check: h('[data-rescue] label') };
    });
    await page.close();
    return { ok: m.overflow <= 0 && m.button >= 44 && m.check >= 44, ...m, pageerrors: r.pageerrors };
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
