// Isolated browser; local preview only, all API responses intercepted.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const BASE=process.env.QA_BASE_URL||'http://127.0.0.1:3228';
if(!['127.0.0.1','localhost'].includes(new URL(BASE).hostname))throw Error('Local preview required');
const out='/tmp/nodekpt-advanced-routing-browser';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});const report=[];
 try{for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
  await context.addCookies([{name:'NEXT_LOCALE',value:'id',url:BASE}]);
  let routing={routerId:'router',state:'NOT_CONFIGURED',enabled:false,configured:false,supported:true,setupRequested:false,activeMappings:0},fail=false;const actions=[],errors=[];
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),p=url.pathname;
   const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(p.startsWith('/api/')){
    if(p==='/api/realtime/stream')return route.fulfill({status:204});
    if(p==='/api/auth/me')return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
    if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
    if(p==='/api/seller/nat-routers')return reply({routers:[{id:'router',name:'Router uji',backendType:'MIKROTIK_API',host:'203.0.113.10',port:8728,username:'operator',publicIp:'203.0.113.10',portRangeStart:30000,portRangeEnd:65000,healthOk:true,healthCheckedAt:new Date().toISOString(),_count:{nodes:1,portMappings:1}}]});
    if(p.endsWith('/advanced-routing')){
     if(fail)return reply({error:'Gateway belum terkonfirmasi'},409);
     if(req.method()==='POST'){
      const q=req.postDataJSON();actions.push(q);
      if(q.action==='request')routing={...routing,state:'REQUESTED',setupRequested:true};
      if(q.action==='enable')routing={...routing,state:'ACTIVE',enabled:true,activeMappings:1};
      if(q.action==='disable')routing={...routing,state:'DISABLING',enabled:false,activeMappings:0,heldMappings:1};
     }
     return reply({routing});
    }
    if(p.includes('/notifications'))return reply({items:[],count:0});
    return reply({});
   }
   return url.origin===BASE?route.continue():route.abort();
  });
  await page.goto(BASE+'/seller/nat-routers',{waitUntil:'networkidle'});
  const section=page.getByRole('region',{name:'Advanced Network Routing'});
  await section.getByRole('button',{name:'Ajukan persiapan'}).click();
  await section.getByText('Persiapan diminta',{exact:true}).waitFor();
  assert.equal(await section.getByRole('button',{name:'Ajukan persiapan'}).isDisabled(),true);
  routing={...routing,state:'DISABLED',configured:true,setupRequested:false,gatewayIp:'203.0.113.20'};
  await section.getByRole('button',{name:'Perbarui status'}).click();
  await section.getByRole('button',{name:'Aktifkan routing',exact:true}).click();
  await section.getByText('Aktif',{exact:true}).waitFor();
  fail=true;await section.getByRole('button',{name:'Nonaktifkan routing',exact:true}).click();
  await section.getByRole('alert').waitFor();assert.equal(await section.getByRole('button',{name:'Nonaktifkan routing',exact:true}).isEnabled(),true);
  fail=false;await section.getByRole('button',{name:'Nonaktifkan routing',exact:true}).click();
  await section.getByText('Menunggu penghapusan jalur',{exact:true}).waitFor();
  assert.equal(await section.getByRole('button',{name:'Aktifkan routing',exact:true}).isDisabled(),true);
  routing={...routing,state:'DISABLED',heldMappings:0};await section.getByRole('button',{name:'Perbarui status'}).click();
  await section.getByText('Nonaktif',{exact:true}).waitFor();
  await section.screenshot({path:`${out}/routing-${width}.png`});
  const box=await section.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,'routing panel fits viewport');
  assert.deepEqual(actions,[{action:'request'},{action:'enable'},{action:'disable'}]);
  assert.deepEqual(errors,[]);report.push({width,actions,errors});await context.close();
 }}finally{await browser.close();}
 fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
