const {chromium}=require('/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out='/tmp/nodekpt-ui-fixes-20261203',cache=JSON.parse(fs.readFileSync(out+'/public-api-fixture-cache.json'));
(async()=>{const b=await chromium.launch({headless:true});const results=[];try{
for(const width of [390,1440]){
 const ctx=await b.newContext({viewport:{width,height:844},javaScriptEnabled:false});const p=await ctx.newPage();await p.goto('http://127.0.0.1:3259/marketplace',{waitUntil:'load'});
 const r=await p.evaluate(()=>({trigger:getComputedStyle(document.querySelector('.mp-filter-mobile-trigger')).display,sidebar:getComputedStyle(document.querySelector('.mp-filter-desktop')).display}));
 assert.equal(r.sidebar,width<901?'none':'block');if(width<901)assert(['flex','inline-flex'].includes(r.trigger));else assert.equal(r.trigger,'none');results.push({kind:'before-hydration',width,...r});await ctx.close();
}
for(let run=1;run<=3;run++)for(const[version,port]of[['before',3000],['after',3259]]){
 const ctx=await b.newContext({viewport:{width:412,height:823},isMobile:true,serviceWorkers:'block'});await ctx.addInitScript(()=>{window.__shifts=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__shifts.push({value:e.value,time:e.startTime,sources:e.sources.map(s=>({class:s.node?.className,old:s.previousRect.toJSON(),next:s.currentRect.toJSON()}))})}).observe({type:'layout-shift',buffered:true});});
 await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url());if(!['GET','HEAD','OPTIONS'].includes(req.method()))return r.fulfill({status:204,body:''});
 const key='id:'+u.pathname+u.search;if(cache[key])return r.fulfill({status:200,contentType:'application/json',body:cache[key]});
 if(u.pathname==='/api/auth/me')return r.fulfill({status:401,json:{error:'Unauthorized'}});
 if(u.pathname.endsWith('.js'))await new Promise(resolve=>setTimeout(resolve,600));return r.continue();});
 const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await p.goto(`http://127.0.0.1:${port}/marketplace`,{waitUntil:'domcontentloaded'});await p.waitForTimeout(7000);
 const data=await p.evaluate(()=>{let max=0,sum=0,start=0,last=0;for(const s of window.__shifts){if(s.time-last>1000||s.time-start>5000){sum=0;start=s.time}sum+=s.value;last=s.time;max=Math.max(max,sum)}return{cls:max,shifts:window.__shifts}});results.push({kind:'delayed-javascript',version,run,jsDelayMs:600,cpuRate:4,...data});console.log(JSON.stringify({version,run,cls:data.cls}));await ctx.close();
}
}finally{await b.close();fs.writeFileSync(out+'/catalog-stability.json',JSON.stringify(results,null,2));}})().catch(e=>{console.error(e);process.exitCode=1});
