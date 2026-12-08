// API mutations are intercepted; no production settings are changed.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3241';
const out = process.env.QA_REPORT_DIR || '/tmp/nodekpt-site-contact-browser';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Local preview required');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'id', url: base }]);
      const page = await context.newPage(), errors = [], writes = [];
      page.setDefaultTimeout(20000);
      page.on('pageerror', e => errors.push(e.message));
      let branding = { 'site.contactEmail': 'help@example.invalid', 'site.contactPhone': '+62 812 3456', 'site.contactAddress': null };
      await context.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url()), p = url.pathname;
        const reply = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
        if (!p.startsWith('/api/')) return url.origin === base ? route.continue() : route.abort();
        if (p === '/api/realtime/stream') return route.fulfill({ status: 204 });
        if (p === '/api/auth/refresh') return reply({ ok: true });
        if (p === '/api/auth/me') return reply({ user: { id: 'fixture-admin', name: 'Admin Preview', email: 'admin@example.invalid', role: 'ADMIN', adminRole: 'SUPER', isVerified: true, profileCompletedAt: '2026-11-01', is2faEnabled: true }, permissions: ['*'], session: { expiresAt: new Date(Date.now() + 7200000).toISOString(), idleMs: 7200000 } });
        if (p === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
        if (p === '/api/admin/permissions/me') return reply({ permissions: ['*'], adminRole: 'SUPER' });
        if (p === '/api/public/branding') return reply({ branding });
        if (req.method() !== 'GET') {
          assert.equal(p, '/api/admin/settings');
          assert.equal(req.method(), 'PUT');
          const { values } = req.postDataJSON();
          writes.push(values);
          // Settings service converts cleared fields to null.
          branding = { ...branding, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === '' ? null : v])) };
          return reply({ updated: Object.keys(values) });
        }
        if (p.includes('/notifications')) return reply({ count: 0, items: [] });
        return reply({});
      });
      await page.goto(base + '/admin/site-content', { waitUntil: 'networkidle' });
      const card = page.locator('div').filter({ has: page.getByRole('heading', { name: 'Kontak Footer', exact: true }) }).filter({ has: page.locator('textarea') }).last();
      const fields = card.locator('input, textarea');
      assert.equal(await fields.count(), 3);
      assert.equal(await fields.nth(0).inputValue(), 'help@example.invalid');
      assert.equal(await fields.nth(1).inputValue(), '+62 812 3456');
      assert.equal(await fields.nth(2).inputValue(), '', 'Cleared address must stay blank after loading');
      for (const [i, value] of ['new@example.invalid', '+62 899 1234', 'Jalan Contoh 10'].entries()) await fields.nth(i).fill(value);
      await page.getByRole('button', { name: 'Simpan Semua', exact: true }).first().click();
      await page.getByText('Header & footer disimpan. Refresh halaman depan untuk lihat.', { exact: true }).waitFor();
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await fields.nth(2).inputValue(), 'Jalan Contoh 10');
      for (const field of await fields.all()) await field.fill('');
      await page.getByRole('button', { name: 'Simpan Semua', exact: true }).first().click();
      await page.getByText('Header & footer disimpan. Refresh halaman depan untuk lihat.', { exact: true }).waitFor();
      assert.equal(writes.length, 2);
      for (const key of ['site.contactEmail', 'site.contactPhone', 'site.contactAddress']) assert.equal(writes[1][key], '');
      await page.reload({ waitUntil: 'networkidle' });
      for (const field of await fields.all()) assert.equal(await field.inputValue(), '');
      await card.screenshot({ path: `${out}/admin-${width}.png` });
      // Public SSR reads the backend's saved null address; browser API calls stay intercepted.
      await page.goto(base, { waitUntil: 'networkidle' });
      const footer = page.locator('footer').last();
      await footer.waitFor({ state: 'attached' });
      assert(!(await footer.textContent()).includes('Desa Lahar'), 'Saved empty address must not appear in the footer');
      // The existing mobile homepage hides its desktop footer.
      if (await footer.isVisible()) await footer.screenshot({ path: `${out}/footer-${width}.png` });
      else await page.screenshot({ path: `${out}/homepage-${width}.png` });
      assert.deepEqual(errors, []);
      await context.close();
      console.log('PASS contacts: load cleared address, save custom address, clear/save/reload all contacts, public footer', width);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
