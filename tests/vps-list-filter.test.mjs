// node --test tests/vps-list-filter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { bucketOf, countChips, applyChip } from '../src/app/lib/vpsListFilter.mjs';

test('statuses map to one bucket each', () => {
  assert.equal(bucketOf({ status: 'RUNNING' }), 'running');
  assert.equal(bucketOf({ status: 'ACTIVE' }), 'running');
  assert.equal(bucketOf({ status: 'STOPPED' }), 'stopped');
  assert.equal(bucketOf({ status: 'ERROR' }), 'stopped');
  assert.equal(bucketOf({ status: 'SUSPENDED' }), 'suspended');
  for (const s of ['CREATING', 'PENDING', 'PROCESSING']) assert.equal(bucketOf({ status: s }), 'setup');
  assert.equal(bucketOf({ status: 'UNKNOWN' }), null);
});

test('a processing reseller row is setup even if its power state says running', () => {
  assert.equal(bucketOf({ status: 'RUNNING', processing: true }), 'setup');
});

test('manual rows: delivered = running, not delivered = setup', () => {
  assert.equal(bucketOf({ manual: true, delivered: true }), 'running');
  assert.equal(bucketOf({ manual: true, delivered: false }), 'setup');
});

test('counts every chip; due is counted on top of the status bucket', () => {
  const rows = [
    { bucket: 'running', due: true }, { bucket: 'running' }, { bucket: 'stopped' },
    { bucket: 'suspended' }, { bucket: 'suspended' }, { bucket: 'setup' }, { bucket: null },
  ];
  assert.deepEqual(countChips(rows), { all: 7, running: 2, stopped: 1, suspended: 2, setup: 1, due: 1 });
});

test('applyChip filters by bucket or due, all keeps everything', () => {
  const rows = [{ key: 'a', bucket: 'running', due: true }, { key: 'b', bucket: 'stopped' }];
  assert.deepEqual(applyChip(rows, 'all').map((r) => r.key), ['a', 'b']);
  assert.deepEqual(applyChip(rows, 'stopped').map((r) => r.key), ['b']);
  assert.deepEqual(applyChip(rows, 'due').map((r) => r.key), ['a']);
});

test('a chip whose count fell to 0 falls back to all', () => {
  const rows = [{ key: 'a', bucket: 'running' }];
  assert.deepEqual(applyChip(rows, 'stopped').map((r) => r.key), ['a']);
});
