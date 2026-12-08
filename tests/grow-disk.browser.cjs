// usage: node tests/grow-disk.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Add-on store disk state + "use the new space" guidance (2026-12-05, spec docs/superpowers/specs/2026-12-05-grow-disk-design.md).
// MOCKED session + API: no backend call, no real account, no VPS touched.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = () => ({
  user: { id: 'qa-buyer', role: 'BUYER', email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const STORE = (disk) => ({
  vpsId: 'v9', hostname: 'disk.example.id',
  current: { vcpu: 2, ramMb: 4096, diskGb: 50, backup: false }, base: { vcpu: 2, ramMb: 4096, diskGb: 40 },
  disk, addons: { vcpu: 0, ramMb: 0, diskGb: 10, backup: false },
  pricing: { vcpu: null, ramGb: null, diskGb: 1000, backup: null },
  cycle: { billingCycle: 'MONTHLY', nextBillingAt: day(15), currentPeriodEnd: day(15), daysRemaining: 15, daysInCycle: 30 },
});
const OK = { sizeGb: 50, targetGb: 50, state: 'ok', family: 'linux' };
const GROWING = (family = 'linux') => ({ sizeGb: 40, targetGb: 50, state: 'growing', family });
const UNKNOWN = { sizeGb: null, targetGb: 50, state: 'unknown', family: null };
const allErrors = [];

async function open(browser, { width = 1280, locale = 'en', disks = [OK] } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  const r = { pageerrors: [], posts: [], gets: 0 };
  await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem('nodekpt:portal', 'BUYER'); localStorage.setItem('nodekpt:pushPromptDismissedAt', String(Date.now())); } catch {} });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, code = 200) => req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/api/buyer/vps/v9/addons' && req.method() === 'GET') return json(STORE(disks[Math.min(r.gets++, disks.length - 1)]));
    if (u.pathname === '/api/buyer/vps/v9/addons/quote') {
      return json({ items: [{ kind: 'DISK', label: 'Disk +10 GB', quantity: 10, prorated: 5000, monthlyDelta: 10000 }], proratedTotal: 5000, monthlyDelta: 10000, daysRemaining: 15, daysInCycle: 30, newSpec: { vcpu: 2, ramMb: 4096, diskGb: 60, backup: false } });
    }
    if (u.pathname === '/api/buyer/vps/v9/addons') { r.posts.push(JSON.parse(req.postData() || '{}')); return json({ purchases: [{ id: 'p1' }] }); }
    if (req.method() !== 'GET') return json({});
    if (u.pathname === '/api/auth/me') return json(me());
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (u.pathname === '/api/buyer/wallet') return json({ balance: 100000, spendableBalance: 100000 });
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    return json({});
  });
  page.on('pageerror', (e) => { const m = String(e.message).slice(0, 160); r.pageerrors.push(m); allErrors.push(m); });
  await page.goto(`${base}/buyer/vps/v9/upgrade`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForFunction(() => /Current spec|Spec sekarang/.test(document.body.innerText), { timeout: 8000 }).catch(() => {});
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const text = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => null);

const CASES = {
  async okShowsRealSize(b) {
    const { page, r } = await open(b);
    const ok = await text(page, '[data-testid="disk-ok"]');
    const growing = await text(page, '[data-testid="disk-growing"]');
    const guide = await text(page, '[data-testid="disk-guide"]');
    await page.close();
    return { ok: /Disk on the server: 50 GB/.test(ok || '') && growing === null && guide === null, okLine: ok, pageerrors: r.pageerrors };
  },
  async growingLinuxThenRefreshes(b) {
    const { page, r } = await open(b, { disks: [GROWING('linux'), OK] });
    const growing = await text(page, '[data-testid="disk-growing"]');
    const role = await page.$eval('[data-testid="disk-growing"]', (e) => e.getAttribute('role')).catch(() => null);
    const guide = await text(page, '[data-testid="disk-guide"]');
    await page.waitForSelector('[data-testid="disk-ok"]', { timeout: 20000 }).catch(() => {});
    const after = await text(page, '[data-testid="disk-ok"]');
    const guideAfter = await text(page, '[data-testid="disk-guide"]');
    await page.close();
    return {
      ok: /Adding disk space: 40 → 50 GB/.test(growing || '') && /retry automatically/.test(growing || '') && role === 'status'
        && /growpart/.test(guide || '') && !/Extend Volume/.test(guide || '') && /50 GB/.test(after || '') && guideAfter === null && r.gets >= 2,
      growing, guide, after, gets: r.gets, pageerrors: r.pageerrors,
    };
  },
  async growingWindowsGuide(b) {
    const { page, r } = await open(b, { disks: [GROWING('windows')] });
    const guide = await text(page, '[data-testid="disk-guide"]');
    await page.close();
    return { ok: /Extend Volume/.test(guide || '') && !/growpart/.test(guide || ''), guide, pageerrors: r.pageerrors };
  },
  async unknownStaysQuiet(b) {
    const { page, r } = await open(b, { disks: [UNKNOWN] });
    const body = await text(page, 'body');
    const lines = await page.$$eval('[data-testid^="disk-"]', (els) => els.length);
    await page.close();
    return { ok: lines === 0 && /50 GB Disk/.test(body || ''), lines, pageerrors: r.pageerrors };
  },
  async diskPurchaseStaysAndGuides(b) {
    const { page, r } = await open(b, { disks: [OK, GROWING('linux')] });
    await page.evaluate(() => {
      const row = [...document.querySelectorAll('div')].reverse().find((d) => /Add disk space/.test(d.innerText) && d.querySelector('button'));
      [...row.querySelectorAll('button')].find((x) => x.innerText.trim() === '+').click();
    });
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((x) => /Pay & apply|Bayar/i.test(x.innerText) && !x.disabled), { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /Pay & apply|Bayar/i.test(x.innerText)).click());
    await page.waitForSelector('[data-testid="disk-guide"]', { timeout: 8000 }).catch(() => {});
    const guide = await text(page, '[data-testid="disk-guide"]');
    const growing = await text(page, '[data-testid="disk-growing"]');
    const url = page.url();
    await page.close();
    return { ok: r.posts.length === 1 && r.posts[0].diskGb > 0 && /\/upgrade$/.test(url) && /growpart/.test(guide || '') && /40 → 50 GB/.test(growing || ''), posts: r.posts, url, guide, pageerrors: r.pageerrors };
  },
  async indonesian(b) {
    const { page, r } = await open(b, { locale: 'id', disks: [GROWING('windows')] });
    const growing = await text(page, '[data-testid="disk-growing"]');
    const guide = await text(page, '[data-testid="disk-guide"]');
    await page.close();
    return { ok: /Menambah ruang disk: 40 → 50 GB/.test(growing || '') && /Pakai ruang disk baru/.test(guide || '') && /Extend Volume/.test(guide || ''), growing, guide, pageerrors: r.pageerrors };
  },
  async phoneNoOverflow(b) {
    const { page, r } = await open(b, { width: 390, disks: [GROWING('linux')] });
    const m = await page.evaluate(() => {
      const box = (sel) => { const e = document.querySelector(sel)?.getBoundingClientRect(); return e ? { w: Math.round(e.width), right: Math.round(e.right) } : null; };
      return { overflow: document.documentElement.scrollWidth - innerWidth, growing: box('[data-testid="disk-growing"]'), guide: box('[data-testid="disk-guide"]'), vw: innerWidth };
    });
    await page.close();
    return { ok: m.overflow <= 0 && m.growing && m.guide && m.growing.right <= m.vw && m.guide.right <= m.vw, ...m, pageerrors: r.pageerrors };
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
