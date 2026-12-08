// Run with NODEKPT_REACT_TEST_DIR pointing to an isolated React/test-renderer install.
// Exercises the actual page component; all APIs are deferred in-memory fixtures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const runtime = createRequire(path.join(process.env.NODEKPT_REACT_TEST_DIR, 'package.json'));
const React = runtime('react');
const { create, act } = runtime('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT = true;
const next = require('../node_modules/next/dist/build/swc');
const pageFile = path.join(__dirname, '../src/app/marketplace/bare-metal/page.js');
const reply = (name) => ({ enabled: true, inventory: [{ id: name, name, cpu: name, country: 'Finland', ramGb: 64, diskText: '512 GB', hourlyIdr: 1598, monthlyIdrCap: 997331 }], total: 1, totalPages: 1, facets: { countries: [], driveTypes: [], currencies: {}, ram: {}, disk: {} } });

(async () => {
 await next.loadBindings();
 const { code } = await next.transform(fs.readFileSync(pageFile, 'utf8'), { filename: pageFile, jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
 for (const mode of ['navigation response', 'refresh response']) {
  let filterProps;
  const pending = [];
  const timers = new Set();
  const t = key => key;
  const noop = () => {};
  const router = { replace: noop, push: noop };
  const api = { get(url) { if (!url.includes('/inventory?')) return Promise.resolve({}); return new Promise(resolve => pending.push({ url, resolve })); } };
  const module = { exports: {} };
  const sandbox = { module, exports: module.exports, console, URLSearchParams, setInterval(fn) {timers.add(fn);return fn;}, clearInterval(fn) {timers.delete(fn);}, window: {scrollTo: noop}, require(name) {
   if (name === 'react' || name.startsWith('react/')) return runtime(name);
   if (name === 'next/navigation') return { useRouter: () => router, useSearchParams: () => new URLSearchParams('q=i7') };
   if (name === 'next-intl') return { useLocale: () => 'id', useTranslations: () => t };
   if (name === 'lucide-react') return new Proxy({}, {get: () => () => null});
   if (name.endsWith('/api')) return {api};
   if (name.endsWith('/diskTb')) return {tbifyDisk: x => x};
   if (name.endsWith('/AuthProvider')) return {useAuth: () => ({user:null})};
   if (name.endsWith('/Toast')) return {useToast: () => ({addToast:noop})};
   if (name.endsWith('/BareMetalFilters')) return {__esModule:true,default: props => {filterProps=props;return null;}};
   if (name.endsWith('/marketplaceBase')) return {useMarketplaceBase: () => '/marketplace'};
   if (name.endsWith('/countryFlag')) return {regionName: () => 'Finland'};
   if (name.endsWith('/adEvents')) return {trackViewContent:noop,trackInitiateCheckout:noop};
   if (name.includes('/components/')) return {__esModule:true,default:()=>null};
   throw new Error('Unmocked dependency '+name);
  }};
  vm.runInNewContext(code,sandbox,{filename:pageFile});
  let tree;
  await act(async()=>{tree=create(React.createElement(module.exports.default));});
  assert.equal(pending.length,1);
  let old=pending[0];
  if(mode==='refresh response'){
   await act(async()=>old.resolve(reply('Initial i7')));
   await act(async()=>{for(const fn of timers) fn();});
   old=pending.at(-1);
  }
  await act(async()=>filterProps.onChange({}));
  const current=pending.at(-1);
  assert.notEqual(current,old);
  assert.ok(!new URL('http://test'+current.url).searchParams.has('q'));
  await act(async()=>current.resolve(reply('Current Ryzen')));
  assert.ok(JSON.stringify(tree.toJSON()).includes('Current Ryzen'));
  await act(async()=>old.resolve(reply('Stale i7')));
  const rendered=JSON.stringify(tree.toJSON());
  await act(async()=>tree.unmount());
  assert.ok(rendered.includes('Current Ryzen')&&!rendered.includes('Stale i7'),mode+': late filtered response must not replace reset results');
  console.log('PASS '+mode+' after Reset');
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
