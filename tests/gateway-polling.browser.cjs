// All API calls are fixtures; this never reads or changes real credentials.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert = require('node:assert/strict');
const BASE = process.env.QA_BASE_URL || 'http://127.0.0.1:3000';
if (!['127.0.0.1', 'localhost'].includes(new URL(BASE).hostname)) throw Error('Local host required');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'id', url: BASE }]);
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const calls = Array(7).fill(0);
      let state = 'CHECKED', fail = false;
      await page.clock.install();
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url()), p = url.pathname;
        const reply = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
        if (!p.startsWith('/api/')) return url.origin === BASE ? route.continue() : route.abort();
        if (p === '/api/realtime/stream') return route.fulfill({ status: 204 });
        if (p === '/api/auth/me') return reply({ user: { id: 'fixture', name: 'Fixture', role: 'SELLER', email: 'fixture@example.invalid', isVerified: true, twoFactorEnabled: true, profileCompletedAt: '2026-11-01', onboardingEnforced: false }, permissions: [], session: { expiresAt: new Date(Date.now() + 7200000).toISOString(), idleMs: 7200000 } });
        if (p === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
        if (p === '/api/seller/nat-routers') return reply({ routers: calls.map((_, i) => ({ id: `router-${i}`, name: `Router ${i}`, backendType: 'MIKROTIK_API', host: '203.0.113.10', port: 8728, username: 'fixture', publicIp: '203.0.113.10', portRangeStart: 30000, portRangeEnd: 65000, healthOk: true, _count: { nodes: 1, portMappings: 1 } })) });
        if (p.includes('/gateway-setup')) {
          const index = Number(p.match(/router-(\d)/)[1]);
          if (request.method() === 'POST') {
            assert.ok(p.endsWith('/start'));
            assert.equal(request.postDataJSON().confirmed, true);
            state = 'QUEUED';
          } else calls[index]++;
          if (fail && index === 0) return reply({ error: 'Too many requests, please try again later' }, 429);
          return reply({ available: true, job: index === 0 ? { id: 'job', state, gatewayIp: '203.0.113.20', sshPort: 22, os: 'Debian 13', hostFingerprint: 'SHA256:fixture' } : null });
        }
        if (p.endsWith('/advanced-routing')) return reply({ routing: { state: 'NOT_CONFIGURED', configured: false, supported: true } });
        if (p.includes('/notifications')) return reply({ items: [], count: 0 });
        return reply({});
      });
      await page.goto(BASE + '/seller/nat-routers', { waitUntil: 'networkidle' });
      const panel = page.getByRole('region', { name: 'Siapkan VPS tunnel' }).first();
      await panel.getByText('Pemeriksaan berhasil', { exact: true }).waitFor();
      async function tick(ms) { await page.clock.fastForward(ms); await page.waitForTimeout(100); }
      const initial = [...calls];
      await tick(6000);
      assert.deepEqual(calls, initial, 'Idle routers must not poll every five seconds');
      await panel.getByLabel('Password root', { exact: true }).fill('fixture-only');
      await panel.getByRole('checkbox').check();
      await panel.getByRole('button', { name: 'Pasang sistem tunnel', exact: true }).click();
      await panel.getByText(/Menunggu pemasangan/).waitFor();
      const beforeRunning = calls[0];
      state = 'RUNNING'; await tick(6000);
      assert.ok(calls[0] > beforeRunning, 'New job resumes fast polling');
      state = 'READY'; await tick(6000);
      await panel.getByText('Gateway siap', { exact: true }).waitFor();
      const readyCount = calls[0]; await tick(6000);
      assert.equal(calls[0], readyCount, 'Completed job stops fast polling');
      await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }));
      const beforeHidden = [...calls]; await tick(65000);
      assert.deepEqual(calls, beforeHidden, 'Hidden tabs do not poll');
      await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }));
      fail = true; await tick(65000);
      const failedCount = calls[0]; await tick(6000);
      assert.equal(calls[0], failedCount, 'Errors do not retry rapidly');
      fail = false; await tick(65000);
      assert.ok(calls[0] > failedCount, 'Polling recovers after backoff');
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ width, calls, errors, idle: true, running: true, hidden: true, backoff: true }));
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
