// usage: node tests/vps-readiness.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Manage VPS → Overview "Server readiness" card: power + uptime, OS from the guest agent, agent status,
// fix advice, polling after boot (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-readiness-design.md).
// MOCKED session + API: no backend call.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const me = () => ({
  user: { id: 'qa-buyer', role: 'BUYER', email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const VPS = (o = {}) => ({ id: 'v9', status: 'RUNNING', hostname: 'ready.example.id', vmId: 108, osTemplate: 'ubuntu-22.04', ipAddress: '31.56.195.9', node: { type: 'PROXMOX', location: 'Jakarta' }, order: { orderNumber: 'KPT-1900', billingCycle: 'MONTHLY', expiresAt: day(20), package: { name: 'VPS 2', vcpu: 2, ramMb: 4096, diskGb: 40 } }, ...o });
const R = (o = {}) => ({ supported: true, power: 'RUNNING', uptimeSec: 2 * 86400 + 600, agent: 'ok', os: { name: 'Ubuntu 22.04.5 LTS', kernel: '5.15.0-204-generic' }, family: 'linux', checkedAt: new Date().toISOString(), viewer: 'buyer', ...o });

/** answers: one readiness body, or a list served in order (the last repeats); delayMs slows the readiness call. */
async function open(browser, { width = 1280, locale = 'en', answers = R(), vps = VPS(), delayMs = 0 } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  const r = { readinessCalls: 0, pageerrors: [] };
  const list = Array.isArray(answers) ? answers : [answers];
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
    if (u.pathname === '/api/buyer/vps/KPT-1900') return json({ instance: vps, hourly: null });
    if (u.pathname === '/api/buyer/vps/v9/dashboard') return json({ instance: vps, capabilities: {}, activity: [], bandwidth: null, usage: { cpuPct: 12, ramUsedMb: 1500, capturedAt: day(0) } });
    if (u.pathname === '/api/buyer/vps/v9/readiness') {
      const body = list[Math.min(r.readinessCalls, list.length - 1)];
      r.readinessCalls++;
      return delayMs ? setTimeout(() => json(body), delayMs) : json(body);
    }
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    return json({});
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(`${base}/buyer/vps/KPT-1900`, { waitUntil: delayMs ? 'domcontentloaded' : 'networkidle2', timeout: 45000 });
  if (!delayMs) await page.waitForSelector('[data-readiness-state]:not([data-readiness-state="checking"])', { timeout: 12000 }).catch(() => {});
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const state = (page) => page.$eval('[data-readiness-state]', (e) => e.dataset.readinessState).catch(() => null);
const text = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => null);

const CASES = {
  async readyLinux(b) {
    const { page, r } = await open(b);
    const s = await state(page), card = await text(page, '[data-readiness]'), advice = await page.$('[data-readiness-advice]');
    const heading = await page.$eval('[data-readiness] h2', (h) => h.textContent.trim()).catch(() => null);
    await page.close();
    return { ok: s === 'ready' && /Ubuntu 22\.04\.5 LTS/.test(card) && /5\.15\.0-204-generic/.test(card) && /2 days/.test(card) && !advice && !!heading, s, heading, card, pageerrors: r.pageerrors };
  },
  async windowsNoAgentAdvice(b) {
    const { page, r } = await open(b, { answers: R({ agent: 'notRunning', os: null, family: 'windows', uptimeSec: 9000 }), vps: VPS({ osTemplate: 'win-server-2022' }) });
    const s = await state(page), advice = await text(page, '[data-readiness-advice]');
    const icon = await page.$('[data-readiness-state] svg');
    await page.close();
    return { ok: s === 'noAgent' && /virtio-win/i.test(advice || '') && /password/i.test(advice || '') && !!icon, s, advice, pageerrors: r.pageerrors };
  },
  async linuxNoAgentCommand(b) {
    const { page, r } = await open(b, { answers: R({ agent: 'notRunning', os: null, uptimeSec: 9000 }) });
    const code = await page.$eval('[data-readiness-advice] code', (c) => c.textContent).catch(() => null);
    await page.close();
    return { ok: /qemu-guest-agent/.test(code || ''), code, pageerrors: r.pageerrors };
  },
  async notConfiguredBuyerAsksSeller(b) {
    const { page, r } = await open(b, { answers: R({ agent: 'notConfigured', os: null, uptimeSec: 60 }) });
    const s = await state(page), advice = await text(page, '[data-readiness-advice]');
    await page.close();
    return { ok: s === 'noAgent' && /seller/i.test(advice || '') && !/qemu-guest-agent/.test(advice || ''), s, advice, pageerrors: r.pageerrors };
  },
  async notConfiguredSellerWording(b) {
    const { page, r } = await open(b, { answers: R({ agent: 'notConfigured', os: null, uptimeSec: 9000, viewer: 'seller' }) });
    const advice = await text(page, '[data-readiness-advice]');
    await page.close();
    return { ok: /Options/.test(advice || '') && /stop/i.test(advice || ''), advice, pageerrors: r.pageerrors };
  },
  async startingPollsToReady(b) {
    const { page, r } = await open(b, { answers: [R({ agent: 'notRunning', os: null, uptimeSec: 40 }), R({ uptimeSec: 50 })] });
    const bootRows = [await text(page, '[data-readiness-row="os"]'), await text(page, '[data-readiness-row="agent"]')];
    const first = await state(page), live = await page.$eval('[data-readiness-state]', (e) => e.getAttribute('aria-live') || e.closest('[aria-live]')?.getAttribute('aria-live')).catch(() => null);
    await sleep(11500);
    const after = await state(page), calls = r.readinessCalls;
    await page.close();
    return { ok: first === 'starting' && after === 'ready' && calls === 2 && live === 'polite' && /not reported yet/i.test(bootRows[0] || '') && /waiting/i.test(bootRows[1] || '') && !/not responding/i.test(bootRows[1] || ''), first, after, calls, live, bootRows, pageerrors: r.pageerrors };
  },
  async stoppedNotChecked(b) {
    const { page, r } = await open(b, { answers: R({ power: 'STOPPED', uptimeSec: null, agent: 'skipped', os: null }), vps: VPS({ status: 'STOPPED' }) });
    const s = await state(page), agentRow = await text(page, '[data-readiness-row="agent"]');
    await page.close();
    return { ok: s === 'stopped' && /not checked/i.test(agentRow || ''), s, agentRow, pageerrors: r.pageerrors };
  },
  async unsupportedHidden(b) {
    const { page, r } = await open(b, { answers: { supported: false, viewer: 'buyer' } });
    await sleep(500);
    const card = await page.$('[data-readiness]'), tiles = await page.$$eval('[role="tabpanel"] section', (s) => s.length);
    await page.close();
    return { ok: !card && tiles >= 4 && r.readinessCalls === 1, tiles, calls: r.readinessCalls, pageerrors: r.pageerrors };
  },
  async checkAgainRefetches(b) {
    const { page, r } = await open(b);
    await sleep(9000); // past the 8 s server cache window is irrelevant here: the button always asks again
    await page.click('[data-readiness-recheck]');
    await sleep(800);
    const calls = r.readinessCalls, label = await page.$eval('[data-readiness-recheck]', (x) => x.getAttribute('aria-label') || x.textContent.trim()).catch(() => null);
    await page.close();
    return { ok: calls === 2 && !!label, calls, label, pageerrors: r.pageerrors };
  },
  async overviewNotDelayed(b) {
    const { page, r } = await open(b, { delayMs: 3500 });
    await page.waitForSelector('[data-readiness]', { timeout: 15000 }).catch(() => {});
    const early = await state(page), tiles = await page.$$eval('[role="tabpanel"] section', (s) => s.length).catch(() => 0);
    await sleep(4500);
    const late = await state(page);
    await page.close();
    return { ok: early === 'checking' && tiles >= 4 && late === 'ready', early, late, tiles, pageerrors: r.pageerrors };
  },
  async phoneIndonesian(b) {
    const { page, r } = await open(b, { width: 390, locale: 'id', answers: R({ agent: 'notRunning', os: null, family: 'windows', uptimeSec: 5 * 3600 }), vps: VPS({ osTemplate: 'win-server-2022' }) });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const card = await text(page, '[data-readiness]');
    await page.close();
    return { ok: overflow <= 0 && /5 jam/.test(card || '') && /tidak menjawab/i.test(card || '') && /tanpa guest agent/i.test(card || '') && !/dilaporkan oleh/.test(card || ''), overflow, card: (card || '').slice(0, 240), pageerrors: r.pageerrors };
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
