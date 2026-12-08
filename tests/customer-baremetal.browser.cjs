// All API requests are fixtures; no real server, rental, or invoice is changed.
const { chromium } = require('/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3221';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Local preview required');
const out = process.env.QA_REPORT_DIR || '/tmp/nodekpt-customer-baremetal-browser';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const locale of (process.env.QA_LOCALES || 'id,en').split(',')) for (const width of (process.env.QA_WIDTHS || '1440,390').split(',').map(Number)) {
      const messages = require(`../messages/${locale}.json`);
      const t = messages.sellerCustomerBaremetal, cardText = messages.sellerCustomerVps;
      const ctx = await browser.newContext({ viewport: { width, height: 1000 }, isMobile: width < 800, hasTouch: width < 800, serviceWorkers: 'block' });
      await ctx.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: base }]);
      const page = await ctx.newPage(); page.setDefaultTimeout(15000);
      const errors = [], reads = [], writes = [];
      page.on('pageerror', e => errors.push(e.message));
      let mode = 'data';
      const server = (id, nk) => ({
        orderId: id, orderNumber: `KPT-${id}`, billingMode: nk ? 'HOURLY' : 'MONTHLY',
        rentedHours: 12, expiresAt: nk ? null : '2027-12-27T00:00:00Z', earningsIdr: 75000,
        buyer: { name: nk ? 'Budi' : 'Ayu', email: `${id}@example.invalid` }, canPower: true,
        actions: ['START', 'STOP', 'RESTART', 'POWER_CYCLE'], powerModel: nk ? 'BUTTON' : 'STATE',
        ipv4Options: [{ prefix: 32, count: 1, priceMonthly: 15000 }],
        server: { id: `server-${id}`, label: nk ? 'Jakarta Ryzen' : 'Surabaya Xeon', productId: `BM-${id}`, status: 'ACTIVE',
          cpu: 'Ryzen 7 5700G', ramGb: 32, disks: '1 TB NVMe', location: 'Indonesia', ip: nk ? '192.0.2.10' : '192.0.2.20',
          bmcHost: 'console.example.invalid', bmcProtocol: nk ? 'NANOKVM' : 'REDFISH' },
      });
      const servers = [server('alpha', true), server('beta', false)];
      await ctx.route('**/*', route => {
        const req = route.request(), url = new URL(req.url()), p = url.pathname;
        const reply = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
        if (p.startsWith('/api/')) {
          if (p === '/api/auth/refresh') return reply({ ok: true });
          if (req.method() !== 'GET') {
            writes.push({ path: p, body: req.postDataJSON() });
            if (p.endsWith('/ipv4')) return reply({ ip: '192.0.2.42', monthlyDelta: 15000 });
            return reply({ powerState: 'on' });
          }
          reads.push(p);
          if (p === '/api/realtime/stream') return route.fulfill({ status: 204 });
          if (p === '/api/auth/me') return reply({ user: { id: 'preview', role: 'SELLER', name: 'Preview', email: 'preview@example.invalid', isVerified: true, twoFactorEnabled: true, profileCompletedAt: '2026-11-01', onboardingEnforced: false }, permissions: [], session: { expiresAt: new Date(Date.now() + 7200000).toISOString(), idleMs: 7200000 } });
          if (p === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
          if (p === '/api/seller/baremetal/customer-servers') return mode === 'error' ? reply({ error: 'Fixture unavailable' }, 503) : reply({ servers: mode === 'empty' ? [] : servers });
          if (p.endsWith('/customer-servers/alpha')) return reply({ server: { ...servers[0], addons: [], billing: { hourlyRateIdr: 2000 } } });
          if (p.endsWith('/power')) return reply({ powerState: 'on' });
          if (p === '/api/seller/customer-vps') return reply({ instances: [] });
          if (p.includes('notifications')) return reply({ items: [], count: 0 });
          return reply({});
        }
        return url.origin === base ? route.continue() : route.abort();
      });
      await page.goto(base + '/seller/customer-baremetal', { waitUntil: 'networkidle' });
      await page.getByRole('heading', { name: t.title, exact: true }).waitFor();
      const cards = page.locator('[class*="vpsCard"]');
      assert.equal(await cards.count(), 2);
      assert(!reads.includes('/api/seller/customer-vps'));
      assert(!reads.includes('/api/seller/reseller-churn'));
      assert.equal(await page.getByRole('link', { name: t.inventory, exact: true }).getAttribute('href'), '/seller/baremetal');
      if (width < 800) await page.locator('header button[class*=menuToggle]').click();
      const nav = page.locator('aside').first();
      const group = nav.getByRole('button', { name: messages.nav.groupSellerCustomers, exact: true }).locator('..');
      assert.match(await group.locator('a[href="/seller/customer-baremetal"]').getAttribute('class'), /navItemActive/);
      assert.equal(await group.locator('a[href="/seller/customer-vps"]').count(), 1);
      if (width < 800) await group.locator('a[href="/seller/customer-baremetal"]').click();
      const search = page.getByRole('textbox', { name: t.search });
      for (const query of ['Jakarta', '192.0.2.10', 'BUDI', 'alpha@example.invalid', 'KPT-alpha', 'BM-alpha']) {
        await search.fill(query); assert.equal(await cards.count(), 1); assert.match(await cards.innerText(), /Jakarta Ryzen/);
      }
      await search.fill('nonexistent'); await page.getByText(t.noMatch, { exact: true }).waitFor();
      await search.fill('');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `${out}/${locale}-${width}.png`, fullPage: true });
      const first = cards.filter({ hasText: 'Jakarta Ryzen' });
      assert.equal(await first.getByRole('link', { name: cardText.bmActionReinstall }).getAttribute('href'), '/seller/baremetal?reinstall=server-alpha');
      await first.getByRole('button', { name: cardText.bmViewDetails, exact: true }).click();
      const detail = page.getByRole('dialog');
      await detail.getByRole('heading', { name: 'Jakarta Ryzen', exact: true }).waitFor();
      await detail.getByRole('button', { name: messages.sellerServerDetails.close, exact: true }).click();
      await first.getByRole('button', { name: cardText.bmAddIpv4, exact: true }).click();
      await page.getByRole('heading', { name: cardText.bmIpv4Title }).waitFor();
      await page.getByPlaceholder('103.133.222.59').fill('192.0.2.42/32');
      await page.getByRole('button', { name: cardText.bmIpv4Submit, exact: true }).click();
      await page.getByRole('heading', { name: cardText.bmIpv4Title }).waitFor({ state: 'hidden' });
      assert.deepEqual(writes, [{ path: '/api/seller/baremetal/customer-servers/alpha/ipv4', body: { ip: '192.0.2.42', prefix: 32 } }]);
      page.once('dialog', dialog => dialog.dismiss());
      await first.getByRole('button', { name: cardText.bmNkForceOff, exact: true }).click();
      assert.equal(writes.length, 1, 'Cancel must not send power action');
      await Promise.all([
        page.waitForResponse(r => r.url().endsWith('/customer-servers/alpha/action')),
        first.getByRole('button', { name: cardText.bmNkPowerTap, exact: true }).click(),
      ]);
      assert.deepEqual(writes[1], { path: '/api/seller/baremetal/customer-servers/alpha/action', body: { action: 'START' } });
      mode = 'error'; await page.getByRole('button', { name: t.refresh, exact: true }).click();
      await page.getByRole('alert').filter({ hasText: 'Fixture unavailable' }).waitFor();
      mode = 'data'; await page.getByRole('button', { name: t.retry, exact: true }).click();
      await first.waitFor();
      mode = 'empty'; await page.getByRole('button', { name: t.refresh, exact: true }).click();
      await page.getByText(t.emptyTitle, { exact: true }).waitFor();
      const readsBefore = reads.length;
      await page.goto(base + '/seller/customer-vps', { waitUntil: 'networkidle' });
      await page.getByText(cardText.emptyTitle, { exact: true }).waitFor();
      assert(!reads.slice(readsBefore).includes('/api/seller/baremetal/customer-servers'), 'VPS page must not load bare metal');
      assert.deepEqual(errors, []);
      await ctx.close(); console.log('PASS separate bare metal: menu, search, details, controls, errors, empty, VPS separation', locale, width);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
