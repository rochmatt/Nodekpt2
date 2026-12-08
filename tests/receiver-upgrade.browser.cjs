// Local browser fixtures: never sends gateway credentials to a real API.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const BASE=process.env.QA_BASE_URL||'http://127.0.0.1:3239';
if(!['127.0.0.1','localhost'].includes(new URL(BASE).hostname))throw Error('Local preview required');
const out=process.env.QA_OUTPUT_DIR||'/tmp/nodekpt-receiver-ssh-release/browser';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true});const report=[];
try{for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
 await context.addCookies([{name:'NEXT_LOCALE',value:'id',url:BASE}]);
 let routing={routerId:'router',state:'ACTIVE',enabled:true,configured:true,supported:true,gatewayIp:'103.157.146.167',activeMappings:2,targetPorts:[3389],receiverUpgradable:true};
 let reject=true,posts=0;const errors=[];const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{const req=route.request(),url=new URL(req.url()),p=url.pathname;const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(p.startsWith('/api/')){
   if(p==='/api/realtime/stream')return route.fulfill({status:204});
   if(p==='/api/auth/me')return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
   if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
   if(p==='/api/seller/nat-routers')return reply({routers:[{id:'router',name:'CHR uji',backendType:'MIKROTIK_API',host:'31.56.30.87',port:8728,username:'operator',publicIp:'31.56.30.87',portRangeStart:30000,portRangeEnd:65000,healthOk:true,healthCheckedAt:new Date().toISOString(),_count:{nodes:1,portMappings:2}}]});
   if(p.endsWith('/advanced-routing/receiver')){posts++;assert.equal(req.method(),'POST');assert.deepEqual(req.postDataJSON(),{confirmed:true,password:'fixture-only'});if(reject)return reply({error:'SSH_FAILED'},409);routing={...routing,targetPorts:[22,3389],receiverUpgradable:false,activeMappings:3};return reply({routing});}
   if(p.endsWith('/advanced-routing'))return reply({routing});
   if(p.includes('/notifications'))return reply({items:[],count:0});return reply({});
  }return url.origin===BASE?route.continue():route.abort();
 });
 await page.goto(BASE+'/seller/nat-routers',{waitUntil:'networkidle'});
 const panel=page.getByRole('region',{name:'Advanced Network Routing'}),submit=panel.getByRole('button',{name:'Perbarui receiver',exact:true});
 await submit.waitFor();assert.equal(await submit.isDisabled(),true);
 await panel.getByRole('button',{name:'Perbarui status',exact:true}).click();assert.equal(posts,0);
 const password=panel.getByLabel('Password root',{exact:true}),approved=panel.getByRole('checkbox');
 await password.fill('fixture-only');assert.equal(await submit.isDisabled(),true);await approved.check();await submit.click();
 await panel.getByRole('alert').waitFor();await page.waitForFunction(()=>document.querySelector('input[type=password]')?.value==='');assert.equal(await approved.isChecked(),false);
 await panel.screenshot({path:out+`/receiver-${width}.png`});
 const box=await panel.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,'panel fits viewport');
 reject=false;await password.fill('fixture-only');await approved.check();await submit.click();await panel.getByText('Receiver diperbarui. SSH VM Linux seller kini diteruskan lewat gateway.',{exact:true}).waitFor();
 assert.equal(await submit.count(),0);assert.equal(posts,2);assert.deepEqual(errors,[]);report.push({width,posts,errors,credentialCleared:true});await context.close();
}}finally{await browser.close();}fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));})().catch(e=>{console.error(e);process.exitCode=1;});
