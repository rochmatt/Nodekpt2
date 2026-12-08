// node --test test/financeCenter.cjs
// Finance Center: route guard, sidebar placement, active-state, write safety of the tabs, and i18n coverage.
// Pure source/JSON checks: no browser, no network, no database. Each check reads the REAL source and
// evaluates the real function text, so it fails if someone edits the guard or the menu in a way that matters.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const layout = read('src/app/admin/layout.js');
const sidebar = read('src/app/components/DashboardLayout.js');
const panel = read('src/app/components/FinanceCenterPanel.js');
const backendService = fs.readFileSync(path.join(root, '..', 'backend/src/services/financeCenterOverview.js'), 'utf8');
const messages = { en: JSON.parse(read('messages/en.json')), id: JSON.parse(read('messages/id.json')) };

/** Pull a top-level `const NAME = [ ... ];` array literal and `function requiredPermissionFor` out of layout.js and run them. */
function routeGuard() {
  const table = layout.match(/const ROUTE_PERMISSIONS = (\[[\s\S]*?\n\]);/);
  const fn = layout.match(/function requiredPermissionFor\(pathname\) \{[\s\S]*?\n\}\n/);
  assert.ok(table && fn, 'could not find ROUTE_PERMISSIONS / requiredPermissionFor in admin/layout.js');
  return new Function(`const ROUTE_PERMISSIONS = ${table[1]};\n${fn[0]}\nreturn requiredPermissionFor;`)();
}

/** Pull `const isActive = (href) => { ... };` out of DashboardLayout.js and bind it to a pathname. */
function isActiveFor(pathname) {
  const fn = sidebar.match(/const isActive = \(href\) => \{[\s\S]*?\n  \};/);
  assert.ok(fn, 'could not find isActive in DashboardLayout.js');
  return new Function('pathname', `${fn[0]}\nreturn isActive;`)(pathname);
}

const shape = value => (value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)])) : null);

test('the Finance Center route needs finance.read, not just role ADMIN', () => {
  const needed = routeGuard();
  assert.equal(needed('/admin/finance-center'), 'finance.read');
  assert.equal(needed('/admin/finance-center/anything'), 'finance.read');
  // regression: the neighbouring routes keep their guard
  assert.equal(needed('/admin/finance'), 'finance.read');
  assert.equal(needed('/admin/sales'), 'finance.read');
});

test('"/admin/finance" does not cover "/admin/finance-center" (why the explicit entry exists)', () => {
  const table = layout.match(/const ROUTE_PERMISSIONS = (\[[\s\S]*?\n\]);/)[1];
  assert.match(table, /\['\/admin\/finance-center',\s*'finance\.read'\]/);
  assert.doesNotMatch(table, /finance-reconciliation/);
});

test('there is exactly one Finance Center page: /admin/finance-center', () => {
  assert.equal(fs.existsSync(path.join(root, 'src/app/admin/finance-center/page.js')), true);
  assert.equal(fs.existsSync(path.join(root, 'src/app/admin/finance-reconciliation')), false, 'the old second path is gone');
  assert.doesNotMatch(sidebar, /finance-reconciliation/);
});

test('the sidebar has one "Finance Center" entry directly under Keuangan, behind finance.read and the server switch', () => {
  const lines = sidebar.split('\n');
  const keuangan = lines.findIndex(line => line.includes("href: '/admin/finance',"));
  const center = lines.findIndex(line => line.includes("href: '/admin/finance-center'"));
  assert.ok(keuangan > -1 && center > -1);
  assert.equal(center, keuangan + 1, 'the entry must be the line right after Keuangan');
  assert.match(lines[keuangan], /label: 'Keuangan'/);
  assert.match(lines[center], /label: 'Finance Center'/);
  assert.match(lines[center], /permission: 'finance\.read'/);
  assert.match(lines[center], /featureFlag: 'financeCenter'/, 'hidden unless the server says it is switched on');
  assert.equal(lines.filter(line => line.includes("href: '/admin/finance-center'")).length, 1, 'exactly one menu entry');
});

test('only the matching menu item is highlighted', () => {
  const onCenter = isActiveFor('/admin/finance-center');
  assert.equal(onCenter('/admin/finance-center'), true);
  assert.equal(onCenter('/admin/finance'), false, 'Keuangan must not light up on this page');
  const onKeuangan = isActiveFor('/admin/finance');
  assert.equal(onKeuangan('/admin/finance'), true);
  assert.equal(onKeuangan('/admin/finance-center'), false);
  assert.equal(isActiveFor('/admin/finance/anything')('/admin/finance'), true);
  assert.equal(isActiveFor('/admin/sales')('/admin/sales'), true);
});

test('the page route renders the tab host and makes no call of its own', () => {
  const page = read('src/app/admin/finance-center/page.js');
  assert.match(page, /FinanceCenterHome/);
  assert.doesNotMatch(page, /api\.(get|post|put|patch|delete)/);
});

