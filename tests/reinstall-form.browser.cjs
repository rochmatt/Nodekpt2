// usage: node tests/reinstall-form.browser.cjs <baseUrl> <label>
// Reinstall form (2026-12-02) with a MOCKED session and MOCKED API (no backend call, no real writes):
// grouping, field gating, validation, summary, checkbox gate, exact POST body, error handling, layouts.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label] = process.argv.slice(2);
const now = new Date().toISOString();
const me = (role) => ({
  user: { id: `qa-${role}`, role, email: 'qa@example.invalid', name: 'QA', fullName: 'QA', emailVerified: true, emailVerifiedAt: now, twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE', locale: 'en' },
  permissions: ['*'], session: { expiresAt: new Date(Date.now() + 7200e3).toISOString(), absoluteExpiresAt: new Date(Date.now() + 43200e3).toISOString(), idleMs: 7200e3 }, csrfToken: 'qa',
});
const OS = [
  ['ubuntu-22.04', 'Ubuntu 22.04 LTS', 'ubuntu', 'root', true], ['ubuntu-24.04', 'Ubuntu 24.04 LTS', 'ubuntu', 'root'],
  ['debian-12', 'Debian 12 Bookworm', 'debian', 'root'], ['almalinux-9', 'AlmaLinux 9', 'alma', 'root'],
  ['centos-stream-9', 'CentOS Stream 9', 'centos', 'root'], ['rocky-9', 'Rocky Linux 9', 'rocky', 'root'],
  ['win-server-2019', 'Windows Server 2019', 'windows', 'Administrator'], ['win-server-2022', 'Windows Server 2022', 'windows', 'Administrator', false, true],
  ['win-10-spectre', 'Windows 10 Spectre', 'windows', 'Administrator'],
].map(([slug, name, family, defaultUsername, isCurrent = false, isDefault = false]) => ({ slug, name, family, version: name.split(' ').find((w) => /\d/.test(w)), defaultUsername, isCurrent, isDefault, cloudInitReady: family !== 'windows' }));
const KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOq9 qa@test';
const vps = { id: 'qa-1', status: 'RUNNING', hostname: 'buyer.qa.test', vmId: 101, osTemplate: 'ubuntu-22.04', ipAddress: '10.0.0.5', node: { type: 'PROXMOX', location: 'Jakarta' }, order: { package: { name: 'QA Plan', features: {} }, billingCycle: 'MONTHLY', orderNumber: 'KPT-QA1' }, subscription: null, createdAt: now };
const BUYER = { role: 'BUYER', path: '/buyer/vps/qa-1#reinstall', api: { '/api/buyer/vps/qa-1': { instance: vps, hourly: null }, '/api/buyer/vps/qa-1/reinstall/options': { options: OS }, '/api/buyer/vps/qa-1/anti-spoof': { protected: true } } };
const SELLER = { role: 'SELLER', path: '/seller/customer-vps/c1#reinstall', api: { '/api/seller/customer-vps/c1/dashboard': { instance: { ...vps, id: 'c1', hostname: 'cust.qa.test' }, capabilities: {} }, '/api/seller/customer-vps/c1/reinstall/options': { options: OS } } };
const LIST = { role: 'BUYER', path: '/buyer/vps', api: { '/api/buyer/vps': { instances: [vps] }, '/api/buyer/vps/qa-1/reinstall/options': { options: OS } } };
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
// 2026-12-02: a VM from the seller's inventory cannot be reinstalled; the options call says so up front.
const BUYER_SVM = { ...BUYER, api: { ...BUYER.api, '/api/buyer/vps/qa-1/reinstall/options': { options: OS, blocked: 'SELLER_VM' } } };
const SELLER_SVM = { ...SELLER, api: { ...SELLER.api, '/api/seller/customer-vps/c1/reinstall/options': { options: OS, blocked: 'SELLER_VM' } } };
const RAW = 'RAW-SERVER-TEXT';
const blocked = (page) => page.waitForSelector('[data-reinstall-blocked]', { timeout: 20000 });
const hasButton = (page, label) => page.evaluate((l) => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === l), label);

