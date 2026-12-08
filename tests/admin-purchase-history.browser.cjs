// All API calls use synthetic fixtures on a local preview.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3196';
const output = process.env.QA_REPORT_DIR || '/tmp/nodekpt-purchase-history';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Use local preview');
const hourlySummary = { totalPaid: '99468', totalRefunded: '0', netPaid: '99468', billedHours: '54', todayPaid: '27630', monthPaid: '99468', recordCount: 54, cycle: 'HOURLY', hourlyRate: '1842' };
const monthlySummary = { totalPaid: '200000', totalRefunded: '10000', netPaid: '190000', billedHours: '0', todayPaid: '0', monthPaid: '100000', recordCount: 3, cycle: 'MONTHLY', hourlyRate: null };
const order = monthly => ({
  id: monthly ? 'fixture-monthly' : 'fixture-hourly', orderNumber: monthly ? 'KPT-MONTHLY' : 'KPT-HOURLY',
  buyerId: 'fixture-user', status: 'ACTIVE', billingMode: 'MONTHLY', billingCycle: 'MONTHLY', amount: monthly ? '100000' : '1842',
  walletApplied: monthly ? '20000' : '1842', paymentMethod: 'wallet', paidAt: '2026-11-23T01:00:00Z', createdAt: '2026-11-23T01:00:00Z',
  buyer: { id: 'fixture-user', name: 'Pengguna Uji', email: 'fixture@example.invalid' }, seller: { storeName: 'Seller Preview' },
  package: { id: 'fixture-package', name: monthly ? 'VPS Bulanan' : 'Dedicated Per Jam', fulfillmentType: monthly ? 'AUTO' : 'HETZNER_ROBOT', vcpu: 2, ramMb: 2048, diskGb: 20 },
  hetznerServer: monthly ? null : { id: 'fixture-server', ip: '192.0.2.10', hourlyRateIdr: '1842', priceSnapshot: {}, status: 'ACTIVE' },
  subscriptionId: monthly ? 'fixture-subscription' : null,
  purchaseSummary: monthly ? monthlySummary : hourlySummary,
});

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'id', url: base }]);
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const errors = [], requests = [];
      let failure = false, empty = false, delay = false;
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', message => {
        if (message.text().includes('Encountered two children with the same key')) errors.push(message.text());
      });
      await context.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url()), path = url.pathname;
        const reply = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
        if (path.startsWith('/api/')) {
          if (path === '/api/realtime/stream') return route.fulfill({ status: 204 });
          if (path === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
          if (path === '/api/auth/me') return reply({ user: { id: 'fixture-admin', name: 'Admin Preview', email: 'admin@example.invalid', role: 'ADMIN', adminRole: 'SUPER', isVerified: true, profileCompletedAt: '2026-11-01', is2faEnabled: true }, permissions: ['*'], session: { expiresAt: new Date(Date.now() + 7200000).toISOString(), idleMs: 7200000 } });
          if (path === '/api/admin/permissions/me') return reply({ permissions: ['*'], adminRole: 'SUPER' });
          if (path === '/api/admin/users/fixture-user') return reply({ user: { id: 'fixture-user', name: 'Pengguna Uji', email: 'fixture@example.invalid', role: 'BUYER', createdAt: '2026-10-27', isVerified: true, _count: { orders: 21, sessions: 1 } }, financial: { totalSpent: 299468, totalReceived: 0, activeVps: 1, paidOrders: 2 } });
          if (path.endsWith('/topups')) return reply({ topups: [], pagination: { total: 0, totalPages: 0 } });
          if (path.endsWith('/purchase-history')) {
            requests.push({ path, method: req.method(), query: Object.fromEntries(url.searchParams) });
            if (failure) return reply({ error: 'Riwayat pembelian sementara tidak tersedia.' }, 503);
            const group = url.searchParams.get('group'), current = Number(url.searchParams.get('page'));
            const monthly = path.includes('fixture-monthly');
            const summary = monthly ? monthlySummary : hourlySummary;
            if (delay && group === 'hour') await new Promise(resolve => setTimeout(resolve, 600));
            const item = { id: `fixture-entry-${current}`, at: '2026-11-25T01:00:00Z', orderId: monthly ? 'fixture-monthly' : 'fixture-hourly', orderNumber: monthly ? 'KPT-MONTHLY' : 'KPT-HOURLY', type: monthly ? 'PAYMENT' : 'USAGE', status: 'SUCCESS', amount: monthly ? '100000' : '1842', hours: monthly ? null : '1', gateway: 'wallet', description: monthly ? 'Perpanjangan layanan' : `Pemakaian per jam halaman ${current}`, cycle: monthly ? 'MONTHLY' : 'HOURLY' };
            const rows = empty ? [] : group === 'entries' ? [item] : [{ id: `period-${group}`, at: group === 'month' ? '2026-11-01T00:00:00+07:00' : group === 'day' ? '2026-11-25T00:00:00+07:00' : '2026-11-25T08:00:00+07:00', totals: summary }];
            return reply({ rows, summary: empty ? { ...summary, totalPaid: '0', totalRefunded: '0', netPaid: '0', billedHours: '0', recordCount: 0 } : summary, group, orderCount: monthly ? 2 : 1, timezone: 'Asia/Jakarta', pagination: { page: current, limit: 20, total: empty ? 0 : group === 'entries' ? 21 : 1, totalPages: empty ? 0 : group === 'entries' ? 2 : 1 } });
          }
          if (path === '/api/admin/users/fixture-user/orders') {
            const current = Number(url.searchParams.get('page'));
            return reply({ orders: [order(current === 2)], pagination: { page: current, limit: 20, total: 21, totalPages: 2 } });
          }
          if (path === '/api/admin/orders/fixture-hourly') return reply({ order: order(false) });
          if (path === '/api/admin/orders/fixture-monthly') return reply({ order: order(true) });
          if (path.endsWith('/transactions')) return reply({ transactions: [] });
          if (path.includes('/notifications')) return reply({ count: 0, items: [] });
          return reply({});
        }
        return url.origin === base ? route.continue() : route.abort();
      });
      const fits = async panel => {
        const b = await panel.boundingBox();
        assert(b.x >= 0 && b.x + b.width <= width + 1, 'Panel fits viewport');
        assert(await panel.evaluate(e => e.scrollWidth <= e.clientWidth), 'No panel overflow');
      };
      await page.goto(`${base}/admin/users/fixture-user?tab=financial`, { waitUntil: 'networkidle', timeout: 120000 });
      const purchases = page.getByRole('region', { name: 'Riwayat Pembelian', exact: true });
      await purchases.getByText('KPT-HOURLY', { exact: true }).waitFor();
      assert.match(await purchases.innerText(), /Rp 99\.468/);
      assert.match(await purchases.innerText(), /Rp 1\.842 \/ jam · 54 jam/);
      assert.match(await purchases.innerText(), /Per jam/);
      await fits(purchases);
      await purchases.screenshot({ path: `${output}/purchases-${width}.png` });
      await purchases.getByRole('button', { name: 'Berikutnya →' }).click();
      await purchases.getByText('KPT-MONTHLY', { exact: true }).waitFor();
      assert.match(await purchases.innerText(), /Rp 200\.000/);
      assert.match(await purchases.innerText(), /Bulanan/);
      const userHistory = page.getByRole('region', { name: 'Rincian Pembelian', exact: true });
      await userHistory.getByLabel('Tampilan riwayat pembelian').selectOption('hour');
      await userHistory.getByText('25 Nov 2026, 08.00 WIB', { exact: true }).waitFor();
      await fits(userHistory);

      await page.goto(`${base}/admin/orders/fixture-hourly`, { waitUntil: 'networkidle', timeout: 120000 });
      const detail = page.getByRole('region', { name: 'Riwayat Transaksi Pembelian', exact: true });
      await detail.getByText('Pemakaian per jam halaman 1', { exact: true }).waitFor();
      assert.match(await detail.innerText(), /Rp 99\.468/);
      await fits(detail);
      await detail.screenshot({ path: `${output}/hourly-detail-${width}.png` });
      await detail.getByRole('button', { name: 'Berikutnya →' }).click();
      await detail.getByText('Pemakaian per jam halaman 2', { exact: true }).waitFor();
      await detail.getByLabel('Tampilan riwayat pembelian').selectOption('day');
      await detail.getByText('25 Nov 2026', { exact: true }).waitFor();
      assert.equal(requests.at(-1).query.page, '1');
      await detail.getByLabel('Dari tanggal').fill('2026-11-24');
      await Promise.all([
        page.waitForResponse(r => r.url().includes('purchase-history') && r.url().includes('to=2026-11-25')),
        detail.getByLabel('Sampai tanggal').fill('2026-11-25'),
      ]);
      assert.equal(requests.at(-1).query.from, '2026-11-24');
      failure = true;
      await detail.getByRole('button', { name: 'Muat ulang', exact: true }).click();
      await detail.getByRole('alert').waitFor();
      failure = false;
      await detail.getByRole('button', { name: 'Coba lagi' }).click();
      await detail.getByText('25 Nov 2026', { exact: true }).waitFor();
      delay = true;
      await detail.getByLabel('Tampilan riwayat pembelian').selectOption('hour');
      await detail.getByRole('status').waitFor();
      await detail.getByLabel('Tampilan riwayat pembelian').selectOption('month');
      await detail.getByText('November 2026', { exact: true }).waitFor();
      await page.waitForTimeout(750);
      assert.equal(await detail.getByText('25 Nov 2026, 08.00 WIB', { exact: true }).count(), 0);
      empty = true;
      await detail.getByRole('button', { name: 'Muat ulang', exact: true }).click();
      await detail.getByText('Belum ada transaksi pembelian pada periode ini.').waitFor();
      empty = false;
      await page.goto(`${base}/admin/orders/fixture-monthly`, { waitUntil: 'networkidle' });
      await detail.getByText('Perpanjangan layanan', { exact: true }).waitFor();
      assert.match(await detail.innerText(), /Termasuk perpanjangan/);
      assert.match(await detail.innerText(), /Rp 190\.000/);
      await detail.getByLabel('Tampilan riwayat pembelian').selectOption('month');
      await detail.getByText('November 2026', { exact: true }).waitFor();
      await fits(detail);
      await detail.screenshot({ path: `${output}/monthly-detail-${width}.png` });
      assert(requests.every(r => r.method === 'GET'));
      assert.deepEqual(errors, []);
      results.push({ width, passed: true, checks: ['purchase totals vs tariff', 'effective cycle', 'order pagination', 'hour/day/month groups', 'detail pagination', 'dates', 'retry', 'stale responses', 'empty', 'monthly renewals', 'responsive', 'no page errors'] });
      console.log('PASS', width);
      await context.close();
    }
  } finally {
    await browser.close();
    fs.writeFileSync(`${output}/browser-verification.json`, JSON.stringify(results, null, 2));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
