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
await context.addInitScript(theme=>{window.google={accounts:{id:{initialize(o){window.qaCredential=o.callback;},renderButton(el){el.innerHTML='';const b=document.createElement('button');b.type='button';b.textContent='Google fixture';b.onclick=()=>window.qaCredential({credential:'fixture-token'});el.appendChild(b);}}}};localStorage.setItem('nodekpt:theme',theme);navigator.sendBeacon=()=>true;window.EventSource=class{close(){}addEventListener(){}removeEventListener(){}};},process.env.QA_THEME||'light');
let signedIn=process.env.QA_START_AUTH==='1';
await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),p=u.pathname;
if(/google-analytics|googletagmanager|accounts.google.com|cdn-cgi/.test(req.url())) return route.fulfill({status:204});
if(!p.startsWith('/api/'))return route.continue();
report.requests.push({path:p,method:req.method()});
const headers={'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,x-csrf-token'};
if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
if(p==='/api/auth/refresh')return route.fulfill({headers,json:{expiresAt:new Date(Date.now()+7200000).toISOString()}});
if(p==='/api/auth/google'){signedIn=true;return route.fulfill({headers,json:{user:{id:'qa-buyer',name:'Test buyer',role:'BUYER'}}});}
if(p==='/api/auth/logout'){signedIn=false;return route.fulfill({headers,json:{ok:true}});}
if(p==='/api/auth/me'&&!signedIn)return route.fulfill({status:401,headers,json:{error:'Guest'}});
if(req.method()!=='GET'){report.writes.push(p);return route.fulfill({status:400,headers,json:{error:'Fixture blocked write'}});}
let data={items:[],orders:[],notifications:[],conversations:[],count:0,offers:[],facets:{},total:0,servers:[]};
if(p==='/api/auth/me')data={user:{id:'qa-buyer',name:'Test buyer',role:process.env.QA_ROLE||'BUYER',isVerified:true,profileCompletedAt:'2026-01-01'},permissions:[],csrfToken:'fixture',session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}};
else if(p==='/api/public/auth-config')data={google:{enabled:true,clientId:'fixture'}};
else if(p==='/api/auth/profile/completion')data={complete:true,missing:[]};
else if(p.startsWith('/api/public/')){try{const res=await fetch('https://nodekpt.com'+p+u.search,{signal:AbortSignal.timeout(10000)});return route.fulfill({status:res.status,body:await res.text(),headers:{...headers,'content-type':'application/json'}});}catch{data={};}}
return route.fulfill({headers,json:data});});
const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));page.setDefaultTimeout(10000);
if(!signedIn){
await page.goto(origin+(process.env.QA_NEXT_PUBLIC==='1'?'/auth/login?next=%2Fcart':'/auth/login'),{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Google fixture'}).click();
if(process.env.QA_NEXT_PUBLIC==='1'){
await page.waitForURL('**/cart');
await page.locator('[data-mobile-navigation] a[href="/buyer"]').waitFor();
check('Login returning to public cart updates session navigation',true);
await page.goto(origin+'/buyer',{waitUntil:'domcontentloaded'});
}
await page.locator('[data-buyer-shell]').waitFor();
check('SPA login refreshes guest session before buyer guard',new URL(page.url()).pathname==='/buyer');
}else await page.goto(origin+'/buyer',{waitUntil:'domcontentloaded'});
const menu=page.locator('[data-buyer-shell] header button').first();await menu.click();
await page.getByRole('dialog').getByRole('button',{name:english?'Logout':'Keluar',exact:true}).click();
const confirm=page.getByRole('dialog',{name:english?'Sign out':'Keluar dari akun',exact:true});await confirm.waitFor();
check('Logout dialog is interactive above drawer',!(await confirm.evaluate(e=>!!e.closest('[inert]'))));
await confirm.getByRole('button',{name:english?'Sign out':'Keluar',exact:true}).click();
await page.waitForURL('**/auth/login');
check('Logout completes full navigation without stale identity',await page.locator('[data-buyer-shell]').count()===0);
check('Auth transition has no runtime error',report.errors.length===0);
await context.close();
}finally{fs.writeFileSync(out,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
