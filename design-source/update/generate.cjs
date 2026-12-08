// Rebuild isolated source-derived visual components. Original TSX stays untouched.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ts = require('../../node_modules/typescript'), postcss = require('../../node_modules/postcss');
const base = __dirname, tools = process.env.NODEKPT_HERO_CSS_TOOLS;
if (!tools || require(path.join(tools, 'node_modules/tailwindcss/package.json')).version !== '4.3.3') throw Error('Tailwind 4.3.3 tools required');
const out = path.resolve(base, '../../src/app/components/design/repository/update');
fs.mkdirSync(out, { recursive: true });
const manifest = JSON.parse(fs.readFileSync(path.join(base, 'provenance.json')));
for (const [file, hash] of Object.entries(manifest.sourceSha256)) {
  if (crypto.createHash('sha256').update(fs.readFileSync(path.join(base, file))).digest('hex') !== hash) throw Error('Source changed: ' + file);
}
function emit(name, code) {
  const result = ts.transpileModule(code, { fileName: name + '.tsx', compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve } });
  fs.writeFileSync(path.join(out, name + '.js'), "'use client';\n/* eslint-disable -- Generated from pinned repository TSX with catalog bindings. */\n" + result.outputText);
}
emit('HeroBottomDivider', fs.readFileSync(path.join(base, 'src/components/HeroBottomDivider.tsx'), 'utf8').replace(/isLightTheme \? '#f5f9fc' : '#0a1628'/, "'var(--ds-bg, #f5f9fc)'"));
let proxy = fs.readFileSync(path.join(base, 'src/components/cards/proxy/ProxyCards.tsx'), 'utf8');
// Technical claims in the demo are labels in production, never fabricated metrics.
proxy = proxy.replaceAll('Instant Auto-Code', '{pkg.deliveryMethod}').replaceAll('Klaim Voucher Instan', 'Lihat Paket')
  .replaceAll('AUTO_INSTANT', '{pkg.deliveryMethod}').replaceAll('NON_EXPIRING', '{pkg.validity}')
  .replaceAll("{pkg.validity.split(' ')[0]} Selamanya", '{pkg.validity}')
  .replaceAll("{pkg.protocol.split(' ')[0]} / SOCKS5", '{pkg.protocol}');
proxy = proxy.replace(/(?:Ping|Latency):?\s*\d+\s*ms/gi, 'Residential Proxy').replace(/Fraud Score:?\s*0%/gi, 'Info Paket');
proxy = proxy.replaceAll('Non-Expiring', '{pkg.validity}').replaceAll('SLA 99.9%', 'Info layanan')
  .replaceAll('&gt;_ GENERATE_SHARE_CODE', 'LIHAT PAKET').replaceAll('Kirim Kode Agen Sekarang', 'Lihat Paket');
proxy = proxy.replace(/const agentPersonas:[\s\S]*?const persona = agentPersonas\[pkg.id\] \|\| \{[\s\S]*?\n  \};/, "const persona = { name: pkg.providerName, avatar: '👾', quote: pkg.features[0] };");
emit('ProxyCards', proxy);
const entry = path.join(tools, 'update-entry.css'), compiled = path.join(tools, 'update-compiled.css');
const generated = path.resolve(base, '../../src/app/components/design');
const sources = [path.join(base, 'src/components/HeroBottomDivider.tsx'), path.join(base, 'src/components/cards/proxy/ProxyCards.tsx'), path.resolve(base, '../../src/app/lib/repositoryUpdate.js'), ...['RepositoryPromo.js', 'RepositorySections.js', 'RepositoryBelowCatalog.js', 'RepositoryFooter.js', 'RepositoryProxy.js'].map(name => path.join(generated, name))];
const originalCss = fs.readFileSync(path.join(base, '../index.css'), 'utf8');
fs.writeFileSync(entry, originalCss.replace('@import "tailwindcss";', `@import "${path.join(tools, 'node_modules/tailwindcss/index.css')}" source(none);\n` + sources.map(file => `@source "${file}";`).join('\n')));
execFileSync(path.join(tools, 'node_modules/.bin/tailwindcss'), ['-i', entry, '-o', compiled], { stdio: 'inherit' });
const css = postcss.parse(fs.readFileSync(compiled, 'utf8'));
css.walkAtRules('layer', rule => { if (rule.nodes) rule.replaceWith(...rule.nodes); else rule.remove(); });
const scope = '.nodekpt-repository-update.nodekpt-repository-update';
css.walkRules(rule => {
  let parent = rule.parent;
  while (parent) { if (parent.type === 'rule' || (parent.type === 'atrule' && /keyframes$/.test(parent.name))) return; parent = parent.parent; }
  rule.selector = postcss.list.comma(rule.selector).map(selector => /^(:root|:host|html|body)(?=[\s.:#[]|$)/.test(selector) ? selector.replace(/^(:root|:host|html|body)/, scope) : `${scope} ${selector}`).join(',\n');
});
css.walkAtRules('media', rule => {
  if (rule.params !== '(prefers-color-scheme: dark)') return;
  rule.walkRules(inner => { inner.selector = inner.selector.replaceAll(scope, scope + '[data-update-theme="dark"]'); });
  rule.replaceWith(...rule.nodes);
});
const animations = [];
css.walkAtRules('keyframes', rule => { animations.push(rule.params); rule.params = 'repo-update-' + rule.params; });
css.walkDecls(decl => { if (/animation/.test(decl.prop) || decl.prop.startsWith('--animate-')) for (const name of animations) decl.value = decl.value.replace(new RegExp(`(?<![\\w-])${name}(?![\\w-])`, 'g'), 'repo-update-' + name); });
fs.writeFileSync(path.join(out, 'repository-update.css'), css.toString().replaceAll('--tw-', '--repo-update-tw-') + `\n${scope}{font-family:var(--font-display),system-ui,sans-serif;font-size:16px;line-height:1.5;min-width:0;}\n`);
