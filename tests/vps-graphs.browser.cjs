// usage: node tests/vps-graphs.browser.cjs <baseUrl> <label>   (QA_OUT=<file> saves JSON)
// Manage VPS → Graphs tab: 1h range, 4 charts with axes, WIB time labels, hover + keyboard tooltip,
// RRD vs stored fallback (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-graphs-design.md).
// MOCKED session + API: no backend call.
const puppeteer = require('/root/.npm/_npx/1a4eb60c8f6b0f89/node_modules/puppeteer');
const [base, label = 'run'] = process.argv.slice(2);
const NOW = Date.now();
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const GB = 2 ** 30;
const me = () => ({
  user: { id: 'qa-buyer', role: 'BUYER', email: 'qa@example.invalid', name: 'QA', fullName: 'QA', isVerified: true, emailVerified: true, emailVerifiedAt: day(-30), twoFactorEnabled: true, onboardingEnforced: false, profileComplete: true, status: 'ACTIVE' },
  permissions: ['*'], session: { expiresAt: day(1), absoluteExpiresAt: day(1), idleMs: 7200e3 }, csrfToken: 'qa',
});
const VPS = { id: 'v9', status: 'RUNNING', hostname: 'graph.example.id', vmId: 108, osTemplate: 'ubuntu-24.04', ipAddress: '31.56.195.9', node: { type: 'PROXMOX', location: 'Jakarta' }, order: { orderNumber: 'KPT-1900', billingCycle: 'MONTHLY', package: { name: 'VPS Basic 2', vcpu: 2, ramMb: 4096, diskGb: 40, features: {} }, seller: { storeName: 'Kepeed Store' } }, subscription: null, createdAt: day(-60) };
const STEP = { '1h': [60, 60], '24h': [360, 240], '7d': [3600, 168], '30d': [10800, 240], '90d': [36000, 216] };
function rrd(range) {
  const [step, n] = STEP[range];
  const end = Math.floor(NOW / 1000 / step) * step;
  return { step, points: Array.from({ length: n }, (_, i) => ({
    t: new Date((end - (n - 1 - i) * step) * 1000).toISOString(),
    cpu: 10 + 30 * Math.abs(Math.sin(i / 7)), memUsed: 1.5 * GB + (i % 10) * 1e7, memTotal: 4 * GB,
    netIn: 20000 + (i % 5) * 4000, netOut: 9000 + (i % 3) * 2000, diskRead: 1000 * (i % 4), diskWrite: 50000 + (i % 6) * 1000,
  })) };
}
function stored(range) {
  const pts = Array.from({ length: 12 }, (_, i) => ({ t: new Date(NOW - (11 - i) * 300e3).toISOString(), cpu: 5 + i, ramUsed: 1500, ramTotal: 4096, diskUsed: 10, diskTotal: 40, rx: String(1e6 + i * 3e5), tx: String(5e5 + i * 1e5), uptime: '3600', status: 'running' }));
  return { range, bucket: 'raw', points: pts, rrd: null };
}

