// node --test tests/deal-end-clock.test.mjs
// The card/list deal clock (useDealEndNow) must only move when a deal ends, never every second.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { dealEndClock, isLive } from '../src/app/lib/promo.js';

test('time moves only at each deal end, and isLive flips exactly there', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  try {
    const end1 = 1_000_000 + 5_000, end2 = 1_000_000 + 60_000;
    const [subscribe, snap] = dealEndClock(`${end1},${end2}`);
    assert.equal(snap(), 0, 'before subscribe: unknown, trust the server');
    let calls = 0;
    const off = subscribe(() => { calls++; });
    assert.equal(snap(), 1_000_000, 'real time once subscribed');
    mock.timers.tick(4_999);
    assert.equal(calls, 0, 'no ticks before the first end');
    assert.equal(isLive({ endsAt: new Date(end1).toISOString() }, snap()), true);
    mock.timers.tick(1);
    assert.equal(calls, 1);
    assert.equal(isLive({ endsAt: new Date(end1).toISOString() }, snap()), false, 'first deal ended');
    assert.equal(isLive({ endsAt: new Date(end2).toISOString() }, snap()), true, 'second still live');
    mock.timers.tick(55_000);
    assert.equal(calls, 2);
    assert.equal(isLive({ endsAt: new Date(end2).toISOString() }, snap()), false);
    mock.timers.tick(10 * 60_000);
    assert.equal(calls, 2, 'nothing after the last end');
    off();
  } finally { mock.timers.reset(); }
});

test('far ends re-arm under the setTimeout cap; unsubscribe stops it', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  try {
    const far = 40 * 864e5;
    const [subscribe, snap] = dealEndClock(String(far));
    let calls = 0;
    const off = subscribe(() => { calls++; });
    mock.timers.tick(2 ** 31 - 1);
    assert.equal(isLive({ endsAt: new Date(far).toISOString() }, snap()), true, 'early wake-up keeps the deal live');
    mock.timers.tick(far - (2 ** 31 - 1));
    assert.equal(isLive({ endsAt: new Date(far).toISOString() }, snap()), false);
    off();
    const [sub2] = dealEndClock(String(far + 1000));
    let c2 = 0; const off2 = sub2(() => { c2++; }); off2();
    mock.timers.tick(10_000);
    assert.equal(c2, 0);
  } finally { mock.timers.reset(); }
});

test('empty key: subscribed but never ticks', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 5 });
  try {
    const [subscribe, snap] = dealEndClock('');
    let calls = 0; subscribe(() => { calls++; });
    mock.timers.tick(864e5);
    assert.equal(calls, 0); assert.equal(snap(), 5);
  } finally { mock.timers.reset(); }
});
