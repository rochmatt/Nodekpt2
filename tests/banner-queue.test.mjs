// node --test tests/banner-queue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { firstBanner, isSnoozed, SNOOZE_MS } from '../src/app/lib/bannerQueue.mjs';

test('picks the most important nudge that wants to show', () => {
  assert.equal(firstBanner({ push: true, profile: true, twofa: true, verify: true }), 'verify');
  assert.equal(firstBanner({ push: true, profile: true, twofa: true }), 'twofa');
  assert.equal(firstBanner({ push: true, profile: true }), 'profile');
  assert.equal(firstBanner({ push: true, verify: false }), 'push');
});

test('nothing wants to show -> null', () => {
  assert.equal(firstBanner({}), null);
  assert.equal(firstBanner({ verify: false, push: false }), null);
});

test('notification snooze lasts 30 days', () => {
  const now = Date.UTC(2026, 11, 3);
  assert.equal(SNOOZE_MS, 30 * 864e5);
  assert.equal(isSnoozed(String(now - 29 * 864e5), now), true);
  assert.equal(isSnoozed(String(now - 31 * 864e5), now), false);
});

test('missing, garbage or future timestamps never snooze', () => {
  const now = Date.UTC(2026, 11, 3);
  assert.equal(isSnoozed(null, now), false);
  assert.equal(isSnoozed('1', now), false);
  assert.equal(isSnoozed('abc', now), false);
  assert.equal(isSnoozed(String(now + 864e5), now), false);
});
