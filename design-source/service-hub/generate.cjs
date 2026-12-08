// Original repository layout, with public catalog data and admin-owned selection.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ts = require('../../node_modules/typescript'), postcss = require('../../node_modules/postcss');
const base = __dirname, tools = process.env.NODEKPT_HERO_CSS_TOOLS;
if (!tools) throw Error('Set NODEKPT_HERO_CSS_TOOLS to the isolated Tailwind 4.3.3 installation');
const output = path.resolve(base, '../../src/app/components/design/repository/service-hub');
fs.mkdirSync(output, { recursive: true });
const blobs = JSON.parse(fs.readFileSync(path.join(base, 'source-blobs.json')));
for (const [name, sha] of Object.entries(blobs)) {
  const bytes = fs.readFileSync(path.join(base, name));
  if (crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') !== sha) throw Error('Repository source changed: ' + name);
}
let source = fs.readFileSync(path.join(base, 'ServiceHubShowcase.tsx'), 'utf8');
source = source.replace('const FOUR_PILLARS = [', 'const PILLAR_DESIGNS = [');
source = source.slice(0, source.indexOf('// Bottom Deals Strip items')) + source.slice(source.indexOf('// Custom 3D-style SVG'));
source = source.replace('  onQuickSearch,\n}) => {', '  onQuickSearch, activeModel, pillarsData, dealsData, feedData, estimatePrice, onNavigate, onSelectProduct, onFindConfiguration,\n}) => {');
source = source.replace("  const [activeModel, setActiveModel] = useState<ServiceHubModelId>('cyber_tiger_speed_25d');", '  const FOUR_PILLARS = PILLAR_DESIGNS.map(p => ({ ...p, ...pillarsData[p.id] }));\n  const MINI_DEAL_TICKER = dealsData;');
let a = source.indexOf('  const [liveFeedItems'), b = source.indexOf('  // State for Model 4', a);
source = source.slice(0, a) + '  const [feedOffset, setFeedOffset] = useState(0);\n  const offset = feedData.length ? feedOffset % feedData.length : 0;\n  const liveFeedItems = [...feedData.slice(offset), ...feedData.slice(0, offset)].slice(0, 4);\n\n' + source.slice(b);
a = source.indexOf('  const triggerSimulatedNotification'); b = source.indexOf('  // Shared surface classes', a);
source = source.slice(0, a) + `  const triggerSimulatedNotification = () => setFeedOffset(i => i + 1);
  const getSimulatedPrice = () => estimatePrice(simCategory, simCpuCores, simRamGb, simBilling);
  const scrollToCatalogWithFilter = cat => onSelectCategory(cat);
\n` + source.slice(b);
source = source.replaceAll('scrollToCatalogWithFilter(deal.category)', 'onSelectProduct(deal.href)');
source = source.replace("scrollToCatalogWithFilter(simCategory === 'dedicated' ? 'baremetal' : simCategory)", 'onFindConfiguration(simCategory, simCpuCores, simRamGb, simBilling)');
source = source.replace("(d) => ledgerFilter === 'all' || d.category === ledgerFilter", "(d) => ledgerFilter === 'all' || d.category === ledgerFilter || (ledgerFilter === 'baremetal' && d.category === 'dedicated')");
const replacements = {
  '// SIMULATOR SPESIFIKASI & HARGA REAL-TIME': '// PENCARIAN KONFIGURASI KATALOG',
  'Tampilkan Server Sesuai Simulasi': 'Lihat penawaran di katalog',
  'ESTIMASI KONFIGURASI LIVE': 'ESTIMASI DARI KATALOG',
  'SLA 99.98%': 'Simulasi',
  '✓ Termasuk IP Publik Dedicated & Proteksi Anti-DDoS': 'Detail layanan mengikuti paket yang dipilih.',
  'Estimasi Disk NVMe:': 'Ilustrasi kapasitas disk:',
  'Throughput IOPS:': 'Ilustrasi IOPS:',
  'Live Notifikasi Order & Seller': 'Penawaran Layanan & Seller',
  'Aktivitas penyewaan & stok masuk secara real-time': 'Ketersediaan dari katalog publik NodeKPT',
  '+ Simulasi Notif': 'Penawaran lainnya',
  'Total 1.420+ transaksi minggu ini': 'Penawaran dari katalog publik',
  '100% Otomatis': 'Lihat detail layanan',
  'Bandingkan skema sewa per jam (Rp 3rb/jam), bulanan (Rp 50rb/bln), maupun sekali bayar.': 'Bandingkan harga per jam, bulanan, maupun sekali bayar sesuai katalog.',
  'Semua (6)': 'Semua',
  'PALING POPULER • AKTIF OTOMATIS': 'CLOUD VPS & RDP',
  'Lihat 140+ Paket': 'Lihat katalog',
  '🇮🇩 ID • 🇸🇬 SG • 🇺🇸 US • 🇩🇪 DE': 'Lokasi mengikuti paket',
  'Rp 50rb/bln': "{FOUR_PILLARS[0].priceMain}{FOUR_PILLARS[0].priceUnit}",
  'Rp 600rb/bln': "{FOUR_PILLARS[1].priceMain}{FOUR_PILLARS[1].priceUnit}",
  'Rp 3rb/jam': "{FOUR_PILLARS[1].hourlyPrice}",
  'Rp 5rb': "{FOUR_PILLARS[3].priceMain}{FOUR_PILLARS[3].priceUnit}",
  ' · 10 IP mulai <strong>Rp 9rb</strong>': '',
  'Server virtual NVMe Gen4 dengan akses root penuh & Windows Administrator. Mulai': 'Temukan konfigurasi server virtual sesuai kebutuhan. Mulai',
  'SEKALI BAYAR • CLEAN IP': 'LAYANAN PROXY',
  'Sewakan mesin Dedicated atau IP Pool Anda ke ribuan pengguna aktif dengan sistem billing otomatis per jam/bulan.': 'Daftarkan toko dan tawarkan layanan server Anda melalui NodeKPT.',
  '● RUNNING': '● SIMULASI',
  'IP publik': 'IP contoh',
  '✓ Sinyal ACPI Reboot dikirim ke instance (Selesai dalam 8 detik)...': '✓ Simulasi restart sedang ditampilkan.',
  'Pilih OS Baru untuk Reinstall Otomatis:': 'Pilih OS untuk simulasi:',
  'Aktif otomatis': 'Pilihan layanan',
  'Support 24/7': 'Pusat bantuan',
};
for (const [from, to] of Object.entries(replacements)) source = source.replaceAll(from, to);
const f = ts.factory;
const event = f.createIdentifier('event');
const field = key => f.createPropertyAccessExpression(event, key);
const call = (receiver, method) => f.createExpressionStatement(f.createCallExpression(f.createPropertyAccessExpression(receiver, method), undefined, []));
const keyboard = f.createArrowFunction(undefined, undefined, [f.createParameterDeclaration(undefined, undefined, 'event')], undefined, f.createToken(ts.SyntaxKind.EqualsGreaterThanToken), f.createBlock([
  f.createIfStatement(f.createBinaryExpression(f.createBinaryExpression(field('target'), ts.SyntaxKind.EqualsEqualsEqualsToken, field('currentTarget')), ts.SyntaxKind.AmpersandAmpersandToken, f.createBinaryExpression(field('key'), ts.SyntaxKind.EqualsEqualsEqualsToken, f.createStringLiteral('Enter'))), f.createBlock([call(event, 'preventDefault'), call(field('currentTarget'), 'click')], true)),
], true));
function integrate(context) {
  const f = context.factory;
  let removed = 0;
  function visit(node) {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'div' && node.getText().includes('SERVICE_HUB_MODELS.map') && node.openingElement.attributes.getText().includes('p-4 sm:p-5 rounded-3xl')) { removed++; return undefined; }
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'button' && node.getText().includes('Daftar Jadi Seller')) {
      const attrs = node.openingElement.attributes.properties.map(p => p.name?.text === 'onClick' ? f.createJsxAttribute(f.createIdentifier('onClick'), f.createJsxExpression(undefined, f.createArrowFunction(undefined, undefined, [], undefined, f.createToken(ts.SyntaxKind.EqualsGreaterThanToken), f.createCallExpression(f.createIdentifier('onNavigate'), undefined, [f.createStringLiteral('/buyer/become-seller')])))) : p);
      node = f.updateJsxElement(node, f.updateJsxOpeningElement(node.openingElement, node.openingElement.tagName, node.openingElement.typeArguments, f.createJsxAttributes(attrs)), node.children, node.closingElement);
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'setActiveModel') {
      const route = node.arguments[0]?.text === 'bento_marketplace' ? '/buyer/become-seller' : '/docs/buyer';
      return f.createCallExpression(f.createIdentifier('onNavigate'), undefined, [f.createStringLiteral(route)]);
    }
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'input') {
      const cpu = node.attributes.getText().includes('setSimCpuCores');
      node = f.updateJsxSelfClosingElement(node, node.tagName, node.typeArguments, f.createJsxAttributes([...node.attributes.properties, f.createJsxAttribute(f.createIdentifier('aria-label'), f.createStringLiteral(cpu ? 'Prosesor (vCPU)' : 'Memori (GB)'))]));
    }
    if (ts.isJsxOpeningElement(node)) {
      const click = node.attributes.properties.find(p => p.name?.text === 'onClick');
      const estimate = node.parent?.children?.some(c => ts.isJsxExpression(c) && c.expression?.getText() === 'getSimulatedPrice()');
      const attrs = [...node.attributes.properties];
      if (estimate) attrs.push(f.createJsxAttribute(f.createIdentifier('data-service-hub-estimate'), undefined));
      if (node.tagName.getText() === 'div' && click) {
        attrs.push(f.createJsxAttribute(f.createIdentifier('role'), f.createStringLiteral('link')), f.createJsxAttribute(f.createIdentifier('tabIndex'), f.createJsxExpression(undefined, f.createNumericLiteral(0))), f.createJsxAttribute(f.createIdentifier('onKeyDown'), f.createJsxExpression(undefined, keyboard)));
        const text = click.getText();
        const item = text.includes('deal.href') ? 'deal' : text.includes('pillar.filterKey') ? 'pillar' : text.includes('p.filterKey') ? 'p' : null;
        if (item) attrs.push(f.createJsxAttribute(f.createIdentifier('data-service-hub-destination'), f.createJsxExpression(undefined, f.createPropertyAccessExpression(f.createIdentifier(item), 'href'))));
      }
      node = f.updateJsxOpeningElement(node, node.tagName, node.typeArguments, f.createJsxAttributes(attrs));
    }
    return ts.visitEachChild(node, visit, context);
  }
  return file => { const result = ts.visitNode(file, visit); if (removed !== 1) throw Error('Repository model selector boundary changed: ' + removed); return result; };
}
fs.writeFileSync(path.join(output, 'ServiceHubShowcase.js'), "'use client';\n/* eslint-disable -- Generated repository layout with production catalog bindings. */\n" + ts.transpileModule(source, { fileName: 'ServiceHubShowcase.tsx', compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve }, transformers: { before: [integrate] } }).outputText);
const entry = path.join(tools, 'service-hub-entry.css'), compiled = path.join(tools, 'service-hub-compiled.css');
const tiger = require('./adaptTiger.cjs')(fs.readFileSync(path.join(base, 'CyberTigerSpeedNav.tsx'), 'utf8'));
fs.writeFileSync(path.join(output, 'CyberTigerSpeedNav.js'), "'use client';\n/* eslint-disable -- Generated from pinned repository TSX with accessible catalog navigation. */\n" + ts.transpileModule(tiger, { fileName: 'CyberTigerSpeedNav.tsx', compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve } }).outputText);
fs.writeFileSync(entry, fs.readFileSync(path.join(base, 'index.css'), 'utf8').replace('@import "tailwindcss";', `@import "${path.join(tools, 'node_modules/tailwindcss/index.css')}" source(none);\n@source "${base}/ServiceHubShowcase.tsx";\n@source "${output}/CyberTigerSpeedNav.js";`));
execFileSync(path.join(tools, 'node_modules/.bin/tailwindcss'), ['-i', entry, '-o', compiled], { stdio: 'inherit' });
const css = postcss.parse(fs.readFileSync(compiled, 'utf8'));
css.walkAtRules('layer', rule => { if (rule.nodes) rule.replaceWith(...rule.nodes); else rule.remove(); });
const scope = '.nodekpt-repository-service-hub.nodekpt-repository-service-hub';
css.walkRules(rule => {
  let parent = rule.parent;
  while (parent) { if (parent.type === 'rule' || (parent.type === 'atrule' && /keyframes$/.test(parent.name))) return; parent = parent.parent; }
  rule.selector = postcss.list.comma(rule.selector).map(s => /^(:root|:host|html|body)(?=[\s.:#[]|$)/.test(s) ? s.replace(/^(:root|:host|html|body)/, scope) : `${scope} ${s}`).join(',\n');
});
// Explicit Studio themes take precedence over the visitor's operating system.
css.walkAtRules('media', rule => {
  if (rule.params !== '(prefers-color-scheme: dark)') return;
  rule.walkRules(inner => { inner.selector = inner.selector.replaceAll(scope, scope + '[data-service-hub-theme="dark"]'); });
  rule.replaceWith(...rule.nodes);
});
const animations = [];
css.walkAtRules('keyframes', rule => { animations.push(rule.params); rule.params = 'repo-service-hub-' + rule.params; });
css.walkDecls(decl => { if (/animation/.test(decl.prop) || decl.prop.startsWith('--animate-')) for (const name of animations) decl.value = decl.value.replace(new RegExp(`(?<![\\w-])${name}(?![\\w-])`, 'g'), 'repo-service-hub-' + name); });
fs.writeFileSync(path.join(output, 'repository-service-hub.css'), css.toString().replaceAll('--tw-', '--repo-service-hub-tw-') + `\n${scope} {font-family:var(--font-display),'Plus Jakarta Sans',system-ui,sans-serif;font-size:16px;line-height:1.5;min-width:0;}\n`);
fs.writeFileSync(path.join(base, 'provenance.json'), JSON.stringify({ repository: 'rochmatt/nodekpt-test-desain', commit: '7a81e59b3a5c22a69f0c8576db9ebc2e07508132', sourceBlobs: blobs, tailwind: '4.3.3', adaptations: ['Nine layouts controlled by the existing admin draft, preview and publish workflow', 'Price, stock labels, product destinations, and availability feed use actual public catalog data', 'Calculator matches catalog configurations; console interactions remain explicitly local simulations', 'Animal showcase uses three scenes and five characters with localized visitor controls; demo telemetry and asset download gallery omitted', 'Animation pauses offscreen, in background tabs and on reduced-motion preference; decoded canvas frames draw once while paused', 'CSS, animation names and Tailwind properties scoped; navigable cards support Enter'] }, null, 2) + '\n');
