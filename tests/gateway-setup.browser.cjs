// Isolated browser; local preview only, all API responses intercepted.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE||'/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const BASE=process.env.QA_BASE_URL||'http://127.0.0.1:3250';
if(!['127.0.0.1','localhost'].includes(new URL(BASE).hostname))throw Error('Local preview required');
const out='/tmp/nodekpt-gateway-bootstrap/browser';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});const report=[];
 try{for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
  context.setDefaultTimeout(15000);context.setDefaultNavigationTimeout(30000);
  await context.addCookies([{name:'NEXT_LOCALE',value:'id',url:BASE}]);
  let routing={routerId:'router',state:'NOT_CONFIGURED',enabled:false,configured:false,supported:true,setupRequested:false,activeMappings:0},fail=false;let job=null;const actions=[],errors=[];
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
    if(p.includes('/gateway-setup')) {
     if(req.method()==='POST') {
      const q=req.postDataJSON(), action=p.split('/').at(-1);actions.push(action);
      if(action==='check'){assert.equal(q.gatewayIp,'103.157.146.168');assert.equal(q.password,'test-only-secret');job={id:'job-one',state:'CHECKED',gatewayIp:q.gatewayIp,sshPort:q.sshPort,os:'Debian 13',hostFingerprint:'SHA256:fixture'};}
      if(action==='start'){assert.equal(q.confirmed,true);assert.equal(q.password,'test-only-secret');job={...job,state:'QUEUED',stage:'CONNECT'};}
      if(action==='abandon'){assert.equal(q.confirmed,true);job={...job,state:'ABANDONED'};}
      return reply({job});
     }
     return reply({available:true,job});
    }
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
  const section=page.getByRole('region',{name:'Siapkan VPS tunnel'});
  await section.getByLabel('IP publik VPS',{exact:true}).fill('103.157.146.168');
  await section.getByLabel('Password root',{exact:true}).fill('test-only-secret');
  await section.getByRole('button',{name:'Periksa VPS',exact:true}).click();
  await section.getByText('Pemeriksaan berhasil',{exact:true}).waitFor();
  assert.equal(await section.getByLabel('Password root',{exact:true}).inputValue(),'');
  const install=section.getByRole('button',{name:'Pasang sistem tunnel',exact:true});
  assert.equal(await install.isDisabled(),true);
  await section.getByRole('checkbox').check();
  assert.equal(await install.isDisabled(),true);
  await section.getByLabel('Password root',{exact:true}).fill('test-only-secret');
  await install.click();await section.getByText(/Menunggu pemasangan/).waitFor();
  assert.equal(await section.locator('input[type=password]').count(),0);
  job={...job,state:'RUNNING',stage:'ROUTER'};
  await page.reload({waitUntil:'networkidle'});await section.getByText(/Menghubungkan MikroTik/).waitFor();
  job={...job,state:'FAILED',error:'INSTALL_INTERRUPTED'};
  await page.reload({waitUntil:'networkidle'});await section.getByRole('button',{name:'Gunakan VPS lain',exact:true}).click();
  await section.getByLabel('IP publik VPS',{exact:true}).waitFor();
  assert.equal(await section.getByLabel('Password root',{exact:true}).inputValue(),'');
  await section.screenshot({path:`${out}/setup-${width}.png`});
  const box=await section.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,'setup fits viewport');
  job={id:'job-two',state:'CHECKED',gatewayIp:'103.157.146.168',sshPort:22,os:'Debian 13',hostFingerprint:'SHA256:new'};
  await page.clock.install();
  await page.reload({waitUntil:'networkidle'});
  await section.getByRole('checkbox').check();await section.getByLabel('Password root',{exact:true}).fill('test-only-secret');
  job={...job,id:'job-three',hostFingerprint:'SHA256:changed'};
  await page.clock.fastForward(65000);await page.waitForTimeout(250);
  assert.equal(await install.isDisabled(),true,'changed job invalidates confirmation');
  job={...job,state:'READY'};
  routing={...routing,state:'DISABLED',configured:true,gatewayIp:job.gatewayIp};
  await page.clock.fastForward(65000);await page.waitForTimeout(250);
  await page.getByRole('button',{name:'Aktifkan routing',exact:true}).waitFor({timeout:12000});
  assert.deepEqual(actions,['check','start','abandon']);assert.deepEqual(errors,[]);
  report.push({width,actions,errors});await context.close();
 }}finally{await browser.close();}
 fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
