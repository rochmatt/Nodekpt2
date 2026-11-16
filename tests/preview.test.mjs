import test from 'node:test';
import assert from 'node:assert/strict';
import { previewData, previewFetch, previewRole } from '../src/preview/api.mjs';

test('all three portal roles receive only synthetic identities', () => {
  for (const [path, role] of [['/buyer', 'BUYER'], ['/seller/packages', 'SELLER'], ['/admin', 'ADMIN']]) {
    const data = previewData('/api/auth/me', { role: previewRole(path) });
    assert.equal(data.user.role, role);
    assert.equal(data.user.email, 'demo@example.invalid');
    assert.equal(data.user.id, 'demo-user');
  }
});

test('catalog search and location retain the frontend data contract', () => {
  const data = previewData('/api/marketplace/feed?search=Cloud%202&location=Germany');
  assert.equal(data.items.length, 1);
  assert.equal(data.items[0].data.name, 'Demo Cloud 2');
  assert.equal(data.pagination.total, 1);
  assert.deepEqual(previewData('/api/marketplace/feed?search=missing').items, []);
});

test('operational and financial writes are rejected without forwarding', async () => {
  const previousFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = () => { forwarded = true; throw new Error('network must stay unused'); };
  try {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      for (const path of ['/api/buyer/vps/demo-vps-1/power', '/api/buyer/payment/pay', '/api/admin/settings']) {
        const response = await previewFetch(`https://nodekpt.com${path}`, { method });
        assert.equal(response.status, 405);
        assert.equal((await response.json()).code, 'UI_PREVIEW_ONLY');
      }
    }
    const response = await previewFetch('https://nodekpt.com/api/buyer/wallet');
    assert.equal((await response.json()).balance, 250000);
    assert.equal(forwarded, false);
  } finally { globalThis.fetch = previousFetch; }
});

test('arbitrary external URLs are rejected and realtime ends cleanly', async () => {
  await assert.rejects(previewFetch('https://external.invalid/path'), /synthetic API/);
  assert.equal((await previewFetch('/api/realtime/stream')).status, 204);
});
