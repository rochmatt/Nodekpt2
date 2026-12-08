// Isolated browser; local preview only, all API responses intercepted.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE||'/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const BASE=process.env.QA_BASE_URL||'http://127.0.0.1:3249';
if(!['127.0.0.1','localhost'].includes(new URL(BASE).hostname))throw Error('Local preview required');
const out='/tmp/nodekpt-gateway-migration/browser';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});const report=[];
 try{for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
  context.setDefaultTimeout(15000);context.setDefaultNavigationTimeout(30000);
  await context.addCookies([{name:'NEXT_LOCALE',value:'id',url:BASE}]);
  let routing={routerId:'router',state:'NOT_CONFIGURED',enabled:false,configured:false,supported:true,setupRequested:false,activeMappings:0},fail=true;const actions=[],errors=[];
  const page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error('Browser error:',e.message);});
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),p=url.pathname;
   const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(p.startsWith('/api/')){
    if(process.env.QA_DEBUG)console.log(req.method(),p);
    if(p==='/api/realtime/stream')return route.fulfill({status:204});
    if(p==='/api/auth/me')return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
    if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
    if(p==='/api/seller/nat-routers')return reply({routers:[{id:'router',name:'Router uji',backendType:'MIKROTIK_API',host:'203.0.113.10',port:8728,username:'operator',publicIp:'203.0.113.10',portRangeStart:30000,portRangeEnd:65000,healthOk:true,healthCheckedAt:new Date().toISOString(),_count:{nodes:1,portMappings:1}}]});
    if(p.endsWith('/advanced-routing')){
     if(fail)return reply({error:'Gateway belum terkonfirmasi'},409);
     if(req.method()==='POST'){
      const q=req.postDataJSON();actions.push(q);
      if(q.action==='migration-request')routing={...routing,migration:{id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',state:'REQUESTED',sourceIp:'203.0.113.20',targetIp:null}};
      if(q.action==='migration-start')routing={...routing,state:'MIGRATING',migration:{...routing.migration,state:'QUEUED',pending:true}};
      if(q.action==='migration-rollback')routing={...routing,migration:{...routing.migration,state:'ROLLING_BACK',pending:true}};
      if(q.action==='migration-cancel')routing={...routing,state:'ACTIVE',migration:{...routing.migration,state:'CANCELLED',pending:false}};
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
  await section.getByRole('alert').waitFor().catch(async e=>{await page.screenshot({path:out+'/initial-error.png',fullPage:true});console.error('Page:',page.url(),(await page.locator('body').innerText()).slice(0,1200));throw e;});
  assert.deepEqual(errors,[],'initial load failure must show retry without crashing');
  fail=false;await section.getByRole('button',{name:'Coba lagi',exact:true}).click();
  await section.getByRole('button',{name:'Ajukan persiapan'}).click();
  await section.getByText('Persiapan diminta',{exact:true}).waitFor();
  assert.equal(await section.getByRole('button',{name:'Ajukan persiapan'}).isDisabled(),true);
  routing={...routing,state:'DISABLED',configured:true,setupRequested:false,gatewayIp:'203.0.113.20'};
  await section.getByRole('button',{name:'Perbarui status'}).click();
  await section.getByRole('button',{name:'Aktifkan routing',exact:true}).click();
  await section.getByText('Aktif',{exact:true}).waitFor();
  await section.getByRole('button',{name:'Ganti gateway',exact:true}).click();
  await section.getByText('Menunggu persiapan gateway baru',{exact:true}).waitFor();
  assert.equal(await section.getByRole('button',{name:'Nonaktifkan routing',exact:true}).isDisabled(),true);
  routing={...routing,migration:{...routing.migration,state:'PREPARED',targetIp:'203.0.113.44'}};
  await section.getByRole('button',{name:'Perbarui status'}).click();
  const start=section.getByRole('button',{name:'Mulai migrasi',exact:true});
  assert.equal(await start.isDisabled(),true);
  await section.getByRole('checkbox').check();
  // A changed target invalidates the old confirmation.
  routing={...routing,migration:{...routing.migration,targetIp:'203.0.113.45'}};
  await section.getByRole('button',{name:'Perbarui status'}).click();
  assert.equal(await start.isDisabled(),true);
  await section.getByRole('checkbox').check();await start.click();
  await section.getByText('Migrasi dalam antrean',{exact:true}).waitFor();
  assert.equal(await section.getByRole('button',{name:'Nonaktifkan routing',exact:true}).isDisabled(),true);
  await section.getByRole('button',{name:'Batalkan migrasi',exact:true}).click();
  await section.getByText('Migrasi dibatalkan',{exact:true}).waitFor();
  await section.getByRole('button',{name:'Ganti gateway',exact:true}).click();
  routing={...routing,state:'MIGRATING',migration:{...routing.migration,state:'DRAINING',targetIp:'203.0.113.45',pending:true,lastError:'MIGRATION_UNCONFIRMED'}};
  await section.getByRole('button',{name:'Perbarui status'}).click();
  const rollback=section.getByRole('button',{name:'Pulihkan gateway lama',exact:true});
  assert.equal(await rollback.isDisabled(),true);await section.getByRole('checkbox').check();
  fail=true;await rollback.click();await section.getByRole('alert').waitFor();
  assert.equal(await rollback.isDisabled(),true);fail=false;await section.getByRole('checkbox').check();await rollback.click();
  await section.getByText('Memulihkan gateway lama',{exact:true}).waitFor();
  routing={...routing,state:'ACTIVE',migration:{...routing.migration,state:'ROLLED_BACK',pending:false,lastError:null}};
  await section.getByRole('button',{name:'Perbarui status'}).click();
  await section.getByText('Gateway lama dipulihkan',{exact:true}).waitFor();
  await section.screenshot({path:`${out}/routing-${width}.png`});
  const box=await section.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,'routing panel fits viewport');
  assert.deepEqual(actions.map(x=>x.action),['request','enable','migration-request','migration-start','migration-cancel','migration-request','migration-rollback']);
  for(const action of actions.filter(x=>['migration-start','migration-cancel','migration-rollback'].includes(x.action)))assert.equal(action.migrationId,'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');
  assert.deepEqual(errors,[]);report.push({width,actions,errors});await context.close();
 }}finally{await browser.close();}
 fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