test('the menu entry and the page both wait for the server: nothing finance-related is shown or requested on a guess', () => {
  // menu: asks only an ADMIN who can read finance, only the boolean endpoint, and shows the entry only on a clear `true`
  assert.match(sidebar, /asksFinanceAvailability = portal === 'ADMIN' && Boolean\(user\) && hasPermission\('finance\.read'\)/);
  assert.match(sidebar, /api\.get\('\/api\/admin\/finance-center\/availability'\)/);
  assert.match(sidebar, /setFinanceAvailable\(data\?\.enabled === true\)/);
  assert.match(sidebar, /\.catch\(\(\) => \{ if \(alive\) setFinanceAvailable\(false\); \}\)/);
  assert.match(sidebar, /const financeCenterOn = asksFinanceAvailability && financeAvailable;/);
  assert.match(sidebar, /if \(it\.featureFlag === 'financeCenter'\) return financeCenterOn;/);
  assert.match(sidebar, /const \[financeAvailable, setFinanceAvailable\] = useState\(false\);/, 'starts hidden');
  // page: the workspace (which fetches capabilities and every tab) is mounted only after `enabled === true`
  const home = read('src/app/components/financeCenter/FinanceCenterHome.js');
  assert.match(home, /useResource\(`\$\{API\}\/availability`\)/);
  assert.match(home, /state\.enabled === true \? <FinanceCenterWorkspace \/> : <NotEnabled \/>/);
  const outer = home.slice(home.indexOf('export default function FinanceCenterHome'), home.indexOf('function NotEnabled'));
  assert.doesNotMatch(outer, /capabilities|ExplorerTab|api\./, 'the outer gate makes no finance request');
});

