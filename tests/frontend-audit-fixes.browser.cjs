// Browser regressions for the 2026-12-02 audit. Every write is intercepted.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3000';
const out = process.env.QA_REPORT_DIR || '/tmp/nodekpt-ui-fixes-20261203/browser';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Use an isolated local frontend');
const linksOnly = process.env.QA_SCOPE === 'links';
const locale = process.env.QA_LOCALE || 'id', theme = process.env.QA_THEME || 'light';
fs.mkdirSync(out, { recursive: true });
const cacheFile = process.env.QA_PUBLIC_CACHE || '/tmp/nodekpt-ui-fixes-20261203/public-api-fixture-cache.json';
const publicCache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile)) : {};
const results = [], errors = [], writes = [];
const check = async (name, fn) => { try { await fn(); results.push({ name, passed: true }); } catch (e) { results.push({ name, passed: false, error: e.message }); } console.log(JSON.stringify(results.at(-1))); };
const now = new Date().toISOString();
const instance = { id: 'audit-vps', hostname: 'audit.example.invalid', status: 'RUNNING', vmId: 101, osTemplate: 'ubuntu-22.04', ipAddress: '192.0.2.10', node: { type: 'PROXMOX', name: 'Audit fixture', location: 'Jakarta' }, order: { package: { name: 'Audit fixture', vcpu: 2, ramMb: 2048, diskGb: 20, features: {} }, billingCycle: 'MONTHLY', orderNumber: 'AUDIT-FIXTURE' }, createdAt: now };
(async () => {
 const browser = await chromium.launch({ headless: true });
 try {
  for (const width of [390, 1440]) {
   const initial = await browser.newContext({ viewport: { width, height: 844 }, javaScriptEnabled: false });
   await initial.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: base }]);
   const page = await initial.newPage();
   await check(`catalog filter layout is correct before hydration at ${width}`, async () => {
    const response = await page.goto(base + '/marketplace', { waitUntil: 'load' });
    assert.equal(response.status(), 200);
    const display = await page.evaluate(() => ({ sidebar: getComputedStyle(document.querySelector('.mp-filter-desktop')).display, trigger: getComputedStyle(document.querySelector('.mp-filter-mobile-trigger')).display }));
    assert.equal(display.sidebar, width < 901 ? 'none' : 'block');
    // Grid items blockify inline-flex to flex in computed styles.
    if (width < 901) assert(['flex', 'inline-flex'].includes(display.trigger));
    else assert.equal(display.trigger, 'none');
   });
   await initial.close();
  }
  for (const protectedPage of linksOnly ? [false] : [false, true]) {
   const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
   await context.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: base }]);
   await context.addInitScript(value => localStorage.setItem('nodekpt:theme', value), theme);
   await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname;
    const reply = data => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) { writes.push({ path, method: request.method() }); return path === '/api/auth/refresh' && !protectedPage ? route.fulfill({ status: 401, json: {} }) : reply({ ok: true }); }
    // Local frontend fixtures do not exercise the domain-bound Cloudflare challenge.
    if (path === '/api/public/captcha') return reply({ enabled: false });
    if (path === '/api/auth/me') return protectedPage ? reply({ user: { id: 'audit-fixture', name: 'Audit fixture', email: 'audit@example.invalid', role: 'BUYER', isVerified: true, emailVerifiedAt: now, profileCompletedAt: now, profileComplete: true, onboardingEnforced: false, is2faEnabled: true }, permissions: [], session: { expiresAt: new Date(Date.now() + 7200000).toISOString(), idleMs: 7200000 } }) : route.fulfill({ status: 401, json: {} });
    if (protectedPage && path.startsWith('/api/')) {
     if (path === '/api/notifications/push/vapid-key') return reply({ enabled: false });
     if (path === '/api/buyer/vps') return reply({ instances: [instance] });
     if (path.endsWith('/reinstall/options')) return reply({ options: [{ slug: 'ubuntu-22.04', name: 'Ubuntu 22.04 LTS', family: 'ubuntu', isCurrent: true, defaultUsername: 'root', cloudInitReady: true }] });
     if (path === '/api/auth/profile/completion') return reply({ complete: true, missing: [] });
     if (path === '/api/realtime/stream') return route.fulfill({ status: 204 });
     return reply({ items: [], count: 0, orders: [], notifications: [], conversations: [], invoices: [], entries: [] });
    }
    // Replay previously captured 200 responses from public JSON endpoints to keep
    // repeat UI checks below the shared API quota. Auth, status and writes are separate.
    if (!protectedPage && path !== '/api/public/status' && /^\/api\/(public\/|marketplace\/|cloud\/regions|hostkey\/inventory|cloudeka\/inventory)/.test(path)) {
     const key = locale + ':' + path + url.search;
     if (publicCache[key]) return route.fulfill({status:200,contentType:'application/json',body:publicCache[key]});
     const response = await route.fetch();
     if (response.status() === 200 && /application\/json/.test(response.headers()['content-type'] || '')) {
      publicCache[key] = await response.text();fs.writeFileSync(cacheFile,JSON.stringify(publicCache));
      return route.fulfill({response,body:publicCache[key]});
     }
     return route.fulfill({response});
    }
    return route.continue();
   });
   const page = await context.newPage(); page.setDefaultTimeout(15000); page.on('pageerror', e => errors.push(e.stack || e.message)); page.on('console', m => { if (m.type() === 'error' && /MISSING_MESSAGE|INSUFFICIENT_PATH/.test(m.text())) errors.push(m.text()); });
   const visit = async path => { const response = await page.goto(base + path, { waitUntil: 'domcontentloaded' }); assert(response.status() < 400, `${path}: HTTP ${response.status()}`); await page.waitForTimeout(1200); };
   if (!protectedPage) {
    await visit('/marketplace');
    await check('closed mobile menu cannot receive keyboard focus', async () => assert(await page.locator('.ps-panel').evaluate(e => e.inert || e.hidden || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden')));
    await check('mobile menu opens with focus and Escape returns to its trigger', async () => {
     const button = page.locator('.ps-hamburger'); await button.click();
     assert(await page.locator('.ps-panel').evaluate(e => e.contains(document.activeElement)));
     await page.keyboard.press('Escape'); assert(await button.evaluate(e => e === document.activeElement));
    });
    await check('catalog sort and CPU/RAM bounds have accessible labels', async () => { await page.setViewportSize({ width: 1440, height: 1000 }); assert(await page.locator('.mp-sort').evaluate(e => !!e.getAttribute('aria-label') || !!e.labels?.length)); const ranges = await page.locator('input[type=range]').evaluateAll(es => es.map(e => !!e.getAttribute('aria-label') || !!e.labels?.length || !!e.getAttribute('aria-labelledby'))); assert(ranges.length >= 4 && ranges.every(Boolean)); });
    await page.setViewportSize({ width: 390, height: 844 });
    await check('product card has a native destination link', async () => assert(await page.locator('[data-mobile-card] a[data-product-link][href]').count() > 0));
    await check('catalog does not prefetch product detail data', async()=> {
     const requests=[];const observe=request=>{if(request.headers()['next-router-prefetch']==='1'||request.headers().purpose==='prefetch')requests.push(new URL(request.url()).pathname);};page.on('request',observe);
     await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-mobile-card] a[data-product-link]').first().waitFor();await page.waitForTimeout(800);
     const hrefs=await page.locator('[data-mobile-card] a[data-product-link]').evaluateAll(es=>es.map(e=>new URL(e.href).pathname));
     page.off('request',observe);assert(!requests.some(path=>hrefs.includes(path)));
    });
    await check('mobile seller link responds to a real tap', async () => {
     const seller = page.locator('[data-mobile-card] a[href*="/marketplace/store/"]').first();
     const href = await seller.getAttribute('href'); await seller.tap();
     await page.waitForURL(url => url.pathname === href); assert.equal(new URL(page.url()).pathname, href);
    });
    await visit('/marketplace');
    await check('product link responds to a real tap for ordering', async () => {
     const card = page.locator('[data-mobile-card]').first();const href = await card.getAttribute('data-mobile-href');
     await card.locator('a[data-product-link]').tap();await page.waitForURL(url => url.pathname === href);
     assert.equal(new URL(page.url()).pathname,href);
    });
    await visit('/marketplace');
    if (linksOnly) { await context.close(); continue; }
    for (const width of [320, 390, 768, 1024, 1440]) { await page.setViewportSize({ width, height: 844 }); await page.waitForTimeout(120); await check(`catalog reflows at ${width}`, async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))); }
    await page.setViewportSize({width:1440,height:1000});await visit('/marketplace/bare-metal');
    await check('bare-metal RAM and disk bounds have accessible labels', async()=> { const controls = await page.locator('input[type=range]').evaluateAll(es=>es.map(e=>!!e.getAttribute('aria-label')));assert(controls.length>=4&&controls.every(Boolean)); });
    await page.setViewportSize({width:390,height:844});await visit('/contact');
    await check('contact controls are associated with their visible labels', async () => { const labels = await page.locator('input:not([type=hidden]),select,textarea').evaluateAll(es => es.filter(e => e.checkVisibility()).map(e => !!e.labels?.length || !!e.getAttribute('aria-label'))); assert(labels.length >= 5 && labels.every(Boolean)); });
    for (const path of ['/auth/login', '/auth/register', '/auth/forgot-password', '/cart', '/status']) { await visit(path); await check(`${path} has one main landmark`, async () => assert.equal(await page.locator('main').count(), 1)); }
    await page.route('**/api/public/status', route => route.fulfill({status:503, json:{error:'Fixture unavailable'}}));
    await visit('/status');
    await check('failed status is unknown rather than permanently loading or down', async () => {
     const text = await page.locator('main').innerText();
     assert(!/Loading|Memuat|All systems operational|Semua sistem operasional/.test(text));
     assert((text.match(/Unknown|Belum diketahui/g) || []).length >= 5);
    });
    await page.screenshot({path:`${out}/status-error-${locale}-${theme}.png`});
   } else {
    await visit('/marketplace');await page.setViewportSize({width:1440,height:1000});
    await page.locator('a[href="/buyer/vps"]').first().click();await page.waitForURL(url=>url.pathname==='/buyer/vps');
    await page.setViewportSize({width:390,height:844});
    await check('client navigation from public pages receives portal translations', async()=> { await page.getByRole('button',{name:/Aksi server|Server actions/}).first().waitFor(); assert(await page.getByRole('button',{name:/Aksi server|Server actions/}).count()>0); });
    const trigger = page.getByRole('button', { name: /Aksi server|Server actions/ }).first();
    await trigger.click(); await page.getByRole('menuitem', { name: /Install ulang|Reinstall/ }).click();
    const dialog = page.getByRole('dialog'); await dialog.waitFor(); await page.waitForTimeout(200);
    await check('reinstall close has a 44px touch target', async()=> { const box=await dialog.getByRole('button',{name:/^(Tutup|Close)$/}).boundingBox();assert(box.width>=44&&box.height>=44); });
    await page.addScriptTag({path:process.env.QA_AXE_SCRIPT || '/tmp/nodekpt-frontend-audit-20261202/node_modules/axe-core/axe.min.js'});
    const dialogAxe=await dialog.evaluate(async element=>{const r=await axe.run(element,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return{violations:r.violations,incomplete:r.incomplete.map(x=>({id:x.id,count:x.nodes.length}))};});
    fs.writeFileSync(`${out}/dialog-axe-${locale}-${theme}.json`,JSON.stringify(dialogAxe,null,2));
    await check('reinstall dialog has no automated WCAG violations', async()=>assert.deepEqual(dialogAxe.violations,[]));
    await check('reinstall moves focus inside the dialog', async () => assert(await dialog.evaluate(e => e.contains(document.activeElement))));
    await check('reinstall contains forward and backward keyboard focus', async () => { for (let i = 0; i < 20; i++) { await page.keyboard.press(i < 10 ? 'Tab' : 'Shift+Tab'); assert(await dialog.evaluate(e => e.contains(document.activeElement) || (!document.hasFocus() && document.activeElement === document.body))); } });
    await page.screenshot({ path: `${out}/reinstall-${locale}-${theme}.png` });
    await page.keyboard.press('Escape');
    await check('reinstall Escape restores the surviving menu trigger', async () => { await dialog.waitFor({ state: 'hidden' }); assert(await trigger.evaluate(e => e === document.activeElement)); });
    for (const method of ['close', 'cancel']) {
     await trigger.click(); await page.getByRole('menuitem', { name: /Install ulang|Reinstall/ }).click(); await dialog.waitFor();
     const name = method === 'close' ? /^(Tutup|Close)$/ : /^(Batal|Cancel)$/;
     await dialog.getByRole('button', { name }).click();
     await check(`reinstall ${method} restores the menu trigger`, async () => { await dialog.waitFor({state:'hidden'}); assert(await trigger.evaluate(e => e === document.activeElement)); });
    }
   }
   await context.close();
  }
  await check('no uncaught browser exceptions', async () => assert.deepEqual(errors, []));
 } finally { await browser.close(); }
 fs.writeFileSync(`${out}/regressions-${locale}-${theme}.json`, JSON.stringify({ base, locale, theme, results, errors, writesIntercepted: writes }, null, 2));
 if (results.some(r => !r.passed)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
