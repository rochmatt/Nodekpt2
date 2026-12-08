// Exercise the API client from the chunks actually served with the admin page.
// No login or real API calls: fetch is replaced after downloading public JS.
const assert = require('node:assert/strict');
const vm = require('node:vm');

(async () => {
  const base = process.argv[2] || 'http://127.0.0.1';
  const expectedOrigin = 'https://nodekpt.com';
  const read = (path) => new Promise((resolve, reject) => {
    const url = new URL(path, base);
    require(url.protocol === 'https:' ? 'node:https' : 'node:http').get(url,
      { headers: { Host: 'nodekpt.com' } }, (res) => {
        if (res.statusCode !== 200) { res.resume(); reject(new Error(`${path}: HTTP ${res.statusCode}`)); return; }
        res.setEncoding('utf8');
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => resolve(body));
      }).on('error', reject);
  });
  const html = await read('/admin/sales');
  const paths = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)]
    .map((m) => m[1]).filter((p) => p.startsWith('/_next/')))];
  let checked = 0;
  for (const path of paths) {
    const source = await read(path);
    if (!source.includes('Session expired')) continue;
    let requestedUrl;
    const context = vm.createContext({
      sessionStorage: { getItem: () => null },
      window: { location: { origin: expectedOrigin, pathname: '/admin/sales' } },
      fetch: async (url) => {
        requestedUrl = new URL(url, expectedOrigin);
        return { status: 200, ok: true, json: async () => ({ summary: {} }) };
      },
    });
    vm.runInContext(source, context);
    for (const registration of context.TURBOPACK || []) {
      for (const factory of registration[1] || []) {
        if (typeof factory !== 'function' || !factory.toString().includes('Session expired') || !factory.toString().includes('X-CSRF-Token')) continue;
        let api;
        factory({
          i: () => ({ default: { env: {} } }),
          s: (entries) => {
            for (const value of entries) if (value && typeof value.get === 'function') api = value;
          },
        });
        assert.ok(api, 'Built module must export the actual API client');
        await api.get('/api/admin/sales/board?range=month');
        console.log(JSON.stringify({ chunk: path, requestedUrl: requestedUrl.href }));
        assert.equal(requestedUrl.origin, expectedOrigin, 'Browser API must target NodeKPT, not the visitor computer');
        assert.equal(requestedUrl.pathname, '/api/admin/sales/board');
        checked++;
      }
    }
  }
  assert.ok(checked > 0, 'Must exercise an API client in the served admin chunks');
  console.log(`PASS: ${checked} served API client(s)`);
})().catch((err) => { console.error(err.message); process.exitCode = 1; });