test('the panel is read-only: one GET, no write call, no money arithmetic', () => {
  assert.match(panel, /api\.get\(ENDPOINT\)/);
  assert.doesNotMatch(panel, /api\.(post|put|patch|delete)/);
  assert.doesNotMatch(panel, /method:\s*['"](POST|PUT|PATCH|DELETE)/i);
  assert.doesNotMatch(panel, /\.reduce\(/, 'the panel must not sum amounts; the API does that in Decimal');
  assert.doesNotMatch(panel, /Math\.(round|floor|ceil)|parseFloat/);
});

test('en and id messages have the same financeCenter key structure', () => {
  assert.ok(messages.en.financeCenter && messages.id.financeCenter);
  assert.deepEqual(shape(messages.id.financeCenter), shape(messages.en.financeCenter));
});

test('every message has text in both languages and no leftover placeholder', () => {
  for (const locale of ['en', 'id']) {
    const walk = (node, trail) => {
      if (typeof node === 'string') {
        assert.ok(node.trim().length > 0, `${locale}.${trail} is empty`);
        assert.doesNotMatch(node, /TODO|TBD|lorem/i, `${locale}.${trail} has a placeholder`);
      } else Object.entries(node).forEach(([k, v]) => walk(v, `${trail}.${k}`));
    };
    walk(messages[locale].financeCenter, 'financeCenter');
  }
});

test('every static t("…") key used by the panel exists in both languages', () => {
  const keys = [...panel.matchAll(/\bt\('([\w.]+)'/g)].map(m => m[1]);
  assert.ok(keys.length > 10);
  for (const locale of ['en', 'id']) {
    for (const key of keys) {
      const value = key.split('.').reduce((node, part) => node && node[part], messages[locale].financeCenter);
      assert.equal(typeof value, 'string', `${locale}: missing financeCenter.${key}`);
    }
  }
});

test('every card, component and reason code the API can send has a message', () => {
  const cardKeys = backendService.match(/const CARD_KEYS = Object\.freeze\(\[([\s\S]*?)\]\);/)[1].match(/'(\w+)'/g).map(s => s.slice(1, -1));
  assert.equal(cardKeys.length, 12);
  const gapCodes = [...new Set([...backendService.matchAll(/'([a-z]+(?:_[a-z]+)+)'/g)].map(m => m[1]))];
  const partKeys = [...new Set([...backendService.matchAll(/\bkey: '(\w+)'/g)].map(m => m[1]))];
  const drilldownKeys = [...backendService.match(/const DRILLDOWNS = Object\.freeze\(\{([\s\S]*?)\n\}\);/)[1].matchAll(/^\s{2}(\w+): \{ href:/gm)].map(m => m[1]);
  assert.ok(gapCodes.length >= 14 && partKeys.length >= 8 && drilldownKeys.length === 6, 'backend extraction looks wrong');
  for (const locale of ['en', 'id']) {
    const ns = messages[locale].financeCenter;
    for (const key of cardKeys) {
      for (const field of ['title', 'definition', 'source']) assert.ok(ns.cards[key] && ns.cards[key][field], `${locale}: cards.${key}.${field}`);
    }
    for (const key of drilldownKeys) assert.ok(ns.cards[key].drilldown, `${locale}: cards.${key}.drilldown`);
    for (const code of gapCodes) assert.ok(ns.gaps[code], `${locale}: gaps.${code}`);
    for (const key of partKeys) assert.ok(ns.components[key], `${locale}: components.${key}`);
  }
});

test('the supplier card: every provider component and every provider-payables reason has a message', () => {
  const src = rel => fs.readFileSync(path.join(root, '..', 'backend/src/services/financeCenter', rel), 'utf8');
  const providers = src('providerCharges.js').match(/const PROVIDERS = Object\.freeze\(\[([^\]]*)\]\)/)[1].match(/'(\w+)'/g).map(s => s.slice(1, -1));
  const payables = src('providerPayables/index.js');
  const reasons = ['REASON_ORDER', 'INFO_REASONS'].flatMap(name => payables.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].match(/'(\w+)'/g).map(s => s.slice(1, -1)));
  assert.equal(providers.length, 8);
  assert.ok(reasons.length >= 7, 'backend extraction looks wrong');
  for (const locale of ['en', 'id']) {
    const ns = messages[locale].financeCenter;
    for (const p of providers) assert.ok(ns.components[`provider_${p}`], `${locale}: components.provider_${p}`);
    for (const code of reasons) assert.ok(ns.gaps[code], `${locale}: gaps.${code}`);
  }
});

// ---- tabs (explorer, import & reconciliation, safe to withdraw, ledger, reports) -----------------------------------------
const tabDir = path.join(root, 'src/app/components/financeCenter');
const tabFiles = fs.readdirSync(tabDir).filter(f => f.endsWith('.js'));
const tabSources = Object.fromEntries(tabFiles.map(f => [f, fs.readFileSync(path.join(tabDir, f), 'utf8')]));
const backend = rel => fs.readFileSync(path.join(root, '..', 'backend', rel), 'utf8');
const lookup = (locale, key) => key.split('.').reduce((node, part) => node && node[part], messages[locale].financeCenter);
const SERVICES = 'src/services/financeCenter';
const unique = list => [...new Set(list)];

test('the tabs exist, and the host mounts exactly the tabs the messages name', () => {
  for (const name of ['ExplorerTab', 'ReconcileTab', 'SafeWithdrawalTab', 'LedgerTab', 'ReportsTab', 'ProviderPayablesTab', 'FundOriginTab', 'FinanceCenterHome', 'shared']) assert.ok(tabSources[`${name}.js`], `${name}.js`);
  const host = tabSources['FinanceCenterHome.js'];
  const keys = [...host.match(/const TABS = \[([\s\S]*?)\];/)[1].matchAll(/key: '(\w+)'/g)].map(m => m[1]);
  assert.deepEqual(keys, ['overview', 'origin', 'providers', 'explorer', 'reconcile', 'safe', 'ledger', 'reports']);
  for (const locale of ['en', 'id']) for (const key of keys) assert.equal(typeof lookup(locale, `tabs.${key}`), 'string', `${locale}: tabs.${key}`);
  assert.match(host, /role="tablist"/);
  assert.match(host, /aria-selected=/);
  assert.match(host, /role="tabpanel"/);
});

test('every write call in the tabs targets a real backend POST action, and nothing else writes', () => {
  const actions = [...backend('src/routes/adminFinanceCenterActions.js').matchAll(/router\.post\('([^']+)'/g)].map(m => m[1]);
  assert.equal(actions.length, 12);
  const normalise = route => route.replace(/:\w+/g, ':id');
  const used = [];
  for (const [file, source] of Object.entries(tabSources)) {
    assert.doesNotMatch(source, /api\.(put|patch|delete)\b/, `${file}: only POST actions exist`);
    assert.doesNotMatch(source, /method:\s*['"](POST|PUT|PATCH|DELETE)/i, `${file}: no raw fetch writes`);
    assert.doesNotMatch(source, /\bfetch\(/, `${file}: use the api client so CSRF and auth apply`);
    for (const m of source.matchAll(/api\.post\(`\$\{API\}([^`]*)`/g)) used.push(normalise(m[1].replace(/\$\{[^}]*\}/g, ':id')));
  }
  assert.equal(used.length, 12, 'the UI exposes each backend action once');
  assert.deepEqual([...used].sort(), actions.map(normalise).sort());
  // reads only: the host and the shared helpers never write
  assert.doesNotMatch(tabSources['FinanceCenterHome.js'] + tabSources['shared.js'], /api\.post/);
});

test('no tab does money arithmetic: amounts are decimal strings, formatted only', () => {
  for (const [file, source] of Object.entries(tabSources)) {
    assert.doesNotMatch(source, /\.reduce\(/, `${file}: the API sums in Decimal`);
    assert.doesNotMatch(source, /parseFloat|Math\.(round|floor|ceil)|toFixed\(/, `${file}: no rounding of money`);
    assert.doesNotMatch(source, /Number\([^)]*\)\s*[-+*/]/, `${file}: Number() is for display only`);
  }
  // the single Number() lives in the formatter and never feeds back
  assert.equal((tabSources['shared.js'].match(/Number\(/g) || []).length >= 1, true);
});

test('downloads are plain links to GET report endpoints (audited server-side), never client-built files', () => {
  for (const [file, source] of Object.entries(tabSources)) {
    assert.doesNotMatch(source, /new Blob\(|URL\.createObjectURL/, `${file}: the server builds and audits every file`);
    for (const m of source.matchAll(/href=\{`\$\{API\}\/([^`]*)`\}/g)) assert.match(m[1], /^reports\//, `${file}: only report downloads are links (${m[1]})`);
  }
});

test('every static t("…") key used by the tabs exists in both languages', () => {
  const files = [...Object.keys(tabSources).map(f => path.join('src/app/components/financeCenter', f))];
  let count = 0;
  for (const rel of files) {
    const keys = unique([...read(rel).matchAll(/\bt\('([\w.-]+)'/g)].map(m => m[1]));
    for (const locale of ['en', 'id']) for (const key of keys) { count++; assert.equal(typeof lookup(locale, key), 'string', `${locale}: ${rel} uses missing financeCenter.${key}`); }
  }
  assert.ok(count > 400, 'extraction looks wrong');
});

test('every dynamic message prefix the tabs use is a namespace in both languages', () => {
  for (const [file, source] of Object.entries(tabSources)) {
    const prefixes = unique([...source.matchAll(/t\(`([\w.]+)\.\$\{/g)].map(m => m[1]).concat([...source.matchAll(/useLabel\('([\w.]+)'\)/g)].map(m => m[1])));
    for (const locale of ['en', 'id']) for (const prefix of prefixes) assert.equal(typeof lookup(locale, prefix), 'object', `${locale}: ${file} needs namespace ${prefix}`);
  }
});

/** Assert a list of codes each has a message under every given prefix-set (a code needs one of the prefixes). */
function assertCoverage(label, codes, prefixes) {
  assert.ok(codes.length > 0, `${label}: no codes extracted`);
  for (const locale of ['en', 'id']) {
    for (const code of codes) {
      assert.ok(prefixes.some(prefix => typeof lookup(locale, `${prefix}.${code}`) === 'string'), `${locale}: ${label} code "${code}" has no message under ${prefixes.join(' | ')}`);
    }
  }
}
const snake = source => unique([...source.matchAll(/'([a-z]+(?:_[a-z]+)+)'/g)].map(m => m[1]));

test('every reconciliation reason and cash-bridge reason the backend can emit has a message', () => {
  const reconcile = backend(`${SERVICES}/reconcile.js`);
  const codes = snake(reconcile);
  assert.ok(codes.length >= 20, 'reconcile.js extraction looks wrong');
  assertCoverage('reconcile reason', codes, ['recon.reason', 'recon.bridgeReason']);
  // bridge reasons also surface as overview card gaps
  const bridge = unique([...reconcile.match(/function computeBridge[\s\S]*?\n\}/)[0].matchAll(/reasons\.push\('(\w+)'\)/g)].map(m => m[1]));
  assert.equal(bridge.length, 4);
  assertCoverage('bridge reason', bridge, ['recon.bridgeReason']);
  assertCoverage('bridge reason as card gap', bridge, ['gaps']);
});

test('import exception and conflict kinds have a message (file-level errors are shown as the request error instead)', () => {
  const FILE_LEVEL = ['CSV_CELL_TOO_LONG', 'CSV_EMPTY', 'CSV_HEADER_INVALID', 'CSV_INVALID', 'CSV_MALFORMED', 'CSV_MISSING_COLUMNS', 'CSV_TOO_LARGE', 'CSV_TOO_MANY_COLUMNS', 'CSV_TOO_MANY_ROWS', 'EXPECTED_ROWS_INVALID', 'ROW_COUNT_MISMATCH'];
  const rowCodes = unique([...(backend(`${SERVICES}/ipaymuStatement.js`) + backend(`${SERVICES}/strictMoney.js`)).matchAll(/FinanceInputError\('([a-z_]+)'/g)].map(m => m[1].toUpperCase())).filter(code => !FILE_LEVEL.includes(code));
  const conflicts = unique([...backend(`${SERVICES}/importService.js`).matchAll(/'(CONFLICT_[A-Z_]+)'/g)].map(m => m[1]));
  assert.ok(rowCodes.length >= 12 && conflicts.length === 4, 'extraction looks wrong');
  assertCoverage('import row exception', rowCodes, ['recon.exceptionKind']);
  assertCoverage('import conflict', conflicts, ['recon.exceptionKind']);
});

test('safe-withdrawal inputs, input states and attested kinds have a message', () => {
  const calc = backend(`${SERVICES}/safeWithdrawal.js`);
  const inputs = unique([...calc.matchAll(/from(?:Card|Attested)\('(\w+)'/g)].map(m => m[1]).concat(['reconciliationDifference']));
  assert.equal(inputs.length, 11);
  assertCoverage('safe input', inputs, ['safe.input']);
  const kinds = unique([...backend(`${SERVICES}/attestedInputs.js`).match(/const KINDS = Object\.freeze\(\{([\s\S]*?)\n\}\);/)[1].matchAll(/^\s{2}(\w+):/gm)].map(m => m[1]));
  assert.equal(kinds.length, 10);
  assertCoverage('attested kind', [...kinds, 'system', 'gate', 'attested'], ['safe.kind']);
  assertCoverage('input state', ['VERIFIED', 'PARTIAL', 'BLOCKED', 'NO_DATA', 'MISSING', 'AWAITING_VERIFICATION', 'STALE'], ['safe.state']);
  assertCoverage('calculation status', ['VERIFIED', 'BLOCKED'], ['safe.status']);
  assertCoverage('attestation status', ['ENTERED', 'VERIFIED', 'REJECTED'], ['safe.attStatus']);
  // every blocker reason the calculator or the overview can emit is shown through the gaps namespace
  const reasons = unique([...calc.matchAll(/'(attestation_\w+)'/g)].map(m => m[1]).concat(['no_data']));
  assertCoverage('blocker reason', reasons, ['gaps']);
});

test('explorer, ledger and report enumerations have a message', () => {
  const explorer = backend(`${SERVICES}/explorerService.js`);
  const providerStates = unique([...explorer.match(/function providerState[\s\S]*?\n\}/)[0].matchAll(/'([A-Z_]+)'/g)].map(m => m[1]));
  assert.equal(providerStates.length, 4);
  assertCoverage('provider state', providerStates, ['explorer.providerState']);
  const types = [...explorer.match(/const TRANSACTION_TYPES = Object\.freeze\(\[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  const statuses = [...explorer.match(/const TRANSACTION_STATUSES = Object\.freeze\(\[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  assertCoverage('transaction type', types, ['explorer.type']);
  assertCoverage('transaction status', statuses, ['explorer.txStatus']);
  // the filter lists in the UI are the backend's lists, in the same order
  for (const file of ['ExplorerTab.js', 'ReportsTab.js']) {
    assert.deepEqual([...tabSources[file].match(/const TYPES = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]), types, `${file} TYPES`);
  }
  assert.deepEqual([...tabSources['ExplorerTab.js'].match(/const TX_STATUSES = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]), statuses);
  assertCoverage('movement kind', ['RECEIPT', 'WITHDRAWAL'], ['explorer.kind']);
  assertCoverage('overall verdict', ['VERIFIED', 'MISMATCH', 'UNMATCHED', 'UNVERIFIED', 'NOT_APPLICABLE'], ['recon.overall']);
  assertCoverage('reference status', ['MATCHED', 'UNMATCHED', 'DUPLICATE_IDENTITY', 'MISSING_GATEWAY'], ['recon.referenceStatus']);
  assertCoverage('amount status', ['EXACT', 'MISMATCH', 'UNKNOWN'], ['recon.amountStatus']);
  assertCoverage('settlement', ['SETTLED', 'PENDING', 'UNKNOWN'], ['recon.settlement']);
  assertCoverage('coverage', ['COMPLETE', 'PARTIAL', 'UNKNOWN'], ['recon.coverage']);
  assertCoverage('bridge status', ['VERIFIED', 'UNVERIFIED'], ['recon.bridge']);
  const skips = unique([...backend(`${SERVICES}/ledgerCore.js`).matchAll(/skip\('(\w+)'\)/g)].map(m => m[1]));
  assert.ok(skips.length >= 6);
  assertCoverage('ledger skip reason', skips, ['ledger.skip']);
  assertCoverage('ledger candidate', ['READY', 'ALREADY_POSTED', 'SKIPPED'], ['ledger.candidate']);
  const accountTypes = unique([...backend('prisma/finance-center-guards.sql').matchAll(/'(ASSET|LIABILITY|EQUITY|REVENUE|EXPENSE)'/g)].map(m => m[1]));
  assertCoverage('account type', accountTypes, ['ledger.accountType']);
  assertCoverage('account side', ['DEBIT', 'CREDIT'], ['ledger.side']);
  assertCoverage('journal purpose', ['TOPUP_RECEIPT', 'REVERSAL'], ['ledger.purposeName']);
  const reportKinds = [...backend(`${SERVICES}/reportsService.js`).match(/const REPORTS = Object\.freeze\(\{([\s\S]*?)\n\}\);/)[1].matchAll(/^\s{2}'?([\w-]+)'?:/gm)].map(m => m[1]);
  assert.equal(reportKinds.length, 8);
  for (const locale of ['en', 'id']) for (const kind of reportKinds) {
    assert.equal(typeof lookup(locale, `reports.kind.${kind}.title`), 'string', `${locale}: reports.kind.${kind}.title`);
    assert.equal(typeof lookup(locale, `reports.kind.${kind}.description`), 'string', `${locale}: reports.kind.${kind}.description`);
  }
});

test('every overview gap code and component the backend can emit (including the attested/reconciliation cards) has a message', () => {
  const overview = backend('src/services/financeCenterOverview.js');
  assertCoverage('overview gap', snake(overview), ['gaps']);
  const parts = unique([...overview.matchAll(/\bkey: '(\w+)'/g)].map(m => m[1]));
  assertCoverage('overview component', parts, ['components']);
});

test('provider balances from the API: every pull status and deposit source has a message; pulling needs the attest permission', () => {
  const tab = tabSources['ProviderPayablesTab.js'];
  const svc = backend(`${SERVICES}/providerBalances.js`);
  const statuses = [...new Set([...svc.matchAll(/status: '([A-Z_]+)'/g)].map(m => m[1]))];
  assert.deepEqual(statuses.sort(), ['FAILED', 'INCOMPLETE', 'NOT_CONFIGURED', 'SAVED']);
  assertCoverage('pull status', statuses, ['providers.balances.status']);
  assertCoverage('deposit source', ['API', 'MANUAL'], ['providers.depositSource']);
  assertCoverage('balances text', ['title', 'hint', 'pull', 'pulling', 'empty', 'manualOnly', 'pendingVsEstimate', 'expired'], ['providers.balances']);
  // a pull past its validity is marked, and the texts that described typed-only balances now say "or pulled"
  assert.match(tab, /b\.expired/);
  for (const [locale, all] of Object.entries(messages)) {
    const fc = all.financeCenter;
    assert.match(fc.providers.notice, /API/, `${locale}: providers.notice`);
    assert.match(fc.gaps.deposit_missing, /API/, `${locale}: gaps.deposit_missing`);
    assert.match(fc.gaps.outflow_after_balance, /API/, `${locale}: gaps.outflow_after_balance`);
    assert.match(fc.freeFunds.stepsHint, /API|provider/i, `${locale}: freeFunds.stepsHint`);
  }
  assertCoverage('balances column', ['provider', 'credit', 'owed', 'pending', 'fetchedAt'], ['providers.balances.col']);
  assert.match(tab, /provider-balances\/pull/);
  assert.match(tab, /provider-balances`/);
  assert.match(tab, /canAttest && /);
  assert.match(tab, /depositSource/);
  assert.match(tab, /providerPendingNative/);
});

test('provider payables tab: every provider, kind, model, status and match status has a message; tables scroll; status is text plus icon', () => {
  const tab = tabSources['ProviderPayablesTab.js'];
  const charges = backend(`${SERVICES}/providerCharges.js`);
  const list = name => [...charges.match(new RegExp(`const ${name} = Object\\.freeze\\(\\[([^\\]]*)\\]\\)`))[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  const models = unique([...backend(`${SERVICES}/providerPayables/index.js`).match(/const MODELS = Object\.freeze\(\{([\s\S]*?)\}\);/)[1].matchAll(/'([A-Z_]+)'/g)].map(m => m[1]));
  const matchStatuses = unique([...backend(`${SERVICES}/providerPayables/match.js`).matchAll(/'(MATCHED|DIFFERENT|WAITING|LATE)'/g)].map(m => m[1]));
  assert.equal(list('PROVIDERS').length, 8);
  assert.equal(models.length, 7);
  assert.equal(matchStatuses.length, 4);
  assertCoverage('provider', list('PROVIDERS'), ['providers.name']);
  assertCoverage('charge kind', list('KINDS'), ['providers.kind']);
  assertCoverage('payment model', models, ['providers.model']);
  assertCoverage('row status', ['VERIFIED', 'PARTIAL'], ['providers.rowStatus']);
  assertCoverage('match status', matchStatuses, ['providers.matchStatus']);
  assertCoverage('charge status', ['ENTERED', 'VERIFIED', 'REJECTED'], ['safe.attStatus']);
  // tables go through the shared horizontally scrolling wrapper, never a bare <table>
  assert.match(tab, /<Table /);
  assert.doesNotMatch(tab, /<table/);
  // a match status is never colour alone: each one has its own icon next to the text
  for (const status of matchStatuses) assert.match(tab, new RegExp(`${status}: \\w+`), `icon for ${status}`);
  assert.match(tab, /from 'lucide-react'/);
  // verify/reject only for another admin, and only with the attest permission
  assert.match(tab, /capabilities\.can\.attest/);
  assert.match(tab, /enteredBy === me/);
});

test('free funds box: every status, step, step state and v2 reason has a message; amounts only formatted; recording needs the attest permission', () => {
  const box = tabSources['FreeFundsBox.js'];
  assert.ok(box, 'FreeFundsBox.js');
  const prep = backend(`${SERVICES}/withdrawalPreparation.js`);
  const stepKeys = [...prep.matchAll(/\{ key: '(\w+)', state:/g)].map(m => m[1]);
  assert.equal(stepKeys.length, 9);
  assertCoverage('preparation step', stepKeys, ['freeFunds.step']);
  assertCoverage('step state', ['DONE', 'TODO', 'WAITING', 'EXPIRED', 'BLOCKED'], ['freeFunds.stepState']);
  assertCoverage('free funds status', ['VERIFIED', 'USED', 'BLOCKED'], ['freeFunds.status']);
  assertCoverage('calculation status', ['VERIFIED', 'USED', 'BLOCKED'], ['safe.status']);
  assertCoverage('v2 reason', snake(backend(`${SERVICES}/safeWithdrawal.js`)), ['gaps']);
  assertCoverage('breakdown line', ['GATEWAY_AVAILABLE_BALANCE', 'bank', 'customerWallets', 'sellerPayable', 'refundDispute', 'supplierPayable', 'TAX_RESERVE', 'GATEWAY_WITHDRAWAL_FEE', 'RESERVE_REQUIRED', 'RESERVE_FUNDED_ELSEWHERE', 'reserveNeedingFunds'], ['freeFunds.line']);
  assert.match(box, /<Money /);
  assert.match(box, /capabilities\?\.can\?\.attest/);
  assert.match(tabSources['FinanceCenterHome.js'], /<FreeFundsBox /);
  // recording a withdrawal refreshes the cards below too, so the page never shows two different answers
  assert.match(tabSources['FinanceCenterHome.js'], /<FreeFundsBox [^>]*onChanged=/);
  assert.match(tabSources['FinanceCenterHome.js'], /<FinanceCenterPanel key=/);
  assert.match(box, /onChanged\(\)/);
  // the breakdown shows the API's group subtotals (no arithmetic here), the fee on its own, reference-only reserve lines
  assert.match(box, /breakdown\.subtotals/);
  assert.match(box, /breakdown\.fee/);
  assert.match(box, /counted/);
  assertCoverage('breakdown group', ['cash', 'protected', 'obligations', 'reserve', 'fee'], ['freeFunds.group']);
  assertCoverage('free funds text', ['subtotal', 'forReference', 'expired', 'usedExceeds'], ['freeFunds']);
  // an expired figure is not shown as current; while permissions load nothing says "no permission"
  assert.match(box, /useNow\(\)/);
  assert.match(box, /validUntil\)\.getTime\(\) <= now/);
  assert.match(box, /capabilities === undefined|!capabilities/);
  assert.match(box, /exceedsFreeFunds/);
  // the free-funds card names inputs without a card of their own through safe.input
  const others = [...backend('src/services/financeCenterOverview.js').match(/const SAFE_WITHDRAWAL_OTHER_BLOCKERS = Object\.freeze\(\[([^\]]*)\]\)/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  assertCoverage('free funds blocker', others, ['safe.input']);
  assert.match(panel, /safe\.input\./);
  // every amount form lets the admin say how the number is written (1234.56 or 1.234,56) and sends it
  for (const file of ['FreeFundsBox.js', 'SafeWithdrawalTab.js', 'ProviderPayablesTab.js']) {
    assert.match(tabSources[file], /<NumberFormatField /, `${file}: number format field`);
    assert.match(tabSources[file], /locale: form\.locale/, `${file}: sends the locale`);
  }
  assertCoverage('number format', ['label', 'plain', 'id'], ['common.numberFormat']);
  // provider accounts are shown and offered by their label, the internal id only as a detail
  assert.match(tabSources['ProviderPayablesTab.js'], /accountLabel/);
  assertCoverage('payables total reason', ['charges_truncated'], ['gaps']);
  // the bank account field only for BANK_BALANCE, and retired kinds are never offered
  assert.match(tabSources['SafeWithdrawalTab.js'], /BANK_ACCOUNT_CLOSED/);
  assert.match(tabSources['SafeWithdrawalTab.js'], /BANK_BALANCE/);
  assert.match(tabSources['SafeWithdrawalTab.js'], /retired/);
});

test('fund origin tab: every purpose, split part, view, grouping, note and check status has a message; tables scroll; export is the audited report', () => {
  const tab = tabSources['FundOriginTab.js'];
  const listOf = (rel, name) => [...backend(`${SERVICES}/fundOrigin/${rel}`).match(new RegExp(`const ${name} = Object\\.freeze\\(\\[([^\\]]*)\\]\\)`))[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  assertCoverage('purpose', [...listOf('split.js', 'PURPOSES'), 'UNKNOWN_ORIGIN'], ['origin.purpose']);
  assertCoverage('split part', listOf('split.js', 'SPLIT_KEYS'), ['origin.split']);
  assertCoverage('view', listOf('index.js', 'VIEWS'), ['origin.view']);
  assertCoverage('grouping', listOf('summary.js', 'GROUP_BY'), ['origin.groupBy']);
  assertCoverage('note', [...listOf('index.js', 'NOTE_ORDER'), 'no_new_cash'], ['origin.note']);
  assertCoverage('check status', ['MATCHED', 'DIFFERENT', 'NO_RUN'], ['origin.checkStatus']);
  // the settlement state of an iPaymu record (gateway_movement_versions.settlement) and the top-up line get labels, never raw codes
  assertCoverage('settlement', ['PENDING', 'SETTLED', 'UNKNOWN'], ['origin.settlement']);
  assertCoverage('line', ['WALLET_TOPUP'], ['origin.line']);
  assert.match(tab, /useLabel\('origin\.settlement'\)/);
  // a period longer than a run can cover gets its own hint instead of "run exactly this period"
  assert.match(tab, /window_too_long/);
  assert.match(tab, /<Table /);
  assert.doesNotMatch(tab, /<table/);
  assert.match(tab, /<Money /);
  assert.match(tab, /reports\/fund-origin/);
  for (const status of ['MATCHED', 'DIFFERENT', 'NO_RUN']) assert.match(tab, new RegExp(`${status}: \\w+`), `icon for ${status}`);
});

test('the explorer asks for the transaction view only when the account may read transactions', () => {
  const explorer = tabSources['ExplorerTab.js'];
  assert.match(explorer, /capabilities\.can\.explore/);
  assert.match(explorer, /disabled=\{!canExplore\}/);
});

test('a resource never hands the caller the response of a different path (switching view/filter/page must not render stale rows with the wrong shape)', () => {
  const shared = read('src/app/components/financeCenter/shared.js');
  const body = shared.slice(shared.indexOf('export function useResource'), shared.indexOf('export function useAction'));
  // Every settled state is stamped with the path it belongs to, and the returned data/error/loading are masked when it is not the current path.
  assert.match(body, /setState\(\{ path, data, loading: false, error: null \}\)/);
  assert.match(body, /setState\(\{ path, data: null, loading: false, error \}\)/);
  assert.match(body, /const current = state\.path === path;/);
  assert.match(body, /data: current \? state\.data : null/);
  assert.match(body, /error: current \? state\.error : null/);
  // The old behaviour (keep the previous state's data while the next path loads) must not come back.
  assert.doesNotMatch(body, /setState\(prev => \(\{ \.\.\.prev, loading: true, error: null \}\)\);[\s\S]*return \{ \.\.\.state,/);
});

test('a session without 2FA proof gets its own message in both languages, not the generic error', () => {
  const shared = read('src/app/components/financeCenter/shared.js');
  assert.match(shared, /error\?\.code === 'FINANCE_MFA_REQUIRED'/);
  assert.match(shared, /t\('common\.mfaRequired'\)/);
  for (const lang of ['en', 'id']) {
    const text = messages[lang].financeCenter.common.mfaRequired;
    assert.equal(typeof text, 'string', lang);
    assert.ok(text.trim().length > 20, `${lang} message is a real sentence`);
  }
});

test('the overview tab (the landing tab) tells a session without 2FA proof to sign in again, not "could not be loaded"', () => {
  assert.match(panel, /error\?\.code === 'FINANCE_MFA_REQUIRED'/);
  assert.match(panel, /t\('common\.mfaRequired'\)/);
});

test('the switched-off page names the one switch that turns the Finance Center on', () => {
  for (const lang of ['en', 'id']) {
    const body = messages[lang].financeCenter.disabled.body;
    assert.match(body, /FINANCE_CENTER_ENABLED/, lang);
    assert.doesNotMatch(body, /FINANCE_RECONCILIATION_ENABLED/, lang);
  }
});

/** Pull `const COUNT_MESSAGES = {...};` and `function countLines(counts, t)` out of FinanceCenterPanel.js and run them. */
function countLinesFn() {
  const map = panel.match(/const COUNT_MESSAGES = (\{[\s\S]*?\});/);
  const fn = panel.match(/function countLines\(counts, t\) \{[\s\S]*?\n\}\n/);
  assert.ok(map && fn, 'could not find COUNT_MESSAGES / countLines in FinanceCenterPanel.js');
  return new Function(`const COUNT_MESSAGES = ${map[1]};\n${fn[0]}\nreturn countLines;`)();
}

test('card counts render one line per known count key with its own message, never "NaN"', () => {
  const lines = countLinesFn();
  const t = (key, values) => `${key}:${values.count}`;
  assert.deepEqual(lines({ unknownPending: 2, unclassifiedOrderDebits: 0 }, t).map(l => l.text), ['unknownPendingRows:2']);
  assert.deepEqual(lines({ openDisputes: 1, withUnknownAmount: 0, pendingCancelRequests: 2 }, t).map(l => l.text), ['openDisputes:1', 'pendingCancelRequests:2']);
  assert.deepEqual(lines({ openDisputes: 0, withUnknownAmount: 0, pendingCancelRequests: 0 }, t).map(l => l.text), ['openDisputes:0']);
  assert.deepEqual(lines({ VERIFIED: 5, MISMATCH: 1 }, t), [], 'reconciliation status counts are not dispute counts');
  assert.deepEqual(lines(null, t), []);
  for (const lang of ['en', 'id']) {
    for (const key of ['openDisputes', 'disputesWithoutAmount', 'pendingCancelRequests', 'unknownPendingRows', 'unclassifiedOrderDebits']) {
      assert.match(messages[lang].financeCenter[key], /#/, `${lang}: ${key} is a count message`);
    }
  }
});

test('the 2FA message also tells an admin whose account has no 2FA yet what to do', () => {
  assert.match(messages.en.financeCenter.common.mfaRequired, /turn (it|2FA) on/i);
  assert.match(messages.id.financeCenter.common.mfaRequired, /aktifkan/i);
});
