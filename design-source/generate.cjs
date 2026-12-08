// Preserve the repository's hero content, omitting its design-review controls
// from the production component. The original TypeScript stays untouched.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const ts = require('../node_modules/typescript');
const postcss = require('../node_modules/postcss');
const base = __dirname;
const toolsDir = process.env.NODEKPT_HERO_CSS_TOOLS;
if (!toolsDir) throw new Error('Set NODEKPT_HERO_CSS_TOOLS to the isolated Tailwind 4.3.3 installation');
const output = path.resolve(base, '../src/app/components/design/repository');
fs.mkdirSync(output, { recursive: true });
function omitHeroDemoControls(context) {
  const removed = { switcher: 0, popupButtons: 0, popupTile: 0 };
  const visit = node => {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText();
      const classAttribute = node.openingElement.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText() === 'className');
      const classes = classAttribute?.initializer && ts.isStringLiteral(classAttribute.initializer) ? classAttribute.initializer.text : '';
      if (tag === 'div' && classes.includes('bg-[#061224]/80') && node.getText().includes('HERO_LEFT_MODELS.map')) {
        removed.switcher++; return undefined;
      }
      if (tag === 'div' && classes.includes('bg-[#07162c]/80') && node.getText().includes('8 Varian Popup & Anime')) {
        removed.popupTile++; return undefined;
      }
      if (tag === 'button' && node.openingElement.attributes.properties.some(p => ts.isJsxAttribute(p) && p.name.getText() === 'onClick' && p.initializer?.expression && ts.isIdentifier(p.initializer.expression) && p.initializer.expression.text === 'onOpenPopups')) {
        removed.popupButtons++; return undefined;
      }
    }
    // The Bento demo tile is omitted; its remaining service tile fills the row.
    if (ts.isJsxAttribute(node) && node.name.getText() === 'className' && node.initializer && ts.isStringLiteral(node.initializer) && node.initializer.text === 'grid sm:grid-cols-2 gap-3.5') {
      return context.factory.updateJsxAttribute(node, node.name, context.factory.createStringLiteral('grid gap-3.5'));
    }
    return ts.visitEachChild(node, visit, context);
  };
  return source => {
    const result = ts.visitNode(source, visit);
    if (removed.switcher !== 1 || removed.popupButtons !== 5 || removed.popupTile !== 1) throw new Error('Repository demo-control structure changed: ' + JSON.stringify(removed));
    return result;
  };
}
for (const name of ['HeroLeftContentShowcase', 'PopupShowcase']) {
  const source = fs.readFileSync(path.join(base, name + '.tsx'), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve, removeComments: false }, transformers: { before: name === 'HeroLeftContentShowcase' ? [omitHeroDemoControls] : [] } }).outputText;
  const notice = name === 'HeroLeftContentShowcase' ? 'Generated from the repository source; hero demo controls omitted for production.' : 'Generated verbatim from the repository TypeScript source.';
  fs.writeFileSync(path.join(output, name + '.js'), "'use client';\n/* eslint-disable -- " + notice + " */\n" + js);
}
const entry = path.join(toolsDir, 'hero-entry.css');
const compiled = path.join(toolsDir, 'hero-compiled.css');
const input = fs.readFileSync(path.join(base, 'index.css'), 'utf8').replace('@import "tailwindcss";', `@import "${path.join(toolsDir, 'node_modules/tailwindcss/index.css')}" source(none);\n@source "${base}/HeroLeftContentShowcase.tsx";\n@source "${base}/PopupShowcase.tsx";`);
fs.writeFileSync(entry, input);
execFileSync(path.join(toolsDir, 'node_modules/.bin/tailwindcss'), ['-i', entry, '-o', compiled], { stdio: 'inherit' });
const css = postcss.parse(fs.readFileSync(compiled, 'utf8'));
// CSS outside layers must retain priority over the existing site's typography.
css.walkAtRules('layer', rule => { if (rule.nodes) rule.replaceWith(...rule.nodes); else rule.remove(); });
const scope = '.nodekpt-repository-hero.nodekpt-repository-hero';
css.walkRules(rule => {
  let parent = rule.parent;
  while (parent) {
    if (parent.type === 'rule' || (parent.type === 'atrule' && /keyframes$/.test(parent.name))) return;
    parent = parent.parent;
  }
  rule.selector = postcss.list.comma(rule.selector).map(selector => {
    if (/^(:root|:host|html|body)(?=[\s.:#[]|$)/.test(selector)) return selector.replace(/^(:root|:host|html|body)/, scope);
    return `${scope} ${selector}`;
  }).join(',\n');
});
const animations = [];
css.walkAtRules('keyframes', rule => { animations.push(rule.params); rule.params = 'repo-hero-' + rule.params; });
css.walkDecls(decl => {
  if (/animation/.test(decl.prop) || decl.prop.startsWith('--animate-')) for (const name of animations) decl.value = decl.value.replace(new RegExp(`(?<![\\w-])${name}(?![\\w-])`, 'g'), 'repo-hero-' + name);
});
let text = css.toString().replaceAll('--tw-', '--repo-hero-tw-');
// Remove only typography inherited from the host hero. Repository utilities
// retain their original values and take precedence over this scoped reset.
text += `\n${scope} {font-family:var(--font-display),'Plus Jakarta Sans',system-ui,sans-serif;font-size:16px;line-height:1.5;min-width:0;}\n${scope} h1 {max-width:none;font-family:inherit;letter-spacing:normal;overflow-wrap:normal;text-wrap:wrap;}\n`;
fs.writeFileSync(path.join(output, 'repository-hero.css'), '/* Generated from the repository Tailwind 4.3.3 source; scoped to the imported components. */\n' + text);
const files = ['HeroLeftContentShowcase.tsx', 'PopupShowcase.tsx', 'index.css'];
const manifest = Object.fromEntries(files.map(name => [name, crypto.createHash('sha256').update(fs.readFileSync(path.join(base, name))).digest('hex')]));
fs.writeFileSync(path.join(base, 'provenance.json'), JSON.stringify({ repository: 'rochmatt/nodekpt-test-desain', heroBlob: 'a8f1d8137f9b463bdc968d67eb4546179fb11743', popupBlob: 'a2159617eeeb22bc66dee4a2ebef03bada68cf38', tailwind: '4.3.3', sourceSha256: manifest, adaptations: ['TypeScript types erased; repository hero content retained', 'Production hero omits the demo model switcher, popup buttons, and popup-studio Bento tile; model selection stays in admin', 'Tailwind CSS scoped and animation/property names isolated from host styles', 'Existing NodeKPT catalog connected through callback props'] }, null, 2));
