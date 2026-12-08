import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBuyerSummary } from '../src/app/lib/buyerDashboard.mjs';

const NOW = Date.parse('2026-12-03T08:00:00Z');
const day = (d) => new Date(NOW + d * 864e5).toISOString();
const base = { orders: [], vpsData: { instances: [] }, invoices: [], subscriptions: [], now: NOW };
const sub = (id, d, extra = {}) => ({ id, status: 'ACTIVE', autoRenew: true, nextBillingAt: day(d), amount: '85000.00', package: { name: 'VPS Basic' }, vpsInstance: { hostname: `${id}.example.id` }, ...extra });

test('an open renewal invoice and its own subscription are listed once', () => {
  const s = buildBuyerSummary({ ...base, invoices: [{ invoiceNumber: 'INV-1', dueAt: day(2), amount: 85000, subscriptionId: 's1', orderNumber: 'KPT-1' }], subscriptions: [sub('s1', 2)] });
  assert.equal(s.due.length, 1);
  assert.equal(s.due[0].kind, 'invoice');
  assert.equal(s.renewals.length, 0);
  assert.equal(s.amountDue, 85000);
});

test('hourly orders with amount 0 never become a bill', () => {
  const s = buildBuyerSummary({ ...base, orders: [{ id: 'o1', status: 'PENDING_PAYMENT', amount: '0.00', orderNumber: 'KPT-9', createdAt: day(0) }] });
  assert.equal(s.due.length, 0);
  assert.equal(s.status.key, 'clear');
});

test('unpaid orders add to the amount due', () => {
  const s = buildBuyerSummary({ ...base, orders: [{ id: 'o1', status: 'PENDING_PAYMENT', amount: '1250000.00', orderNumber: 'KPT-7', createdAt: day(0), package: { name: 'Bare Metal E3' } }] });
  assert.deepEqual(s.due.map((d) => [d.kind, d.amount, d.href]), [['order', 1250000, '/buyer/orders/o1']]);
  assert.deepEqual(s.status, { key: 'due', count: 1, amount: 1250000 });
});

test('a PAST_DUE subscription without an invoice counts as due', () => {
  const s = buildBuyerSummary({ ...base, subscriptions: [sub('s2', -1, { status: 'PAST_DUE' })] });
  assert.equal(s.due.length, 1);
  assert.equal(s.due[0].kind, 'pastDue');
  assert.equal(s.amountDue, 85000);
});

test('renewals inside 14 days are listed, 15 days are not; cancelled are ignored', () => {
  const s = buildBuyerSummary({ ...base, subscriptions: [sub('a', 14), sub('b', 15), sub('c', 3, { autoRenew: false }), sub('d', 1, { status: 'CANCELLED' })] });
  assert.deepEqual(s.renewals.map((r) => [r.id, r.autoRenew]), [['c', false], ['a', true]]);
});

test('reseller VPS rows count as services with the same running rule', () => {
  const vpsData = { instances: [{ id: 'v1', status: 'RUNNING' }, { id: 'v2', status: 'STOPPED' }], hosthatchVps: [{ status: 'ACTIVE' }], webhorizonVps: [{ status: 'SUSPENDED' }] };
  const s = buildBuyerSummary({ ...base, vpsData });
  assert.deepEqual(s.services, { total: 4, running: 2, notRunning: 2 });
  assert.deepEqual(s.status, { key: 'down', count: 2, amount: 0 });
});

test('status priority: due beats down beats renewing (7 days) beats clear', () => {
  const down = { instances: [{ id: 'v', status: 'ERROR' }] };
  assert.equal(buildBuyerSummary({ ...base, vpsData: down, orders: [{ id: 'o', status: 'PENDING_PAYMENT', amount: 5, createdAt: day(0) }] }).status.key, 'due');
  assert.equal(buildBuyerSummary({ ...base, vpsData: down, subscriptions: [sub('a', 2)] }).status.key, 'down');
  assert.deepEqual(buildBuyerSummary({ ...base, subscriptions: [sub('a', 2), sub('b', 10)] }).status, { key: 'renewing', count: 1, amount: 0 });
  assert.equal(buildBuyerSummary(base).status.key, 'clear');
});

test('a failed side request never reports all clear', () => {
  assert.equal(buildBuyerSummary({ ...base, invoices: null }).status.key, 'unknown');
  assert.equal(buildBuyerSummary({ ...base, subscriptions: null }).status.key, 'unknown');
  // Known money due still wins over the unknown part.
  assert.equal(buildBuyerSummary({ ...base, invoices: null, orders: [{ id: 'o', status: 'PENDING_PAYMENT', amount: 5, createdAt: day(0) }] }).status.key, 'due');
});

test('due items are sorted by date, earliest first', () => {
  const s = buildBuyerSummary({ ...base,
    invoices: [{ invoiceNumber: 'INV-late', dueAt: day(6), amount: 1, subscriptionId: null }],
    orders: [{ id: 'o', status: 'PENDING_PAYMENT', amount: 2, createdAt: day(-1) }] });
  assert.deepEqual(s.due.map((d) => d.id), ['o', 'INV-late']);
});
