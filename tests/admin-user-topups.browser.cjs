// Local preview only. All API calls are intercepted with synthetic data.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3196';
const output = process.env.QA_REPORT_DIR || '/tmp/nodekpt-topup-history';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw new Error('Local preview required');
const topup = (id, status = 'APPLIED') => ({
  id, status, amount: '100000.50', creditedAmount: status === 'APPLIED' ? '90000.25' : null,
  paymentGateway: 'ipaymu', paymentMethod: 'qris', paymentRef: 'PAY-TEST-20261125',
  createdAt: '2026-11-25T01:00:00Z', paidAt: status === 'APPLIED' ? '2026-11-25T01:05:00Z' : null,
  appliedAt: status === 'APPLIED' ? '2026-11-25T01:05:02Z' : null,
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
      let fail = false, empty = false, delay = false;
      page.on('pageerror', e => errors.push(e.message));
      await context.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url()), path = url.pathname;
        const reply = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
        if (path.startsWith('/api/')) {
          if (path === '/api/realtime/stream') return route.fulfill({ status: 204 });
          if (path === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
          if (path === '/api/auth/me') return reply({ user: { id: 'fixture-admin', name: 'Admin Preview', email: 'admin@example.invalid', role: 'ADMIN', adminRole: 'SUPER', isVerified: true, profileCompletedAt: '2026-11-01', is2faEnabled: true }, permissions: ['*'], session: { expiresAt: new Date(Date.now() + 7200000).toISOString(), idleMs: 7200000 } });
          if (path === '/api/admin/permissions/me') return reply({ permissions: ['*'], adminRole: 'SUPER' });
          if (path === '/api/admin/users/fixture-user') return reply({ user: { id: 'fixture-user', name: 'Pengguna Uji', email: 'user@example.invalid', role: 'BUYER', isVerified: true, createdAt: '2026-10-27', _count: { orders: 0, sessions: 1 } }, financial: { totalSpent: 290468, totalReceived: 0, activeVps: 0, paidOrders: 0 } });
          if (path.endsWith('/topups')) {
            requests.push({ method: req.method(), path, page: url.searchParams.get('page'), status: url.searchParams.get('status') });
            if (fail) return reply({ error: 'Riwayat topup sementara tidak tersedia.' }, 503);
            const status = url.searchParams.get('status'), current = Number(url.searchParams.get('page'));
            if (delay && status === 'APPLIED') await new Promise(resolve => setTimeout(resolve, 500));
            const rows = empty || status === 'CANCELLED' ? [] : status ? [topup(`${status}-fixture`, status)] : current === 2 ? [topup('last-page')] : [topup('a3c4e234-7a1b-4ab0-bfcc-13abb28e2222'), topup('pending-fixture', 'PENDING_PAYMENT'), topup('paid-fixture', 'PAID'), topup('failed-fixture', 'FAILED'), topup('refunded-fixture', 'REFUNDED')];
            return reply({ topups: rows, pagination: { page: current, limit: 20, total: rows.length ? status ? 1 : 21 : 0, totalPages: rows.length ? status ? 1 : 2 : 0 } });
          }
          if (path.endsWith('/orders')) return reply({ orders: [] });
          if (path.endsWith('/transactions')) return reply({ transactions: [] });
          if (path.includes('/notifications')) return reply({ count: 0, items: [] });
          return reply({});
        }
        if (url.origin === base) return route.continue();
        return route.abort();
      });
      await page.goto(`${base}/admin/users/fixture-user?tab=financial`, { waitUntil: 'networkidle', timeout: 120000 });
      const panel = page.getByRole('region', { name: /Riwayat Topup/ });
      await panel.getByText('TOPUP-a3c4e234-7a1b-4ab0-bfcc-13abb28e2222', { exact: true }).waitFor();
      assert.match(await panel.innerText(), /Rp 100\.000,5/);
      assert.match(await panel.innerText(), /Rp 90\.000,25/);
      await panel.screenshot({ path: `${output}/topups-${width}.png` });
      const bounds = await panel.boundingBox();
      assert(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'Panel fits viewport');
      assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth), 'Panel has no horizontal overflow');
      await panel.getByRole('button', { name: 'Berikutnya →' }).click();
      await panel.getByText('TOPUP-last-page', { exact: true }).waitFor();
      assert(await panel.getByRole('button', { name: 'Berikutnya →' }).isDisabled());
      await panel.getByLabel('Status', { exact: true }).selectOption('FAILED');
      await panel.getByText('TOPUP-FAILED-fixture', { exact: true }).waitFor();
      assert.equal(requests.at(-1).page, '1');
      await panel.getByLabel('Status', { exact: true }).selectOption('CANCELLED');
      await panel.getByText('Tidak ada topup dengan status ini.').waitFor();
      fail = true;
      await panel.getByRole('button', { name: 'Muat ulang riwayat topup' }).click();
      await panel.getByRole('alert').waitFor();
      assert.match(await panel.getByRole('alert').innerText(), /sementara tidak tersedia/);
      fail = false;
      await panel.getByRole('button', { name: 'Coba lagi' }).click();
      await panel.getByText('Tidak ada topup dengan status ini.').waitFor();
      delay = true;
      await panel.getByLabel('Status', { exact: true }).selectOption('APPLIED');
      await panel.getByRole('status').waitFor();
      await panel.getByLabel('Status', { exact: true }).selectOption('FAILED');
      await panel.getByText('TOPUP-FAILED-fixture', { exact: true }).waitFor();
      await page.waitForTimeout(650);
      assert.equal(await panel.getByText('TOPUP-APPLIED-fixture', { exact: true }).count(), 0);
      empty = true;
      await panel.getByLabel('Status', { exact: true }).selectOption('');
      await panel.getByText('Belum ada riwayat topup.').waitFor();
      assert(requests.every(r => r.method === 'GET' && r.path === '/api/admin/users/fixture-user/topups'));
      assert.deepEqual(errors, []);
      results.push({ width, passed: true, checks: ['amounts', 'statuses', 'pagination', 'filter reset', 'empty states', 'error retry', 'stale response', 'read-only requests', 'panel overflow', 'no page errors'] });
      console.log('PASS', width);
      await context.close();
    }
  } finally {
    await browser.close();
    fs.writeFileSync(`${output}/browser-verification.json`, JSON.stringify(results, null, 2));
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
