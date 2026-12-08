import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as scopes from '../src/app/lib/clientNamespaces.js';
for (const locale of ['id', 'en']) {
 const messages = JSON.parse(await readFile(new URL(`../messages/${locale}.json`, import.meta.url)));
 test(`${locale}: public views retain shared chrome and purchase messages without portal payloads`, () => {
  assert.equal(typeof scopes.publicClientMessages, 'function');
  const result = scopes.publicClientMessages(messages);
  for (const name of ['auth','marketplace','common','mobileNavigation','purchaseReview','siteDesign','shellBanners','chat','vpsDashboard']) assert.deepEqual(result[name], messages[name], name);
  for (const name of ['financeCenter','sellerNodes','buyerVpsDetail','buyerOrders','adminFinance','sales','salesBoard','vfGuide']) assert.equal(result[name], undefined, name);
 });
 test(`${locale}: portal navigation receives its messages and preserves supplier-specific route boundaries`, () => {
  assert.equal(typeof scopes.portalClientMessages, 'function');
  const result = scopes.portalClientMessages(messages);
  for (const name of ['buyerVps','sellerNodes','financeCenter','marketplace']) assert.deepEqual(result[name], messages[name]);
  for (const name of ['sales','salesBoard','vfGuide','vfIpv4','aboutPage']) assert.equal(result[name], undefined);
  assert.deepEqual(scopes.sellerRouteMessages(messages,'vfGuide').vfGuide, messages.vfGuide);
 });
}
