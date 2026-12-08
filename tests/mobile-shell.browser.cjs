const { chromium } = require('/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert = require('node:assert/strict'); const fs = require('node:fs');
const origin = process.argv[process.argv.indexOf('--base-url')+1] || 'http://127.0.0.1:3108';
const english=process.env.QA_LOCALE==='en';
const out = process.env.QA_REPORT || '../browser-results.json';
const report={checks:[],errors:[],requests:[],writes:[]};
function check(name,pass){assert.ok(pass,name);report.checks.push(name);console.log('PASS '+name);}
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});
try{const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
await context.addCookies([{name:'NEXT_LOCALE',value:process.env.QA_LOCALE||'id',url:origin}]);
await context.addInitScript(theme=>{localStorage.setItem('nodekpt:theme',theme);navigator.sendBeacon=()=>true;window.EventSource=class{close(){}addEventListener(){}removeEventListener(){}};},process.env.QA_THEME||'light');
await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),p=u.pathname;
if(/google-analytics|googletagmanager|accounts.google.com|cdn-cgi/.test(req.url())) return route.fulfill({status:204});
if(!p.startsWith('/api/'))return route.continue();
report.requests.push({path:p,method:req.method()});
const headers={'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,x-csrf-token'};
if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
if(p==='/api/auth/refresh')return route.fulfill({headers,json:{expiresAt:new Date(Date.now()+7200000).toISOString()}});
if(req.method()!=='GET'){report.writes.push(p);return route.fulfill({status:400,headers,json:{error:'Fixture blocked write'}});}
let data={items:[],orders:[],notifications:[],conversations:[],count:0,offers:[],facets:{},total:0,servers:[]};
if(p==='/api/auth/me')data={user:{id:'qa-buyer',name:'Test buyer',role:process.env.QA_ROLE||'BUYER',isVerified:true,profileCompletedAt:'2026-01-01'},permissions:[],csrfToken:'fixture',session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}};
else if(p==='/api/auth/profile/completion')data={complete:true,missing:[]};
else if(p.startsWith('/api/public/')){try{const res=await fetch('https://nodekpt.com'+p+u.search,{signal:AbortSignal.timeout(10000)});return route.fulfill({status:res.status,body:await res.text(),headers:{...headers,'content-type':'application/json'}});}catch{data={};}}
return route.fulfill({headers,json:data});});
const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));page.setDefaultTimeout(12000);
async function waitFocused(locator){await page.waitForFunction(e=>e===document.activeElement,await locator.elementHandle());}
await page.goto(origin+'/buyer',{waitUntil:'domcontentloaded'});
await page.getByRole('button', {name:/menu|Utama|Main/i}).first().waitFor();
const nav=page.locator('[data-mobile-navigation]');
await nav.waitFor();
await page.waitForFunction(()=>document.querySelector('[data-mobile-navigation]')?.dataset.sessionStatus==='authenticated');
check('Requested theme is active',await page.evaluate(()=>document.documentElement.getAttribute('data-theme')==='dark')===(process.env.QA_THEME==='dark'));
check('Buyer navigation has five destinations',await nav.locator('a,button').count()===5);
const services=nav.locator('button');await services.click();const dialog=page.getByRole('dialog');await dialog.waitFor();
for(let i=0;i<8;i++)await page.keyboard.press('Tab');
check('Service picker traps keyboard focus',await dialog.evaluate(e=>e.contains(document.activeElement)));
check('Background is inert during service picker',await page.locator('[data-buyer-shell]').evaluate(e=>!!e.closest('[inert]')));
check('Service picker has four actual destinations',await dialog.locator('a[href^="/buyer/"]').count()===4);
await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
await waitFocused(services);
check('Service picker restores trigger focus',await services.evaluate(e=>e===document.activeElement));
await services.click();await page.getByRole('dialog').locator('a[href="/buyer/cloud"]').click();await page.waitForURL('**/buyer/cloud');
check('Service deep link works',new URL(page.url()).pathname==='/buyer/cloud');
for(const width of [320,375,390,430,768,769,820,1023,1024,1280]){
 await page.setViewportSize({width,height:900});
 check('Shell has no horizontal overflow '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 check('Nav visibility '+width,await nav.isVisible()===(width<=768));
 if(width>768&&width<1024){const dims=await page.locator('[data-buyer-shell] header a,[data-buyer-shell] header button').evaluateAll(es=>es.filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height]}));check('Tablet header targets >=44 '+width,dims.every(([w,h])=>w>=44&&h>=44));}
 if(width<=768){const dims=await nav.locator('a,button').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height]}));check('Navigation targets >=44 '+width,dims.every(([w,h])=>w>=44&&h>=44));}
}
// Reflow equivalent to a 1280px desktop viewport at 200% zoom; physical device
// pinch zoom/keyboard remain a separate manual verification requirement.
await page.setViewportSize({width:640,height:450});
check('200 percent equivalent viewport reflows',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
await services.click();
check('Short viewport service dialog remains within viewport',await page.getByRole('dialog').evaluate(e=>{const r=e.getBoundingClientRect();return r.y>=0&&r.bottom<=innerHeight+1;}));
await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
await page.setViewportSize({width:844,height:390});
check('Landscape viewport reflows',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
await page.setViewportSize({width:390,height:844});
const contrast=await nav.locator('span').filter({hasText:english?'Services':'Layanan'}).last().evaluate(e=>{
  const rgba=str=>{const a=str.match(/[\d.]+/g)?.map(Number)||[0,0,0,0];return [a[0],a[1],a[2],a.length>3?a[3]:1];};
  const ancestors=[];for(let n=e;n;n=n.parentElement)ancestors.unshift(n);
  let bg=[255,255,255];for(const n of ancestors){const c=rgba(getComputedStyle(n).backgroundColor);bg=bg.map((v,i)=>c[i]*c[3]+v*(1-c[3]));}
  const fg=rgba(getComputedStyle(e).color);const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
  const x=lum(fg),y=lum(bg);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
});
report.activeTextContrast=contrast;
check('Active navigation text contrast >=4.5',contrast>=4.5);
await page.setViewportSize({width:320,height:844});
const headerTargets=await page.locator('[data-buyer-shell] header a,[data-buyer-shell] header button').evaluateAll(es=>es.filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height,e.title||e.getAttribute('aria-label')]}));
check('Visible header controls >=44',headerTargets.every(([w,h])=>w>=44&&h>=44));
const menu=page.locator('[data-buyer-shell] header button').first();await menu.click();
const drawer=page.getByRole('dialog');await drawer.waitFor();
check('Drawer hides navigation',!(await nav.isVisible()));
await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});
await waitFocused(menu);
check('Drawer restores trigger and scroll',await menu.evaluate(e=>e===document.activeElement)&&await page.evaluate(()=>document.body.style.overflow!=='hidden'));
await page.setViewportSize({width:390,height:844});await page.screenshot({path:out.replace('.json','.png'),fullPage:true});
check('One shared auth request across buyer navigation',report.requests.filter(r=>r.path==='/api/auth/me').length===1);
// Compare is a real action bar. Seed its existing local storage boundary only.
await page.evaluate(()=>localStorage.setItem('nodekpt_compare_v1',JSON.stringify([{packageId:'qa1',name:'QA 1',priceMonthly:10000,vcpu:1,ramMb:1024,diskGb:20},{packageId:'qa2',name:'QA 2',priceMonthly:20000,vcpu:2,ramMb:2048,diskGb:40}])));
await page.reload({waitUntil:'domcontentloaded'});const action=page.locator('[data-mobile-action-bar]');await action.waitFor();
check('Compare replaces bottom navigation',!(await nav.isVisible()));
await page.setViewportSize({width:1280,height:900});
check('Compare desktop keeps original 80px offset',await action.evaluate(e=>parseFloat(getComputedStyle(e).bottom)===80));
await page.setViewportSize({width:390,height:844});
await action.locator('button').last().click();await page.getByRole('dialog').waitFor();
for(let i=0;i<7;i++)await page.keyboard.press('Tab');
check('Compare dialog traps focus',await page.getByRole('dialog').evaluate(e=>e.contains(document.activeElement)));
await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
await waitFocused(action.locator('button').last());
check('Compare close restores action trigger',await action.locator('button').last().evaluate(e=>e===document.activeElement));
await action.getByRole('button',{name:'Clear',exact:true}).click();await action.waitFor({state:'hidden'});await nav.waitFor();
check('Clearing compare restores navigation',await nav.isVisible());
await page.goto(origin+'/marketplace/bare-metal',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.querySelector('[data-mobile-navigation]')?.dataset.context==='public');
const filter=page.locator('.mfsTrigger');await filter.waitFor();await filter.click();await page.getByRole('dialog').waitFor();
check('Filter close target >=44',await page.getByRole('dialog').getByRole('button',{name:english?'Close':'Tutup',exact:true}).first().evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44}));
await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
await waitFocused(filter);
check('Filter restores trigger focus',await filter.evaluate(e=>e===document.activeElement));
await page.goto(origin+'/auth/login',{waitUntil:'domcontentloaded'});check('Auth has no bottom nav',await page.locator('[data-mobile-navigation]').count()===0);
await page.goto(origin+'/buyer/invoices/qa',{waitUntil:'domcontentloaded'});
check('Standalone invoice has no bottom nav',await page.locator('[data-mobile-navigation]').count()===0);
await page.waitForFunction(()=>getComputedStyle(document.body).paddingBottom==='0px');
check('Standalone invoice has no leftover bottom space',await page.evaluate(()=>getComputedStyle(document.body).paddingBottom==='0px'));
check('No runtime errors',report.errors.length===0);
await context.close();
}finally{fs.writeFileSync(out,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
