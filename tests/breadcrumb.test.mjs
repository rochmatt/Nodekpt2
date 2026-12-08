// node --test tests/breadcrumb.test.mjs
// Client-area breadcrumb (2026-12-04, spec docs/superpowers/specs/2026-12-04-breadcrumb-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrail, SEGMENT_KEYS } from '../src/app/lib/breadcrumb.mjs';

const nav = [
  { href: '/buyer', label: 'Dashboard' },
  { href: '/buyer/vps', label: 'VPS Saya' },
  { href: '/buyer/orders', label: 'Pesanan' },
  { href: '/buyer/invoices', label: 'Invoice' },
  { href: '/buyer/support', label: 'Support' },
  { href: '/seller', label: 'Ringkasan' },
  { href: '/seller/nodes', label: 'Node' },
  { href: '/seller/nodes/install', label: 'Pasang node' },
  { href: '/seller/promotions', label: 'Promosi' },
  { href: '/seller/packages', label: 'Paket' },
];
const words = { console: 'Console', ipam: 'IPAM', vms: 'VM', create: 'Buat VM', flashSale: 'Flash sale' };
const segmentLabel = (seg) => words[SEGMENT_KEYS[seg]] ?? null;
const trail = (pathname, names) => buildTrail({ pathname, nav, names, segmentLabel, detailLabel: 'Detail' });
const labels = (t) => t.map((c) => c.label);
const CUID = 'cmf3x9k2a0001abcd1234efgh';

test('no breadcrumb on sidebar pages, portal roots, or pages without a sidebar parent', () => {
  assert.deepEqual(trail('/buyer/orders'), []);
  assert.deepEqual(trail('/buyer/vps?x=1'), []);
  assert.deepEqual(trail('/buyer'), []);
  assert.deepEqual(trail('/seller'), []);
  assert.deepEqual(trail('/buyer/pay/qris/abc'), []);
  assert.deepEqual(trail('/buyer/notifications'), []);
  assert.deepEqual(trail('/seller/nodes/install'), []);
});

test('order detail: parent link + current page with the readable number', () => {
  assert.deepEqual(trail('/buyer/orders/KPT-1042'), [
    { href: '/buyer/orders', label: 'Pesanan', current: false },
    { href: '/buyer/orders/KPT-1042', label: 'KPT-1042', current: true },
  ]);
});

test('ids show the generic label until the page supplies a name', () => {
  assert.deepEqual(labels(trail(`/buyer/support/${CUID}`)), ['Support', 'Detail']);
  assert.deepEqual(labels(trail(`/buyer/support/${CUID}`, { [`/buyer/support/${CUID}`]: 'Website down' })), ['Support', 'Website down']);
  assert.deepEqual(labels(trail('/buyer/support/0c8b3a4e-5f1d-4c2b-9e7a-1234567890ab')), ['Support', 'Detail']);
});

test('known words are translated; the VPS name comes from the page', () => {
  const t = trail('/buyer/vps/KPT-1042/console', { '/buyer/vps/KPT-1042': 'web.example.id' });
  assert.deepEqual(labels(t), ['VPS Saya', 'web.example.id', 'Console']);
  assert.deepEqual(t.map((c) => c.href), ['/buyer/vps', '/buyer/vps/KPT-1042', '/buyer/vps/KPT-1042/console']);
  assert.deepEqual(t.map((c) => c.current), [false, false, true]);
});

test('URL segments that are not pages are skipped', () => {
  assert.deepEqual(labels(trail('/buyer/vps/provider/vultr/svc1', { '/buyer/vps/provider/vultr/svc1': 'qa.example.id' })), ['VPS Saya', 'qa.example.id']);
  assert.deepEqual(labels(trail('/buyer/invoices/order/KPT-1')), ['Invoice', 'KPT-1']);
  assert.deepEqual(trail('/seller/packages/editor/p1').map((c) => c.href), ['/seller/packages', '/seller/packages/editor/p1']);
});

test('the node crumb points at the node workspace; vms keeps its own crumb', () => {
  const ipam = trail('/seller/nodes/n1/ipam', { '/seller/nodes/n1': 'pve-node' });
  assert.deepEqual(labels(ipam), ['Node', 'pve-node', 'IPAM']);
  assert.equal(ipam[1].href, '/seller/nodes?node=n1');
  assert.deepEqual(labels(trail('/seller/nodes/n1/vms/create', { '/seller/nodes/n1': 'pve-node' })), ['Node', 'pve-node', 'VM', 'Buat VM']);
  assert.deepEqual(labels(trail('/seller/nodes/n1/vms/102/console', { '/seller/nodes/n1': 'pve-node', '/seller/nodes/n1/vms/102': 'vm-a' })), ['Node', 'pve-node', 'VM', 'vm-a', 'Console']);
});

test('a page can also move a crumb href (seller VM back to its workspace tab)', () => {
  const t = trail(`/seller/nodes/${CUID}/vms/102`, { [`/seller/nodes/${CUID}`]: { href: `/seller/nodes?node=${CUID}&tab=vms` } });
  assert.equal(t[1].href, `/seller/nodes?node=${CUID}&tab=vms`);
  assert.equal(t[1].label, 'Detail'); // no label given: the fallback chain still applies
  assert.equal(t[3].label, '102'); // VMID: has a digit, shown as is
});

test('other words are humanized; the longest sidebar prefix wins', () => {
  assert.deepEqual(labels(trail('/seller/promotions/flash-sale')), ['Promosi', 'Flash sale']);
  assert.deepEqual(labels(trail('/seller/promotions/some-new-page')), ['Promosi', 'Some new page']);
  assert.deepEqual(labels(trail('/seller/nodes/virtfusion-guide')), ['Node', 'Virtfusion guide']);
});

test('a sidebar item hidden by permissions gives no breadcrumb', () => {
  assert.deepEqual(buildTrail({ pathname: '/buyer/orders/KPT-1', nav: nav.filter((n) => n.href !== '/buyer/orders'), segmentLabel }), []);
});