async function open(browser, ctx, { width = 1280, postStatus = 202, postBody, logBody } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const r = { posts: [], pageerrors: [] };
  const origin = new URL(base).origin;
  if (ctx.role === 'SELLER') await page.evaluateOnNewDocument(() => { try { localStorage.setItem('nodekpt:portal', 'SELLER'); } catch {} });
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.abort('blockedbyclient');
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const json = (b, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      if (/\/reinstall$/.test(u.pathname)) {
        r.posts.push({ path: u.pathname, body: JSON.parse(req.postData() || '{}') });
        await sleep(400); // keep the request in flight long enough for a double click
        return json(postBody || { logId: 'L1', status: 'RUNNING' }, postStatus);
      }
      return json({});
    }
    if (u.pathname === '/api/auth/me') return json(me(ctx.role));
    if (u.pathname === '/api/auth/profile/completion') return json({ complete: true, missing: [] });
    if (/reinstall-logs\//.test(u.pathname)) return json({ log: logBody || { status: 'RUNNING' } });
    return json(ctx.api[u.pathname] ?? {});
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(base + ctx.path, { waitUntil: 'networkidle2', timeout: 45000 });
  return { page, r };
}
const ready = (page) => page.waitForSelector('input[name=reinstall-family]', { timeout: 20000 });
const pick = (page, name, value) => page.evaluate((n, v) => document.querySelector(`input[name="${n}"][value="${v}"]`).click(), name, value);
const tick = (page) => page.evaluate(() => { const c = document.querySelector('input[name=understand]'); if (!c.checked) c.click(); });
const submit = (page) => page.evaluate(() => document.querySelector('form[data-reinstall] button[type=submit]').click());
async function setValue(page, name, value) {
  await page.click(`[name=${name}]`, { clickCount: 3 });
  await page.keyboard.press('Backspace');
  if (value) await page.type(`[name=${name}]`, value);
}
const has = (page, sel) => page.$(sel).then(Boolean);
const text = (page) => page.evaluate(() => document.body.innerText);

const CASES = {
  async 'families and preselection'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    r.families = await page.$$eval('input[name=reinstall-family]', (els) => els.map((e) => e.value));
    r.family = await page.$eval('input[name=reinstall-family]:checked', (e) => e.value);
    r.version = await page.$eval('input[name=reinstall-version]:checked', (e) => e.value);
    await pick(page, 'reinstall-family', 'windows'); await sleep(150);
    r.windowsDefault = await page.$eval('input[name=reinstall-version]:checked', (e) => e.value);
    r.ok = r.families.length === 6 && r.family === 'ubuntu' && r.version === 'ubuntu-22.04' && r.windowsDefault === 'win-server-2022';
    return [page, r];
  },
  async 'windows hides ssh and shows hint'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    r.sshLinux = await has(page, 'textarea[name=sshKeys]');
    await pick(page, 'reinstall-family', 'windows'); await sleep(150);
    r.sshWindows = await has(page, 'textarea[name=sshKeys]');
    r.hint = (await text(page)).includes('15 characters');
    r.ok = r.sshLinux && !r.sshWindows && r.hint;
    return [page, r];
  },
  async 'linux→windows drops keys'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    await page.type('textarea[name=sshKeys]', KEY);
    await pick(page, 'reinstall-family', 'windows'); await sleep(150);
    r.summaryKeys = (await page.$eval('[data-summary]', (e) => e.innerText)).includes('SSH');
    await tick(page); await submit(page); await sleep(900);
    r.body = r.posts[0]?.body;
    r.ok = r.posts.length === 1 && !('sshKeys' in r.body) && r.body.osSlug === 'win-server-2022' && !r.summaryKeys;
    return [page, r];
  },
  async 'exact POST body'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    await pick(page, 'reinstall-version', 'ubuntu-24.04');
    await setValue(page, 'hostname', 'Web1.Example.com');
    await page.evaluate(() => [...document.querySelectorAll('form[data-reinstall] button[type=button]')].find((b) => /generate/i.test(b.textContent)).click());
    await sleep(150);
    r.pwType = await page.$eval('input[name=password]', (e) => e.type);
    const pw = await page.$eval('input[name=password]', (e) => e.value);
    await page.type('textarea[name=sshKeys]', KEY + '\n');
    r.summary = await page.$eval('[data-summary]', (e) => e.innerText.replace(/\s+/g, ' '));
    await tick(page); await submit(page); await sleep(900);
    r.body = r.posts[0]?.body;
    const want = { osSlug: 'ubuntu-24.04', password: pw, hostname: 'web1.example.com', sshKeys: KEY };
    r.ok = r.posts.length === 1 && JSON.stringify(r.body) === JSON.stringify(want) && pw.length === 16 && r.pwType === 'text'
      && r.summary.includes('buyer.qa.test') && r.summary.includes('web1.example.com') && r.posts[0].path === '/api/buyer/vps/qa-1/reinstall';
    r.body = { ...r.body, password: r.body?.password ? `<${r.body.password.length} chars>` : undefined };
    return [page, r];
  },
  async 'checkbox gates the button'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    const disabled = () => page.$eval('form[data-reinstall] button[type=submit]', (b) => b.disabled);
    r.before = await disabled(); await tick(page); await sleep(100); r.after = await disabled();
    r.ok = r.before === true && r.after === false;
    return [page, r];
  },
  async 'inline errors block submit'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    await setValue(page, 'hostname', 'web_1');
    await page.type('textarea[name=sshKeys]', 'not-a-key');
    await tick(page); await submit(page); await sleep(500);
    const t = await text(page);
    r.hostnameError = /hostname/i.test(t) && t.includes('hyphen');
    r.keyError = /line 1\b/i.test(t);
    r.focus = await page.evaluate(() => document.activeElement?.name);
    r.invalid = await page.$eval('input[name=hostname]', (e) => e.getAttribute('aria-invalid'));
    r.ok = r.posts.length === 0 && r.hostnameError && r.keyError && r.focus === 'hostname' && r.invalid === 'true';
    return [page, r];
  },
  async 'long password is not cut'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    const long = 'Abcdefg1'.repeat(10); // 80 chars, e.g. pasted from a password manager
    await page.type('input[name=password]', long);
    r.kept = await page.$eval('input[name=password]', (e) => e.value.length);
    await tick(page); await submit(page); await sleep(500);
    r.error = (await text(page)).includes('8–72');
    r.ok = r.kept === 80 && r.error && r.posts.length === 0;
    return [page, r];
  },
  async 'double submit sends one POST'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    await tick(page);
    await page.evaluate(() => { const b = document.querySelector('form[data-reinstall] button[type=submit]'); b.click(); b.click(); });
    await sleep(1000);
    r.ok = r.posts.length === 1;
    return [page, r];
  },
  async 'server 400 keeps the form'(browser) {
    const msg = 'Windows needs at least 3 of: upper-case, lower-case, digit, symbol.';
    const { page, r } = await open(browser, BUYER, { postStatus: 400, postBody: { error: msg } }); await ready(page);
    await setValue(page, 'hostname', 'web2');
    await page.type('input[name=password]', 'Abcdefg1');
    await page.type('textarea[name=sshKeys]', KEY);
    await tick(page); await submit(page); await sleep(1200);
    r.toast = (await text(page)).includes(msg);
    r.kept = await page.evaluate(() => ({ h: document.querySelector('[name=hostname]')?.value, p: document.querySelector('[name=password]')?.value, k: document.querySelector('[name=sshKeys]')?.value, v: document.querySelector('input[name=reinstall-version]:checked')?.value }));
    r.ok = r.posts.length === 1 && r.toast && r.kept.h === 'web2' && r.kept.p === 'Abcdefg1' && r.kept.k === KEY && r.kept.v === 'ubuntu-22.04';
    return [page, r];
  },
  async 'seller has no access fields'(browser) {
    const { page, r } = await open(browser, SELLER); await ready(page);
    r.hostname = await has(page, '[name=hostname]'); r.ssh = await has(page, '[name=sshKeys]');
    await page.type('input[name=password]', 'Abcdefg1');
    await tick(page); await submit(page); await sleep(900);
    r.body = r.posts[0]?.body; r.path = r.posts[0]?.path;
    r.ok = !r.hostname && !r.ssh && r.path === '/api/seller/customer-vps/c1/reinstall' && JSON.stringify(r.body) === JSON.stringify({ osSlug: 'ubuntu-22.04', password: 'Abcdefg1' });
    return [page, r];
  },
  async 'seller VM: notice instead of the form, no Install Windows'(browser) {
    const { page, r } = await open(browser, BUYER_SVM); await blocked(page);
    const t = await text(page);
    r.form = await has(page, 'form[data-reinstall]'); r.win = await hasButton(page, 'Install Windows');
    r.notice = t.includes("Reinstall isn't available for this VPS") && t.includes('Contact the seller if you need a different operating system');
    r.ok = r.notice && !r.form && !r.win;
    return [page, r];
  },
  async 'seller VM on the seller page: seller wording'(browser) {
    const { page, r } = await open(browser, SELLER_SVM); await blocked(page);
    const t = await text(page);
    r.form = await has(page, 'form[data-reinstall]');
    r.notice = t.includes('VM from your inventory') && !t.includes('Contact the seller if you need');
    r.ok = r.notice && !r.form;
    return [page, r];
  },
  async 'normal VPS keeps Install Windows'(browser) {
    const { page, r } = await open(browser, BUYER); await ready(page);
    r.win = await hasButton(page, 'Install Windows'); r.notice = await has(page, '[data-reinstall-blocked]');
    r.ok = r.win && !r.notice;
    return [page, r];
  },
  async 'failed reinstall shows our own text, not the server text'(browser) {
    const { page, r } = await open(browser, BUYER, { logBody: { status: 'FAILED', errorMsg: RAW, errorCode: 'SERVER_ERROR' } }); await ready(page);
    await tick(page); await submit(page);
    await page.waitForFunction(() => document.body.innerText.includes('Reinstall failed'), { timeout: 15000 });
    const t = await text(page);
    r.own = t.includes('A temporary server problem stopped the reinstall'); r.raw = t.includes(RAW);
    r.ok = r.own && !r.raw;
    return [page, r];
  },
  async 'already-running refusal shows our own text and keeps the form'(browser) {
    const { page, r } = await open(browser, BUYER, { postStatus: 409, postBody: { error: RAW, code: 'REINSTALL_RUNNING' } }); await ready(page);
    await tick(page); await submit(page); await sleep(1200);
    const t = await text(page);
    r.own = t.includes('A reinstall is already running on this VPS'); r.raw = t.includes(RAW); r.form = await has(page, 'form[data-reinstall]');
    r.ok = r.posts.length === 1 && r.own && !r.raw && r.form;
    return [page, r];
  },
  async 'layouts'(browser) {
    const cols = (page) => page.evaluate(() => {
      const f = document.querySelector('[data-fields]').getBoundingClientRect(), s = document.querySelector('[data-summary]').getBoundingClientRect();
      return s.left > f.left + 50 && s.top < f.bottom ? 2 : 1;
    });
    const wide = await open(browser, BUYER); const r = wide.r; r.stage = 'tab1280'; await ready(wide.page); r.tab1280 = await cols(wide.page); await wide.page.close();
    r.stage = 'tab390'; const narrow = await open(browser, BUYER, { width: 390 }); await ready(narrow.page); r.tab390 = await cols(narrow.page);
    r.pageerrors.push(...narrow.r.pageerrors); await narrow.page.close();
    r.stage = 'list-open'; const list = await open(browser, LIST);
    await list.page.waitForFunction(() => [...document.querySelectorAll('button,[role=menuitem]')].some((b) => b.textContent.trim() === 'Reinstall') || document.querySelector('[aria-haspopup][aria-label^="Server actions"]'), { timeout: 20000 });
    await list.page.evaluate(() => {
      const direct = [...document.querySelectorAll('button,[role=menuitem]')].find((b) => b.textContent.trim() === 'Reinstall');
      if (direct) return direct.click();
      document.querySelector('[aria-haspopup][aria-label^="Server actions"]').click();
    });
    r.stage = 'list-menu'; await sleep(300);
    r.menuItems = await list.page.evaluate(() => [...document.querySelectorAll('button,[role=menuitem],a')].map((b) => b.textContent.trim()).filter((x) => x && x.length < 30).slice(0, 40));
    await list.page.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find((b) => b.textContent.trim() === 'Reinstall')?.click());
    r.stage = 'list-modal'; await ready(list.page); r.modal1280 = await cols(list.page);
    r.pageerrors.push(...list.r.pageerrors);
    r.ok = r.tab1280 === 2 && r.tab390 === 1 && r.modal1280 === 1;
    return [list.page, r];
  },
};

(async () => {
  const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const results = [];
  for (const [name, fn] of Object.entries(CASES)) {
    try {
      const [page, r] = await fn(browser);
      await page.close();
      const { posts, ...rest } = r;
      results.push({ case: name, ...rest, ok: r.ok && r.pageerrors.length === 0, posts: posts?.length });
    } catch (e) { results.push({ case: name, ok: false, error: e.message.slice(0, 200), stage: e.stage }); }
  }
  await browser.close();
  console.log(JSON.stringify({ label, base, results }, null, 1));
  process.exit(results.every((x) => x.ok) ? 0 : 1);
})();
