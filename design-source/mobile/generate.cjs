// Original repository markup/classes; production data replaces demo-only claims.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ts = require('../../node_modules/typescript'), postcss = require('../../node_modules/postcss');
const base = __dirname, tools = process.env.NODEKPT_HERO_CSS_TOOLS;
if (!tools) throw Error('Set NODEKPT_HERO_CSS_TOOLS to the isolated Tailwind 4.3.3 installation');
const output = path.resolve(base, '../../src/app/components/design/repository/mobile');
fs.mkdirSync(output, { recursive: true });
const sources = JSON.parse(fs.readFileSync(path.join(base, 'source-blobs.json')));
for (const [name, sha] of Object.entries(sources)) {
  const content = fs.readFileSync(path.join(base, name));
  if (crypto.createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex') !== sha) throw Error('Repository source changed: ' + name);
}
const names = ['MobileTwoGridCards', 'MobileTapRowCard', 'MobileBentoCard', 'MobileSwipeCard', 'MobileQuickAddCard'];
function bindCatalog(context) {
  const f = context.factory;
  const field = name => f.createPropertyAccessExpression(f.createIdentifier('product'), name);
  const fallback = (name, value) => f.createBinaryExpression(field(name), ts.SyntaxKind.QuestionQuestionToken, value);
  const labels = { '4.9': 'ratingLabel', 'Instant &lt;45s': 'deliveryLabel', 'Aktivasi &lt;60 Detik': 'deliveryLabel', 'Anti-DDoS': 'protectionLabel', 'NodeKPT': 'sellerLabel', '-20%': 'discountLabel', '20%': 'discountLabel' };
  function visit(node) {
    if (ts.isJsxText(node) && labels[node.text.trim()]) return f.createJsxExpression(undefined, fallback(labels[node.text.trim()], f.createStringLiteral(node.text.trim().replace('&lt;', '<'))));
    const original = node;
    node = ts.visitEachChild(node, visit, context);
    if (ts.isVariableDeclaration(node) && node.name.getText() === 'formattedPrice') return f.updateVariableDeclaration(node, node.name, node.exclamationToken, node.type, fallback('displayPrice', node.initializer));
    if (ts.isConditionalExpression(node) && original.condition.getText() === 'product.pricing.isOneTime') return fallback('periodLabel', node);
    if (ts.isConditionalExpression(node) && original.condition.getText() === 'product.popular' && original.whenFalse.getText() === "'Ready'") return fallback('statusLabel', node);
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'BadgeCheck') {
      const neutral = f.updateJsxSelfClosingElement(node, f.createIdentifier('Server'), node.typeArguments, node.attributes);
      return f.createJsxExpression(undefined, f.createConditionalExpression(f.createBinaryExpression(field('verified'), ts.SyntaxKind.EqualsEqualsEqualsToken, f.createFalse()), undefined, neutral, undefined, node));
    }
    return node;
  }
  return source => ts.visitNode(source, visit);
}
for (const name of names) {
  const js = ts.transpileModule(fs.readFileSync(path.join(base, name + '.tsx'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve }, transformers: { before: [bindCatalog] } }).outputText;
  fs.writeFileSync(path.join(output, name + '.js'), "'use client';\n/* eslint-disable -- Generated repository mobile card; production catalog data bindings. */\n" + js);
}
// Extract the repository's pictured control panel, excluding the demo phone,
// code exporter and sample catalog. Parent draft state owns all interactions.
const simulator = fs.readFileSync(path.join(base, 'MobileSimulator.tsx'), 'utf8');
const header = simulator.slice(simulator.indexOf('      <div className={`p-6 md:p-8'), simulator.indexOf('      {/* Main Simulator Viewport */}')).trim();
const colors = simulator.slice(simulator.indexOf('  const surfaceCard ='), simulator.indexOf('  const getMobileTailwindCode'));
if (!header || !colors) throw Error('Mobile simulator panel boundaries changed');
const controlsSource = `
import React from 'react';
import { Grid, List, Sun, Moon, MousePointerClick } from 'lucide-react';
export function MobileSimulatorControls({ mobileStyle, setMobileStyle, effectiveLight, setThemeOverride, showOrderButton, onToggleOrderButton, disabled }) {
${colors}
return (${header});
}`;
function accessibleControls(context) {
  const f = context.factory;
  function visit(node) {
    node = ts.visitEachChild(node, visit, context);
    if (!ts.isJsxOpeningElement(node) || node.tagName.getText() !== 'button') return node;
    const classes = node.attributes.properties.find(p => p.name?.getText() === 'className')?.initializer?.expression;
    const condition = classes?.templateSpans?.find(span => ts.isConditionalExpression(span.expression))?.expression?.condition;
    if (!condition) throw Error('Repository button is missing its selected-state expression');
    return f.updateJsxOpeningElement(node, node.tagName, node.typeArguments, f.createJsxAttributes([
      ...node.attributes.properties,
      f.createJsxAttribute(f.createIdentifier('disabled'), f.createJsxExpression(undefined, f.createIdentifier('disabled'))),
      f.createJsxAttribute(f.createIdentifier('aria-pressed'), f.createJsxExpression(undefined, condition)),
    ]));
  }
  return source => ts.visitNode(source, visit);
}
fs.writeFileSync(path.join(output, 'MobileSimulatorControls.js'), "'use client';\n/* eslint-disable -- Generated from the original MobileSimulator intro panel. */\n" + ts.transpileModule(controlsSource, {
  fileName: 'MobileSimulatorControls.tsx',
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve },
  transformers: { before: [accessibleControls] },
}).outputText);
// Reuse the phone's real header and category strip, without simulated device chrome.
let storefront = simulator.slice(simulator.indexOf('              {/* Mobile App Header */}'), simulator.indexOf('              {/* Active Layout Banner indicator */}'));
storefront = storefront.replace(/\{\[\s*\{ id: 'all'[\s\S]*?\]\.map\(\(c\) => \(/, '{categories.map((c) => (');
storefront = storefront.replace("onClick={() => setMobileCategory(c.id)}", "onClick={() => setMobileCategory(c.id)} aria-pressed={mobileCategory === c.id}");
storefront = storefront.replaceAll("effectiveLight ? 'Tema Terang' : 'Tema Navy'", "effectiveLight ? labels.lightTheme : labels.darkTheme");
storefront = storefront.replaceAll("effectiveLight ? 'Terang' : 'Navy'", "effectiveLight ? labels.light : labels.dark");
storefront = storefront.replace('title="Ganti Mode Terang / Navy di Layar HP"', 'aria-label={labels.toggleTheme}');
if (!storefront.includes('categories.map')) throw Error('Mobile storefront category boundaries changed');
fs.writeFileSync(path.join(output, 'MobileStorefrontHeader.js'), "'use client';\n/* eslint-disable -- Generated from the original MobileSimulator phone header and categories. */\n" + ts.transpileModule(`
import React from 'react';
import { Sun, Moon } from 'lucide-react';
export function MobileStorefrontHeader({ effectiveLight, setThemeOverride, mobileCategory, setMobileCategory, categories, labels }) {
const mutedText = effectiveLight ? 'text-ryusan-gray' : 'text-slate-300';
return (<>${storefront}</>);
}`, { fileName: 'MobileStorefrontHeader.tsx', compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve } }).outputText);
const entry = path.join(tools, 'mobile-entry.css'), compiled = path.join(tools, 'mobile-compiled.css');
fs.writeFileSync(entry, fs.readFileSync(path.join(base, 'index.css'), 'utf8').replace('@import "tailwindcss";', `@import "${path.join(tools, 'node_modules/tailwindcss/index.css')}" source(none);\n` + [...names, 'MobileSimulator'].map(n => `@source "${base}/${n}.tsx";`).join('\n')));
execFileSync(path.join(tools, 'node_modules/.bin/tailwindcss'), ['-i', entry, '-o', compiled], { stdio: 'inherit' });
const css = postcss.parse(fs.readFileSync(compiled, 'utf8'));
css.walkAtRules('layer', rule => { if (rule.nodes) rule.replaceWith(...rule.nodes); else rule.remove(); });
const scope = '.nodekpt-repository-mobile.nodekpt-repository-mobile';
css.walkRules(rule => {
  let parent = rule.parent;
  while (parent) { if (parent.type === 'rule' || (parent.type === 'atrule' && /keyframes$/.test(parent.name))) return; parent = parent.parent; }
  rule.selector = postcss.list.comma(rule.selector).map(s => /^(:root|:host|html|body)(?=[\s.:#[]|$)/.test(s) ? s.replace(/^(:root|:host|html|body)/, scope) : `${scope} ${s}`).join(',\n');
});
const animations = [];
css.walkAtRules('keyframes', rule => { animations.push(rule.params); rule.params = 'repo-mobile-' + rule.params; });
css.walkDecls(decl => { if (/animation/.test(decl.prop) || decl.prop.startsWith('--animate-')) for (const name of animations) decl.value = decl.value.replace(new RegExp(`(?<![\\w-])${name}(?![\\w-])`, 'g'), 'repo-mobile-' + name); });
fs.writeFileSync(path.join(output, 'repository-mobile.css'), css.toString().replaceAll('--tw-', '--repo-mobile-tw-') + `\n${scope} {font-family:var(--font-display),'Plus Jakarta Sans',system-ui,sans-serif;font-size:16px;line-height:1.5;min-width:0;}\n`);
fs.writeFileSync(path.join(base, 'provenance.json'), JSON.stringify({ repository: 'rochmatt/nodekpt-test-desain', sourceBlobs: sources, tailwind: '4.3.3', adaptations: ['TypeScript erased; card markup, spacing, colors and original theme variants retained', 'Price/period, ratings, discount, fulfillment and seller demo labels bound to actual catalog data', 'CSS scoped and animation/property names isolated', 'Layout selection remains in admin; order callbacks open existing product destinations', 'Original phone header and category scroller extracted for the mobile storefront; categories bind to live catalog filters, theme toggles only the local mobile view; device chrome and layout demo labels excluded', 'Original MobileSimulator intro controls extracted with controlled draft state and accessible selected/disabled buttons; demo viewport and code exporter excluded'] }, null, 2));
