// node --test tests/readiness.test.mjs
// Server readiness card (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-readiness-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { overallState, shouldPoll, fmtUptime, POLL_MS } from '../src/app/lib/readiness.mjs';

const r = (o = {}) => ({ supported: true, power: 'RUNNING', uptimeSec: 3600, agent: 'ok', os: null, family: 'linux', ...o });

test('overallState covers every answer', () => {
  assert.equal(overallState(null), null);
  assert.equal(overallState({ supported: false }), null);
  assert.equal(overallState(r()), 'ready');
  assert.equal(overallState(r({ power: 'STOPPED', agent: 'skipped', uptimeSec: null })), 'stopped');
  assert.equal(overallState(r({ power: 'UNKNOWN', agent: 'unknown', uptimeSec: null })), 'unknown');
  assert.equal(overallState(r({ agent: 'notRunning', uptimeSec: 120 })), 'starting'); // just booted
  assert.equal(overallState(r({ agent: 'unknown', uptimeSec: 299 })), 'starting');
  assert.equal(overallState(r({ agent: 'notRunning', uptimeSec: 300 })), 'noAgent');
  assert.equal(overallState(r({ agent: 'notConfigured', uptimeSec: 60 })), 'noAgent'); // turned off never "starts"
  assert.equal(overallState(r({ agent: 'unknown', uptimeSec: 900 })), 'unknown');
});

test('shouldPoll only while starting, for at most 3 minutes', () => {
  const first = 1_000_000;
  assert.equal(POLL_MS, 10_000);
  assert.equal(shouldPoll(r({ agent: 'notRunning', uptimeSec: 30 }), first, first + 170_000), true);
  assert.equal(shouldPoll(r({ agent: 'notRunning', uptimeSec: 30 }), first, first + 180_000), false);
  assert.equal(shouldPoll(r(), first, first + 1000), false);
  assert.equal(shouldPoll(r({ agent: 'notRunning', uptimeSec: 4000 }), first, first + 1000), false);
});

test('fmtUptime picks days, hours or minutes in the locale', () => {
  assert.equal(fmtUptime(2 * 86400 + 5000, 'en'), '2 days');
  assert.equal(fmtUptime(1 * 86400, 'en'), '1 day');
  assert.equal(fmtUptime(5 * 3600 + 120, 'id'), '5 jam');
  assert.equal(fmtUptime(3 * 60 + 10, 'en'), '3 minutes');
  assert.equal(fmtUptime(20, 'id'), '1 menit');
  assert.equal(fmtUptime(null, 'en'), null);
});
