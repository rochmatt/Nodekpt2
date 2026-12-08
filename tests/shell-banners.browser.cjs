// usage: node tests/shell-banners.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Dashboard shell nudges show ONE at a time; notifications snooze 30 days (2026-12-03). MOCKED session + API, no writes.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = (role, extra = {}) => ({
  user: { ...extra, id: `qa-${role}`, role, email: 'qa@example.invalid', name: 'Nor Rohmat', fullName: 'Nor Rohmat', emailVerified: true, isVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, profileCompletedAt: day(-30), status: 'ACTIVE', ...extra },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});

async function open(browser, { role = 'BUYER', path = '/buyer', user = {}, profile = { complete: true, missing: [] }, width = 1280, locale = 'en', page: reuse }) {
  const page = reuse || await browser.newPage();
  const r = { pageerrors: [] };
  if (!reuse) {
    await page.setViewport({ width, height: 900 });
    const origin = new URL(base).origin;
    await page.setCookie({ name: 'NEXT_LOCALE', value: locale, url: origin });
    await page.evaluateOnNewDocument((ro) => { try { localStorage.setItem('nodekpt:portal', ro); } catch {} }, role);
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const u = new URL(req.url());
      if (u.origin !== origin) return req.abort('blockedbyclient');
      if (!u.pathname.startsWith('/api/')) return req.continue();
      const json = (b) => req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (req.method() !== 'GET') return json({});
      if (u.pathname === '/api/auth/me') return json(me(role, user));
      if (u.pathname === '/api/auth/profile/completion') return json(profile);
      return json({});
    });
    page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  }
  await page.goto(base + path, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((s) => setTimeout(s, 1500)); // nudges resolve asynchronously
  return { page, r };
}
const shown = (page) => page.$$eval('[data-shell-banner]', (els) => els.map((e) => e.getAttribute('data-shell-banner')));
const closeOne = async (page, id) => { await page.click(`[data-shell-banner="${id}"] [data-banner-close]`); await new Promise((s) => setTimeout(s, 400)); };
const SELLER = { role: 'SELLER', path: '/seller', user: { is2faEnabled: false }, profile: { complete: false, missing: ['phone'] } };

const CASES = {
  async sellerSeesOneNudge(b) {
    const { page, r } = await open(b, SELLER);
    const got = await shown(page); await page.close();
    return { ok: got.join() === 'twofa', got, ...r };
  },
  async closingRevealsNext(b) {
    const { page, r } = await open(b, SELLER);
    await closeOne(page, 'twofa'); const second = await shown(page);
    await closeOne(page, 'profile'); const third = await shown(page);
    await page.close();
    return { ok: second.join() === 'profile' && third.join() === 'push', second, third, ...r };
  },
  async unverifiedBuyerPhone(b) {
    const { page, r } = await open(b, { user: { isVerified: false }, profile: { complete: false, missing: ['phone'] }, width: 390, locale: 'id' });
    const got = await shown(page); await page.close();
    return { ok: got.join() === 'verify', got, ...r };
  },
  async pushSnoozes30Days(b) {
    const { page, r } = await open(b, {});
    const before = await shown(page);
    await closeOne(page, 'push');
    const at = Number(await page.evaluate(() => localStorage.getItem('nodekpt:pushPromptDismissedAt')));
    await open(b, { page }); // same tab, reloaded: the snooze must survive
    const after = await shown(page);
    // A brand-new session (sessionStorage gone) must still respect the snooze.
    await page.evaluate(() => sessionStorage.clear());
    await open(b, { page });
    const newSession = await shown(page);
    await page.close();
    const fresh = Math.abs(Date.now() - at) < 120e3;
    return { ok: before.join() === 'push' && !after.length && !newSession.length && fresh, before, after, newSession, at, ...r };
  },
  async verifiedSellerWith2fa(b) {
    const { page, r } = await open(b, { ...SELLER, user: { is2faEnabled: true } });
    const got = await shown(page); await page.close();
    return { ok: got.join() === 'profile', got, ...r };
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
