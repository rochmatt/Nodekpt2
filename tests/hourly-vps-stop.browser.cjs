// All API calls are fixtures. Never terminates a real customer's VPS.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3218';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local preview required');
const out = process.env.QA_REPORT_DIR || '/tmp/nodekpt-hourly-stop-browser';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const locale of (process.env.QA_LOCALES || 'id,en').split(',')) for (const width of (process.env.QA_WIDTHS || '1440,390,320').split(',').map(Number)) {
      const messages = require(`../messages/${locale}.json`), t = messages.hourlyVpsStop, td = messages.vpsDashboard;
      const ctx = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await ctx.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: base }]);
      const page = await ctx.newPage(); page.setDefaultTimeout(15000);
      const errors = [], writes = []; let failOnce = true, stopped = false, pending = false, monthly = false;
      const pkg = { name: 'Hourly fixture', fulfillmentType: 'NODE', seller: { storeName: 'Fixture' }, vcpu: 2, ramMb: 4096, diskGb: 50, location: 'Jakarta', priceMonthly: 150000, features: {} };
      const instance = () => ({ id: 'fixture', hostname: 'hourly-test', vmId: '101', status: stopped ? (pending ? 'SUSPENDED' : 'DELETED') : 'RUNNING', billingMode: monthly ? 'MONTHLY' : 'HOURLY',
        node: { type: 'PROXMOX', name: 'Fixture' }, specs: { vcpu: 2, ramMb: 4096, diskGb: 50 }, osTemplate: 'debian-12',
        order: { id: 'order', orderNumber: 'KPT-FIXTURE', status: stopped ? 'EXPIRED' : 'ACTIVE', billingMode: monthly ? 'MONTHLY' : 'HOURLY', billingCycle: 'MONTHLY', package: pkg, seller: { storeName: 'Fixture' } },
        subscription: monthly ? { id: 'sub', status: 'ACTIVE', autoRenew: true, currentPeriodEnd: '2027-01-01T00:00:00Z', amount: 150000 } : null,
      });
      page.on('pageerror', e => errors.push(e.message));
      await ctx.route('**/*', route => {
        const req = route.request(), url = new URL(req.url()), p = url.pathname;
        const reply = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
        if (p.startsWith('/api/')) {
          if (p === '/api/realtime/stream') return route.fulfill({ status: 204 });
          if (p === '/api/auth/me') return reply({ user: { id: 'preview', name: 'Preview', role: 'BUYER', email: 'preview@example.invalid', isVerified: true, twoFactorEnabled: true, profileCompletedAt: '2026-11-01', onboardingEnforced: false }, permissions: [], session: { expiresAt: new Date(Date.now() + 7200000).toISOString(), idleMs: 7200000 } });
          if (p === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
          if (p.endsWith('/stop-quote')) return reply({ chargeIdr: failOnce ? 273 : 546, hours: failOnce ? 1 : 2, retained: false });
          if (p.endsWith('/cancel') && req.method() === 'POST') {
            writes.push(req.postDataJSON());
            if (failOnce) { failOnce = false; return reply({ code: 'QUOTE_CHANGED', error: 'Quote changed; review again' }, 409); }
            stopped = true; return reply({ billingStopped: true, cleanupPending: pending, chargeIdr: 546 });
          }
          if (p === '/api/buyer/vps') return reply({ instances: stopped ? [] : [instance()] });
          if (p.endsWith('/dashboard')) return reply({ instance: instance(), capabilities: stopped ? {} : { start: false, stop: true, restart: true }, activity: [] });
          if (/\/api\/buyer\/vps\/(fixture|KPT-FIXTURE)$/.test(p)) return reply({ instance: instance(), hourly: monthly ? null : { rateIdr: 273, monthlyPriceIdr: 150000, monthlyCapIdr: 150000, spentThisMonthIdr: 546, hoursThisMonth: 2, walletBalance: 10000 } });
          if (p === '/api/buyer/orders/KPT-FIXTURE') return reply({ order: { ...instance().order, vpsInstance: instance(), package: pkg, amount: 0, createdAt: '2026-11-29T03:00:00Z', buyer: { name: 'Preview' } } });
          if (p.includes('notifications')) return reply({ items: [], count: 0 });
          if (p.includes('hold-case')) return reply({ case: null });
          return reply({});
        }
        return url.origin === base ? route.continue() : route.abort();
      });
      await page.goto(base + '/buyer/vps/KPT-FIXTURE', { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: t.action, exact: true }).first().waitFor();
      await page.getByRole('button', { name: td.stop, exact: true }).click();
      await page.getByRole('dialog').getByText(t.powerNotice, { exact: true }).waitFor();
      await page.getByRole('dialog').getByRole('button', { name: td.cancel, exact: true }).last().click();
      await page.getByRole('link', { name: t.action, exact: true }).first().click();
      const panel = page.locator('#end-hourly-rental');
      await panel.getByRole('button', { name: t.action, exact: true }).click();
      const dialog = page.getByRole('dialog');
      assert(await dialog.getByRole('button', { name: t.confirm, exact: true }).isDisabled());
      await dialog.getByLabel(t.reason, { exact: true }).fill('Finished using my VPS');
      await dialog.getByRole('checkbox').check();
      await dialog.screenshot({ path: `${out}/confirm-${locale}-${width}.png` });
      await dialog.getByRole('button', { name: t.confirm, exact: true }).click();
      await panel.getByRole('alert').waitFor();
      assert.equal(writes.length, 1);
      await panel.getByRole('button', { name: t.action, exact: true }).click();
      assert(!(await dialog.getByRole('checkbox').isChecked()));
      await dialog.getByRole('checkbox').check();
      await dialog.getByRole('button', { name: t.confirm, exact: true }).click();
      await page.getByRole('heading', { name: t.endedTitle, exact: true }).waitFor();
      assert.equal(new URL(page.url()).pathname, '/buyer/vps/KPT-FIXTURE');
      assert.deepEqual(writes.map(x => x.quotedChargeIdr), [273, 546]);
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByText(t.done, { exact: true }).waitFor();
      assert.equal(writes.length, 2);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `${out}/ended-${locale}-${width}.png`, fullPage: true });
      stopped = false; pending = true;
      await page.reload({ waitUntil: 'networkidle' });
      await panel.getByRole('button', { name: t.action, exact: true }).click();
      await dialog.getByLabel(t.reason, { exact: true }).fill('Finished using my VPS');
      await dialog.getByRole('checkbox').check();
      await dialog.getByRole('button', { name: t.confirm, exact: true }).click();
      await page.getByText(t.pending, { exact: true }).waitFor();
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByText(t.pending, { exact: true }).waitFor();
      assert.equal(writes.length, 3);
      stopped = false; pending = false;
      await page.goto(base + '/buyer/vps', { waitUntil: 'networkidle' });
      await page.locator('[aria-haspopup="menu"]').last().click();
      await page.getByRole('menuitem', { name: t.action, exact: true }).waitFor();
      await page.getByRole('menuitem', { name: t.action, exact: true }).click();
      await page.waitForURL('**/buyer/vps/KPT-FIXTURE#billing');
      await panel.getByRole('button', { name: t.action, exact: true }).waitFor();
      await page.goto(base + '/buyer/orders/KPT-FIXTURE', { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: t.action, exact: true }).click();
      await page.waitForURL('**/buyer/vps/KPT-FIXTURE#billing');
      await panel.getByRole('button', { name: t.action, exact: true }).waitFor();
      monthly = true;
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await panel.count(), 0);
      await page.getByRole('button', { name: messages.buyerVpsDetail.termRequest, exact: true }).waitFor();
      assert.deepEqual(errors, []);
      await ctx.close(); console.log('PASS hourly rental', locale, width);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
