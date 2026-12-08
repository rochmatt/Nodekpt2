import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Load this import-free ES module without changing the Next.js package type.
const source = await readFile(new URL('../src/app/lib/siteContent.js', import.meta.url), 'utf8');
const { getContact, DEFAULT_CONTACT } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('cleared contacts from the settings API stay hidden', () => {
  for (const value of [null, '', ' \n\t ']) {
    assert.deepEqual(getContact({
      'site.contactEmail': value,
      'site.contactPhone': value,
      'site.contactAddress': value,
    }), { email: '', phone: '', address: '' });
  }
});

test('clearing the address preserves the other configured contacts', () => {
  assert.deepEqual(getContact({
    'site.contactEmail': 'help@example.invalid',
    'site.contactPhone': '+62 812 3456',
    'site.contactAddress': null,
  }), { email: 'help@example.invalid', phone: '+62 812 3456', address: '' });
});

test('configured contacts are trimmed and kept', () => {
  assert.deepEqual(getContact({
    'site.contactEmail': ' help@example.invalid ',
    'site.contactPhone': ' +62 812 3456 ',
    'site.contactAddress': ' Jalan Contoh 10\nJakarta ',
  }), { email: 'help@example.invalid', phone: '+62 812 3456', address: 'Jalan Contoh 10\nJakarta' });
});

test('missing settings still use defaults before branding is available', () => {
  assert.deepEqual(getContact({}), DEFAULT_CONTACT);
  assert.deepEqual(getContact(), DEFAULT_CONTACT);
});
