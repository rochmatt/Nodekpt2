// Original repository layouts; production data replaces demonstration claims.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ts = require('../../node_modules/typescript'), postcss = require('../../node_modules/postcss');
const base = __dirname, tools = process.env.NODEKPT_HERO_CSS_TOOLS;
if (!tools) throw Error('Set NODEKPT_HERO_CSS_TOOLS to the isolated Tailwind 4.3.3 installation');
if (require(path.join(tools, 'node_modules/tailwindcss/package.json')).version !== '4.3.3') throw Error('Tailwind 4.3.3 required');
const output = path.resolve(base, '../../src/app/components/design/repository/cards');
fs.mkdirSync(output, { recursive: true });
const sourceBlobs = JSON.parse(fs.readFileSync(path.join(base, 'source-blobs.json')));
for (const [name, sha] of Object.entries(sourceBlobs)) {
  const bytes = fs.readFileSync(path.join(base, name));
  if (crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') !== sha) throw Error('Repository source changed: ' + name);
}
const names = ['RyusanCard', 'ThumbnailTopBannerCard', 'ThumbnailBentoGridCard', 'ThumbnailCyberHudCard', 'ThumbnailCleanEnterpriseCard', 'ThumbnailGamingRdpCard', 'ThumbnailSplitCard', 'ThumbnailFloatingCard', 'ThumbnailEcommerceCard', 'Style1CyberSlate', 'Style2ImmersiveBackdrop', 'Style3EnterpriseSpec', 'Style4CompactMarketplace'];
const bindings = {};
function bindCatalog(context) {
  const f = context.factory;
  const field = name => f.createPropertyAccessExpression(f.createIdentifier('product'), name);
  const fallback = (name, value) => f.createBinaryExpression(field(name), ts.SyntaxKind.QuestionQuestionToken, value);
  const expression = value => f.createJsxExpression(undefined, value);
  const safeLabel = (name, defaultValue = '—') => fallback(name, f.createStringLiteral(defaultValue));
  const labels = {
    '4.9': ['ratingLabel'],
    'NodeKPT Official': ['sellerLabel'],
    'Guard SLA': ['slaLabel', 'Info layanan'],
    '99.98% SLA': ['slaLabel', 'Info layanan'],
    'SLA 99.98%': ['slaLabel', 'Info layanan'],
    'Instant Setup': ['deliveryLabel', 'Info layanan'],
    'Setup Instan': ['deliveryLabel', 'Info layanan'],
    'Instant Deploy &lt; 60 dtk': ['deliveryLabel', 'Info layanan'],
    'Fast Provisioning': ['deliveryLabel', 'Info layanan'],
    'Anti-DDoS Included': ['protectionLabel'],
    'Anti-DDoS Protection': ['protectionLabel'],
    'Anti-DDoS Shield': ['protectionLabel'],
    'TIER-3 DC': ['datacenterLabel'],
    'NVMe Gen4 7000 MB/s': ['storageLabel'],
    'Gratis': ['setupLabel', 'Info biaya setup'],
    'READY': ['statusLabel', 'Lihat detail'],
    'Tersedia': ['statusLabel', 'Lihat detail'],
    'RDP & Low Latency Node': ['categoryLabel'],
  };
  const factualHeaders = {
    'NVMe Disk': 'Disk', 'RAM & NVMe': 'RAM & Disk', 'NVMe Solid State': 'Penyimpanan',
    'GEN4 NVME': 'STORAGE', 'ECC MEMORY': 'MEMORY', 'NVMe Storage': 'Penyimpanan',
    'Real Foto': 'Gambar layanan', 'Terlaris': 'Promo',
  };
  const mark = name => { bindings[name] = (bindings[name] || 0) + 1; };
  function visit(node) {
    const original = node;
    if (ts.isJsxText(node)) {
      const label = node.text.trim();
      if (labels[label]) { mark(labels[label][0]); return expression(safeLabel(...labels[label])); }
      if (factualHeaders[label]) { mark('factualHeaders'); return f.createJsxText(factualHeaders[label]); }
      if (label === 'Hemat 20%') { mark('discountLabel'); return expression(f.createBinaryExpression(f.createStringLiteral('Hemat '), ts.SyntaxKind.PlusToken, safeLabel('discountLabel'))); }
      if (label === '-20%') { mark('annualDiscountLabel'); return expression(f.createConditionalExpression(field('hasYearlyPrice'), undefined, safeLabel('annualDiscountLabel'), undefined, f.createStringLiteral('—'))); }
      if (label === 'terjual · Instant Setup') { mark('deliveryLabel'); return expression(f.createBinaryExpression(f.createStringLiteral(' terjual · '), ts.SyntaxKind.PlusToken, safeLabel('deliveryLabel', 'Info layanan'))); }
      if (label === 'Bulanan') { mark('billingLabel'); return expression(safeLabel('billingLabel', 'Bulanan')); }
    }
    node = ts.visitEachChild(node, visit, context);
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      if (node.name.text === 'formattedPrice') { mark('displayPrice'); return f.updateVariableDeclaration(node, node.name, node.exclamationToken, node.type, fallback('displayPrice', node.initializer)); }
      if (node.name.text === 'stockRatio') { mark('stockRatio'); return f.updateVariableDeclaration(node, node.name, node.exclamationToken, node.type, fallback('stockRatio', f.createNumericLiteral(0))); }
    }
    if (ts.isConditionalExpression(original) && original.condition.getText() === 'product.pricing.isOneTime') { mark('periodLabel'); return safeLabel('periodLabel'); }
    if (ts.isConditionalExpression(original) && original.condition.getText() === 'product.stock > 0') { mark('stockLabel'); return safeLabel('stockLabel', 'Lihat detail'); }
    if (ts.isBinaryExpression(original) && ['product.specs.datacenter', 'product.specs.ddosProtection', 'product.badge'].includes(original.left.getText()) && original.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
      const name = { 'product.specs.datacenter': 'datacenterLabel', 'product.specs.ddosProtection': 'protectionLabel', 'product.badge': 'statusLabel' }[original.left.getText()];
      mark(name); return safeLabel(name, name === 'statusLabel' ? 'Lihat detail' : '—');
    }
    if (ts.isJsxElement(original)) {
      const stockChildren = original.children.some(child => ts.isJsxExpression(child) && child.expression?.getText() === 'product.stock');
      const stockLabel = original.children.some(child => ts.isJsxText(child) && /^(Sisa|Ready|Stok:|STOCK:)/.test(child.text.trim()));
      if (stockChildren && stockLabel) { mark('stockLabel'); return f.updateJsxElement(node, node.openingElement, [expression(safeLabel('stockLabel', 'Lihat detail'))], node.closingElement); }
    }
    if (ts.isJsxOpeningElement(node) && original.tagName.getText() === 'button') {
      const click = original.attributes.properties.find(prop => prop.name?.getText() === 'onClick')?.getText() || '';
      if (click.includes("setLocalPeriod('yearly')")) {
        mark('yearlyAvailability');
        return f.updateJsxOpeningElement(node, node.tagName, node.typeArguments, f.createJsxAttributes([
          ...node.attributes.properties,
          f.createJsxAttribute(f.createIdentifier('disabled'), expression(f.createPrefixUnaryExpression(ts.SyntaxKind.ExclamationToken, field('hasYearlyPrice')))),
          f.createJsxAttribute(f.createIdentifier('title'), f.createStringLiteral('Pilihan tahunan mengikuti ketersediaan produk.')),
        ]));
      }
    }
    if (ts.isJsxSelfClosingElement(node) && original.tagName.getText() === 'BadgeCheck') {
      mark('verified');
      const neutral = f.updateJsxSelfClosingElement(node, f.createIdentifier('Server'), node.typeArguments, node.attributes);
      return expression(f.createConditionalExpression(f.createBinaryExpression(field('verified'), ts.SyntaxKind.EqualsEqualsEqualsToken, f.createFalse()), undefined, neutral, undefined, node));
    }
    // Keep exact source structure and styling. Only catalog-derived content and
    // availability replace fixture assumptions; no copied-code demo is shipped.
    return node;
  }
  return source => ts.visitNode(source, visit);
}
for (const name of names) {
  let source = fs.readFileSync(path.join(base, name + '.tsx'), 'utf8');
  if (name === 'RyusanCard') source = require('../update/adaptRyusan.cjs')(source);
  const js = ts.transpileModule(source, {
    fileName: name + '.tsx',
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve },
    transformers: { before: [bindCatalog] },
  }).outputText;
  fs.writeFileSync(path.join(output, name + '.js'), "'use client';\n/* eslint-disable -- Generated original repository card with production catalog bindings. */\n" + js);
}
// RyusanPrice consumes the catalog display price and billing period directly.
if (bindings.displayPrice !== names.length - 1 || bindings.periodLabel !== names.length - 1 || bindings.yearlyAvailability !== 1) throw Error('Repository card binding boundaries changed: ' + JSON.stringify(bindings));
const entry = path.join(tools, 'cards-entry.css'), compiled = path.join(tools, 'cards-compiled.css');
fs.writeFileSync(entry, fs.readFileSync(path.join(base, 'index.css'), 'utf8').replace('@import "tailwindcss";', `@import "${path.join(tools, 'node_modules/tailwindcss/index.css')}" source(none);\n` + [...names, 'CardCustomizer'].map(name => `@source "${base}/${name}.tsx";`).join('\n')));
execFileSync(path.join(tools, 'node_modules/.bin/tailwindcss'), ['-i', entry, '-o', compiled], { stdio: 'inherit' });
const css = postcss.parse(fs.readFileSync(compiled, 'utf8'));
css.walkAtRules('layer', rule => { if (rule.nodes) rule.replaceWith(...rule.nodes); else rule.remove(); });
const scope = '.nodekpt-repository-cards.nodekpt-repository-cards';
css.walkRules(rule => {
  let parent = rule.parent;
  while (parent) { if (parent.type === 'rule' || (parent.type === 'atrule' && /keyframes$/.test(parent.name))) return; parent = parent.parent; }
  rule.selector = postcss.list.comma(rule.selector).map(selector => /^(:root|:host|html|body)(?=[\s.:#[]|$)/.test(selector) ? selector.replace(/^(:root|:host|html|body)/, scope) : `${scope} ${selector}`).join(',\n');
});
css.walkAtRules('media', rule => {
  if (rule.params !== '(prefers-color-scheme: dark)') return;
  rule.walkRules(inner => { inner.selector = inner.selector.replaceAll(scope, scope + '[data-repository-card-theme="dark"]'); });
  rule.replaceWith(...rule.nodes);
});
const animations = [];
css.walkAtRules('keyframes', rule => { animations.push(rule.params); rule.params = 'repo-cards-' + rule.params; });
css.walkDecls(decl => { if (/animation/.test(decl.prop) || decl.prop.startsWith('--animate-')) for (const name of animations) decl.value = decl.value.replace(new RegExp(`(?<![\\w-])${name}(?![\\w-])`, 'g'), 'repo-cards-' + name); });
fs.writeFileSync(path.join(output, 'repository-cards.css'), css.toString().replaceAll('--tw-', '--repo-cards-tw-') + `\n${scope} {font-family:var(--font-display),'Plus Jakarta Sans',system-ui,sans-serif;font-size:16px;line-height:1.5;min-width:0;}\n`);
fs.writeFileSync(path.join(base, 'provenance.json'), JSON.stringify({
  repository: 'rochmatt/nodekpt-test-desain', sourceBlobs, tailwind: '4.3.3', components: names, bindings,
  adaptations: [
    'TypeScript erased; repository card layouts retain their native themes and order-button variants',
    'Ryusan omits the product description and storage/network specification row and uses a responsive price footer with an unbroken amount and a separate original price',
    'Ryusan thumbnails share the configured frame ratio (standard landscape 16:10), contain the original image without cropping, and do not zoom on hover',
    'Source CardCustomizer controls and snippet exporter remain admin-only references; public cards use the original renderers',
    'Prices, periods, stock, reviews, seller identity, fulfillment, protection, storage and data-center labels bind to actual catalog data',
    'No assumed annual price or 20% annual discount; yearly control is unavailable when the catalog has no annual offer',
    'CSS selectors, Tailwind custom properties and animation names isolated; explicit card theme governs dark utilities',
  ],
}, null, 2) + '\n');