async function open(browser, { width = 1280, locale = 'en', fallback = false, slow = null } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const origin = new URL(base).origin;
  const r = { ranges: [], pageerrors: [] };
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
    if (u.pathname === '/api/buyer/vps/KPT-1900') return json({ instance: VPS, hourly: null });
    if (u.pathname === '/api/buyer/vps/v9/usage') {
      const range = u.searchParams.get('range'); r.ranges.push(range);
      const body = { series: fallback ? stored(range) : { range, bucket: 'raw', points: [], rrd: rrd(range) }, bandwidth: null, snapshot: { capturedAt: day(0), cpuPct: 12.5, ramUsedMb: 1500, diskUsedGb: 10, uptimeSec: '7200', status: 'RUNNING' } };
      if (slow && range === slow) return setTimeout(() => json(body), 2500);
      return json(body);
    }
    if (u.pathname === '/api/buyer/renewal-invoices/open') return json({ invoices: [] });
    return json({});
  });
  page.on('pageerror', (e) => r.pageerrors.push(String(e.message).slice(0, 160)));
  await page.goto(`${base}/buyer/vps/KPT-1900#graphs`, { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('[data-usage-chart]', { timeout: 15000 }).catch(() => {});
  return { page, r };
}
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const ticks = (page, chart, axis) => page.$$eval(`[data-usage-chart="${chart}"] [data-${axis}-tick]`, (els) => els.map((e) => e.textContent.trim())).catch(() => []);
const tooltip = (page, chart) => page.$eval(`[data-usage-chart="${chart}"] [data-chart-tooltip]`, (e) => (e.hidden || getComputedStyle(e).display === 'none' ? null : e.innerText)).catch(() => null);

const CASES = {
  async rangesIncludeOneHour(b) {
    const { page, r } = await open(b);
    const ranges = await page.$$eval('[data-usage-range]', (bs) => bs.map((x) => [x.dataset.usageRange, x.getAttribute('aria-pressed')]));
    await page.click('[data-usage-range="1h"]'); await sleep(800);
    const after = await page.$eval('[data-usage-range="1h"]', (x) => x.getAttribute('aria-pressed')).catch(() => null);
    await page.close();
    const keys = ranges.map((x) => x[0]).join(',');
    return { ok: keys === '1h,24h,7d,30d,90d' && ranges[1][1] === 'true' && after === 'true' && r.ranges.includes('1h'), ranges, after, requested: r.ranges, pageerrors: r.pageerrors };
  },
  async fourChartsWithAxes(b) {
    const { page, r } = await open(b);
    const charts = await page.$$eval('[data-usage-chart]', (fs) => fs.map((f) => f.dataset.usageChart));
    const cpuY = await ticks(page, 'cpu', 'y'), cpuX = await ticks(page, 'cpu', 'x');
    const netY = await ticks(page, 'net', 'y'), diskY = await ticks(page, 'disk', 'y'), memY = await ticks(page, 'mem', 'y');
    await page.close();
    const timeOk = cpuX.length >= 3 && cpuX.every((x) => /^\d{2}:\d{2}$/.test(x));
    return { ok: charts.join(',') === 'cpu,mem,net,disk' && cpuY.at(-1) === '100%' && cpuY.length >= 3 && timeOk && /bps$/.test(netY.at(-1) || '') && /B\/s$/.test(diskY.at(-1) || '') && /B$/.test(memY.at(-1) || ''), charts, cpuY, cpuX, netY, diskY, memY, pageerrors: r.pageerrors };
  },
  async hoverShowsTooltip(b) {
    const { page, r } = await open(b);
    const box = await (await page.$('[data-usage-chart="cpu"] [data-chart-plot]')).boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5); await sleep(200);
    const tip = await tooltip(page, 'cpu');
    const cross = await page.$('[data-usage-chart="cpu"] [data-chart-crosshair]');
    await page.mouse.move(box.x - 40, box.y - 40); await sleep(200);
    const gone = await tooltip(page, 'cpu');
    await page.close();
    return { ok: !!tip && /\d{2}:\d{2}/.test(tip) && /%/.test(tip) && !!cross && gone === null, tip, gone, pageerrors: r.pageerrors };
  },
  async keyboardMovesCrosshair(b) {
    const { page, r } = await open(b);
    await page.focus('[data-usage-chart="net"] [data-chart-plot]');
    await page.keyboard.press('End'); await sleep(150);
    const last = await tooltip(page, 'net');
    await page.keyboard.press('ArrowLeft'); await sleep(150);
    const prev = await tooltip(page, 'net');
    await page.keyboard.press('Home'); await sleep(150);
    const first = await tooltip(page, 'net');
    const live = await page.$eval('[data-usage-chart="net"] [data-chart-live]', (e) => [e.getAttribute('aria-live'), e.textContent]).catch(() => [null, '']);
    const tipHidden = await page.$eval('[data-usage-chart="net"] [data-chart-tooltip]', (e) => e.getAttribute('aria-hidden')).catch(() => null);
    await page.close();
    return { ok: !!last && !!prev && !!first && last !== prev && prev !== first && /bps/.test(last) && /In|Out/.test(last) && live[0] === 'polite' && /bps/.test(live[1]) && tipHidden === 'true', last, prev, first, live, tipHidden, pageerrors: r.pageerrors };
  },
  async legendForTwoSeries(b) {
    const { page, r } = await open(b);
    const legend = async (c) => page.$$eval(`[data-usage-chart="${c}"] [data-chart-legend] li`, (li) => li.map((x) => x.textContent.trim())).catch(() => []);
    const net = await legend('net'), disk = await legend('disk'), cpu = await legend('cpu');
    const dashed = await page.$$eval('[data-usage-chart="disk"] [data-series]', (ps) => ps.map((p) => p.getAttribute('stroke-dasharray') || ''));
    await page.close();
    return { ok: net.length === 2 && disk.length === 2 && cpu.length === 0 && dashed.length === 2 && !dashed[0] && !!dashed[1], net, disk, cpu, dashed, pageerrors: r.pageerrors };
  },
  async sourceNoteForRrd(b) {
    const { page, r } = await open(b);
    await page.click('[data-usage-range="1h"]'); await sleep(800);
    const note = await page.$eval('[data-usage-source]', (e) => e.textContent).catch(() => '');
    const empty = await page.$('[data-usage-chart="disk"] [data-chart-empty]');
    await page.close();
    return { ok: /hypervisor/i.test(note) && /1[- ]minute/i.test(note) && !empty, note, pageerrors: r.pageerrors };
  },
  async fallbackSaysNoDiskIo(b) {
    const { page, r } = await open(b, { fallback: true });
    const note = await page.$eval('[data-usage-source]', (e) => e.textContent).catch(() => '');
    const empty = await page.$eval('[data-usage-chart="disk"] [data-chart-empty]', (e) => e.textContent).catch(() => null);
    const cpuX = await ticks(page, 'cpu', 'x');
    await page.close();
    return { ok: /5 minutes/i.test(note) && !!empty && cpuX.length >= 2, note, empty, cpuX, pageerrors: r.pageerrors };
  },
  async dataTableOnDemand(b) {
    const { page, r } = await open(b);
    const before = await page.$$eval('[data-usage-chart="cpu"] [data-chart-table] tbody tr', (t) => t.length);
    await page.click('[data-usage-chart="cpu"] [data-chart-table] summary'); await sleep(300);
    const after = await page.$$eval('[data-usage-chart="cpu"] [data-chart-table] tbody tr', (t) => t.length);
    const desc = await page.$eval('[data-usage-chart="cpu"] [data-chart-plot]', (p) => document.getElementById(p.getAttribute('aria-describedby'))?.textContent || '').catch(() => '');
    await page.close();
    return { ok: before === 0 && after > 10 && /avg|average/i.test(desc) && /max/i.test(desc), before, after, desc: desc.slice(0, 120), pageerrors: r.pageerrors };
  },
  async tilesHaveNoSparklines(b) {
    const { page, r } = await open(b);
    const tiles = await page.$$eval('[data-usage-tile]', (t) => t.map((x) => x.querySelectorAll('svg:not(.lucide)').length));
    await page.close();
    return { ok: tiles.length === 6 && tiles.every((n) => n === 0), tiles, pageerrors: r.pageerrors };
  },
  async rangeSwitchKeepsFrame(b) {
    const { page, r } = await open(b, { slow: '7d' });
    await page.click('[data-usage-range="7d"]'); await sleep(600);
    const during = await page.$$eval('[data-usage-chart]', (f) => f.length);
    const busy = await page.$eval('[data-usage-charts]', (e) => e.getAttribute('aria-busy')).catch(() => null);
    await sleep(2600);
    const x = await ticks(page, 'cpu', 'x');
    await page.close();
    return { ok: during === 4 && busy === 'true' && x.length >= 3 && x.every((v) => /^[A-Z][a-z]{2} \d{1,2}$/.test(v)), during, busy, x, pageerrors: r.pageerrors };
  },
  async phoneIndonesian(b) {
    const { page, r } = await open(b, { width: 390, locale: 'id' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const x = await ticks(page, 'cpu', 'x');
    const font = await page.$eval('[data-usage-chart="cpu"] [data-x-tick]', (t) => t.getBoundingClientRect().height).catch(() => 0);
    const ranges = await page.$$eval('[data-usage-range]', (bs) => bs.map((x) => x.textContent.trim()));
    await page.close();
    return { ok: overflow <= 0 && x.length >= 2 && x.every((v) => /^\d{2}\.\d{2}$/.test(v)) && font >= 10 && ranges[0] === '1 jam', overflow, x, font, ranges, pageerrors: r.pageerrors };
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
