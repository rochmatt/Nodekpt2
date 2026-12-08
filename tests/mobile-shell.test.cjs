const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
async function moduleAt(name) { return import(path.resolve(__dirname, '../src/app/lib/' + name)); }
const response = (status, data) => ({ status, ok: status === 200, json: async () => data });
test('parallel refresh deduplicates and clear rejects late session', async () => {
  const { createSessionStore } = await moduleAt('sessionSnapshot.js');
  let resolve; let calls = 0;
  const store = createSessionStore(() => { calls++; return new Promise(r => { resolve = r; }); });
  const a = store.refreshSession(); const b = store.refreshSession();
  assert.equal(calls, 1);
  store.clearSession(); resolve(response(200, { user: { id: 'old' } }));
  await Promise.all([a, b]);
  assert.equal(store.getSnapshot().status, 'guest');
  assert.equal(store.getSnapshot().user, null);
});
test('401 is guest; server and network failure are error with no identity', async () => {
  const { createSessionStore } = await moduleAt('sessionSnapshot.js');
  for (const [status, expected] of [[401, 'guest'], [503, 'error']]) {
    const store = createSessionStore(async () => response(status, {}));
    await store.refreshSession(); assert.equal(store.getSnapshot().status, expected);
    assert.equal(store.getSnapshot().user, null);
  }
  const store = createSessionStore(async () => { throw new Error('offline'); });
  await store.refreshSession(); assert.equal(store.getSnapshot().status, 'error');
});
test('fresh refresh after clear can authenticate while stale request cannot overwrite it', async () => {
  const { createSessionStore } = await moduleAt('sessionSnapshot.js');
  let old; let n = 0;
  const store = createSessionStore(() => ++n === 1 ? new Promise(r => { old = r; }) : Promise.resolve(response(200, { user: { id: 'new' }, permissions: ['read'], session: { expiresAt: 'later' }, csrfToken: 'fixture' })));
  const first = store.refreshSession(); store.clearSession(); await store.refreshSession();
  old(response(200, { user: { id: 'old' } })); await first;
  assert.equal(store.getSnapshot().user.id, 'new');
  assert.deepEqual(store.getSnapshot().permissions, ['read']);
});
test('navigation uses segment boundaries, portal context and standalone documents', async () => {
  const { resolveMobileNavigation: nav } = await moduleAt('mobileNavigation.js');
  const buyer = { status: 'authenticated', user: { id: 'b', role: 'BUYER' } };
  assert.deepEqual(nav('/buyer', buyer).items.map(i => i.id), ['overview','services','invoices','messages','account']);
  for (const route of ['vps','cloud','bare-metal','baremetal']) assert.equal(nav('/buyer/'+route+'/123', buyer).activeId, 'services');
  assert.equal(nav('/buyerish', buyer).context, 'public');
  assert.equal(nav('/buyer/invoices/id', buyer).hidden, true);
  assert.equal(nav('/buyer/invoices', buyer).activeId, 'invoices');
  for (const route of ['/auth/login','/onboarding/verify-email']) assert.equal(nav(route,buyer).hidden,true);
  assert.equal(nav('/marketplace',buyer).items.at(-1).href,'/buyer');
  assert.equal(nav('/marketplace',{status:'authenticated',user:{role:'ADMIN'}}).items.at(-1).href,'/admin');
  assert.equal(nav('/buyer',{status:'authenticated',user:{role:'SELLER'}}).context,'buyer');
  assert.equal(nav('/seller/orders',buyer).context,'seller');
  assert.equal(nav('/',{status:'guest'}).items.at(-1).href,'/auth/login');
});
test('unread counts only current portal fields, rejects malformed responses', async () => {
  const { countUnread } = await moduleAt('mobileUnread.js');
  const data = { conversations: [{buyerUnread:0,sellerUnread:4},{buyerUnread:2,sellerUnread:0}] };
  assert.equal(countUnread(data,'buyer'),1); assert.equal(countUnread(data,'seller'),1);
  assert.throws(()=>countUnread({},'buyer'));
});
test('unread poller discards late account response and errors clear previous count', async () => {
  const { createUnreadPoller } = await moduleAt('mobileUnread.js');
  const values=[]; let done;
  const poller=createUnreadPoller({request:()=>new Promise(r=>{done=r;}),portal:'buyer',onChange:v=>values.push(v)});
  const req=poller.poll(); poller.stop(); done(response(200,{conversations:[{buyerUnread:1}]})); await req;
  assert.equal(values.some(v=>v.count===1),false);
  let calls=0;const states=[];
  const p=createUnreadPoller({request:async()=>++calls===1?response(200,{conversations:[{buyerUnread:1}]}):response(503,{}),portal:'buyer',onChange:v=>states.push(v)});
  await p.poll(); await p.poll(); assert.deepEqual(states.at(-1),{status:'error',count:null}); p.stop();
});
test('server access never creates a personal store; subscriptions can detach', async () => {
  const { getSessionStore, serverSessionSnapshot, createSessionStore } = await moduleAt('sessionSnapshot.js');
  assert.equal(getSessionStore(), null); assert.equal(serverSessionSnapshot.user, null);
  const store=createSessionStore(async()=>response(200,{user:{id:'b'}}));let n=0;
  const off=store.subscribe(()=>n++);await store.refreshSession();assert.equal(n,2);off();store.clearSession();assert.equal(n,2);
});
test('error during refresh erases previous identity and preserves error classification', async () => {
  const { createSessionStore } = await moduleAt('sessionSnapshot.js');let n=0;
  const store=createSessionStore(async()=>++n===1?response(200,{user:{id:'b'}}):response(503,{}));
  await store.refreshSession();await store.refreshSession();assert.equal(store.getSnapshot().user,null);assert.equal(store.getSnapshot().status,'error');
});
