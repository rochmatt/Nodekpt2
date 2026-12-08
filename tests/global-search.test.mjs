// node --test tests/global-search.test.mjs
// Header global search (2026-12-04): local page matching + safe highlight parts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { matchPages, highlight } from '../src/app/lib/globalSearch.mjs';

const pages = [
  { href: '/buyer/wallet', label: 'Wallet & Balance' },
  { href: '/buyer/vps', label: 'My VPS' },
  { href: '/buyer/invoices', label: 'Invoices' },
];

test('pages match by label, case-insensitive', () => {
  assert.deepEqual(matchPages(pages, 'wal').map((p) => p.href), ['/buyer/wallet']);
  assert.deepEqual(matchPages(pages, '  VPS ').map((p) => p.href), ['/buyer/vps']);
});

test('an empty query matches no page', () => {
  assert.deepEqual(matchPages(pages, ''), []);
  assert.deepEqual(matchPages(pages, '   '), []);
});

test('at most 6 pages', () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ href: `/p${i}`, label: `Page ${i}` }));
  assert.equal(matchPages(many, 'page').length, 6);
});

test('highlight splits on the match, keeping the original case', () => {
  assert.deepEqual(highlight('web.Example.id', 'exa'), [
    { text: 'web.', hit: false }, { text: 'Exa', hit: true }, { text: 'mple.id', hit: false },
  ]);
  assert.deepEqual(highlight('a-b-a', 'a'), [
    { text: 'a', hit: true }, { text: '-b-', hit: false }, { text: 'a', hit: true },
  ]);
});

test('highlight without a query or match returns the text whole', () => {
  assert.deepEqual(highlight('abc', ''), [{ text: 'abc', hit: false }]);
  assert.deepEqual(highlight('abc', 'zz'), [{ text: 'abc', hit: false }]);
  assert.deepEqual(highlight(null, 'a'), [{ text: '', hit: false }]);
});

test('highlight treats regex characters literally', () => {
  assert.deepEqual(highlight('10.0.0.1', '.0'), [
    { text: '10', hit: false }, { text: '.0', hit: true }, { text: '', hit: false }, { text: '.0', hit: true }, { text: '.1', hit: false },
  ].filter((p) => p.text));
});
