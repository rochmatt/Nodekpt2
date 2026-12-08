// Local browser with fixture APIs only. Does not connect to or change a real VM.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3219';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Local preview required');
const out = process.env.QA_REPORT_DIR || '/tmp/nodekpt-seller-hourly-usage';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const locale of (process.env.QA_LOCALES || 'id,en').split(',')) for (const width of (process.env.QA_WIDTHS || '1440,390').split(',').map(Number)) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await context.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: base }]);
      const page = await context.newPage(); page.setDefaultTimeout(20000);
      await page.clock.install({ time: new Date('2026-11-30T23:59:00Z') });
      const errors = [], writes = []; let reset = false, inventoryCalls = 0;
      page.on('pageerror', e => errors.push(e.message));
      const node = { id: 'fixture-node', name: 'Jakarta', type: 'PROXMOX', status: 'ACTIVE', hostname: 'fixture.invalid', _count: { vpsInstances: 2 } };
      const vm = (hourly) => ({ vmId: hourly ? '101' : '102', name: hourly ? 'hourly-fixture' : 'monthly-fixture', status: 'RUNNING', managed: true, cores: 2, ramMb: 4096, diskGb: 50,
        managedBy: { vpsId: hourly ? 'hourly' : 'monthly', buyer: 'preview@example.invalid', orderNumber: hourly ? 'KPT-HOURLY' : 'KPT-MONTHLY', planName: 'VPS fixture',
          billingMode: hourly ? 'HOURLY' : 'MONTHLY', expiresAt: hourly ? null : '2026-12-27T00:00:00Z',
          hourlyUsage: hourly ? { hoursThisMonth: reset ? 0 : 12, periodStart: reset ? '2026-12-01T00:00:00Z' : '2026-11-01T00:00:00Z', resetsAt: reset ? '2027-01-01T00:00:00Z' : '2026-12-01T00:00:00Z' } : null } });
      await context.route('**/*', route => {
        const req = route.request(), url = new URL(req.url()), p = url.pathname;
        const reply = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
        if (p.startsWith('/api/')) {
          if (req.method() !== 'GET') { writes.push(p); return reply({}); }
          if (p === '/api/realtime/stream') return route.fulfill({ status: 204 });
          if (p === '/api/auth/me') return reply({ user: { id: 'preview', role: 'SELLER', name: 'Preview', email: 'preview@example.invalid', isVerified: true, twoFactorEnabled: true, profileCompletedAt: '2026-11-01', onboardingEnforced: false }, permissions: [], session: { expiresAt: '2027-01-01T00:00:00Z', idleMs: 7200000 } });
          if (p === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
          if (p === '/api/seller/nodes') return reply({ nodes: [node] });
          if (p.endsWith('/vms')) { inventoryCalls++; return reply({ vms: [vm(true), vm(false)], schedules: {} }); }
          if (p.includes('notifications')) return reply({ items: [], count: 0 });
          return reply({});
        }
        return url.origin === base ? route.continue() : route.abort();
      });
      await page.goto(base + '/seller/nodes?node=fixture-node&tab=vms', { waitUntil: 'networkidle' });
      const hourly = page.getByRole('row').filter({ hasText: 'hourly-fixture' });
      const monthly = page.getByRole('row').filter({ hasText: 'monthly-fixture' });
      await hourly.getByText(locale === 'id' ? '12 jam bulan ini' : '12 hours this month', { exact: true }).waitFor();
      assert.match(await hourly.innerText(), locale === 'id' ? /reset 1 Des/ : /resets Dec 1/);
      assert.match(await monthly.innerText(), /27/);
      assert(!/hours this month|jam bulan ini/.test(await monthly.innerText()));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `${out}/${locale}-${width}.png`, fullPage: true });
      reset = true; const callsBefore = inventoryCalls;
      await page.clock.fastForward(61000);
      await hourly.getByText(locale === 'id' ? '0 jam bulan ini' : '0 hours this month', { exact: true }).waitFor();
      assert(inventoryCalls > callsBefore, 'Month boundary must refresh inventory');
      assert.deepEqual(errors, []); assert.deepEqual(writes, []);
      await context.close(); console.log('PASS seller monthly usage and rollover', locale, width);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
