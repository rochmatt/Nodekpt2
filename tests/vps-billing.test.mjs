// node --test tests/vps-billing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { canToggleAutoRenew, autoRenewOn, historyRows } from '../src/app/lib/vpsBilling.mjs';

const ACTIVE = { id: 's1', status: 'ACTIVE', autoRenew: true, cancelledAt: null };

test('switch shows only for an ACTIVE subscription that is not hourly or blocked', () => {
  assert.equal(canToggleAutoRenew({ sub: ACTIVE }), true);
  assert.equal(canToggleAutoRenew({ sub: { ...ACTIVE, autoRenew: false } }), true); // off can be turned back on
  assert.equal(canToggleAutoRenew({ sub: null }), false);
  assert.equal(canToggleAutoRenew({ sub: { ...ACTIVE, status: 'PAST_DUE' } }), false);
  assert.equal(canToggleAutoRenew({ sub: { ...ACTIVE, status: 'CANCELLED' } }), false);
  assert.equal(canToggleAutoRenew({ sub: ACTIVE, hourly: { rateIdr: 100 } }), false);
  assert.equal(canToggleAutoRenew({ sub: ACTIVE, blocked: true }), false);
});

test('a cancelled subscription reads as auto-renew off', () => {
  assert.equal(autoRenewOn(ACTIVE), true);
  assert.equal(autoRenewOn({ ...ACTIVE, autoRenew: false }), false);
  assert.equal(autoRenewOn({ ...ACTIVE, cancelledAt: '2026-12-01T00:00:00Z' }), false);
});

test('history keeps the 10 newest, dated by payment, with numeric amounts', () => {
  const orders = Array.from({ length: 12 }, (_, i) => ({
    id: `o${i}`, orderNumber: `KPT-${12 - i}`, amount: '85000.00', status: 'ACTIVE',
    paidAt: i === 1 ? null : `2026-11-${String(20 - i).padStart(2, '0')}T03:00:00Z`, createdAt: `2026-11-${String(19 - i).padStart(2, '0')}T01:00:00Z`,
  }));
  const { rows, more } = historyRows(orders);
  assert.equal(rows.length, 10);
  assert.equal(more, true);
  assert.equal(rows[0].orderNumber, 'KPT-12');
  assert.equal(rows[0].at, '2026-11-20T03:00:00Z');
  assert.equal(rows[1].at, '2026-11-18T01:00:00Z'); // unpaid → falls back to createdAt
  assert.equal(rows[0].amount, 85000);
});

test('short or missing history', () => {
  assert.deepEqual(historyRows([]), { rows: [], more: false });
  assert.deepEqual(historyRows(undefined), { rows: [], more: false });
  assert.equal(historyRows([{ id: 'a', orderNumber: 'KPT-1', amount: 1, status: 'ACTIVE', createdAt: 'x' }]).more, false);
});
