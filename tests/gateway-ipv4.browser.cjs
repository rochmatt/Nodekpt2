// Isolated browser; local preview only, all API responses intercepted.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE||'/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const BASE=process.env.QA_BASE_URL||'http://127.0.0.1:3256';
if(!['127.0.0.1','localhost'].includes(new URL(BASE).hostname))throw Error('Local preview required');
const out=process.env.QA_OUTPUT||'/tmp/nodekpt-ipv4-fix/browser';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});const report=[];
 try{for(const width of [1908,1440,1024,768,390,320]){
  const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
  context.setDefaultTimeout(15000);context.setDefaultNavigationTimeout(30000);
  await context.addCookies([{name:'NEXT_LOCALE',value:'id',url:BASE}]);
  let fail=false;const actions=[],errors=[];let data={available:true,gatewayIp:'103.157.146.167',addresses:[]};
  const page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error('Browser error:',e.message);});
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),p=url.pathname;
   const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(p.startsWith('/api/')){
    if(process.env.QA_DEBUG)console.log(req.method(),p);
    if(p==='/api/realtime/stream')return route.fulfill({status:204});
    if(p==='/api/auth/me')return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
    if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
    if(p.endsWith('/gateway-ipv4')){
     if(req.method()==='POST'){
      const q=req.postDataJSON();actions.push(q.addresses);
      assert.equal(q.password,'test-only-secret');assert.equal(q.confirmed,true);assert.equal(q.privateBlockId,'private');
      assert.deepEqual(q.addresses,['103.157.146.170','103.157.146.172']);
      if(fail)return reply({error:'PUBLIC_IP_NOT_CONFIGURED'},409);
      data={...data,addresses:q.addresses.map((address,i)=>({id:String(i),address,state:'ACTIVE'}))};
     }
     return reply(data);
    }
    if(p.endsWith('/ipblocks'))return reply({blocks:[{id:'private',cidr:'192.168.1.0/24',kind:'NAT',status:'ACTIVE',bridge:'vmbr1',stats:{total:1,FREE:1,ALLOCATED:0,RESERVED:0,EXCLUDED:0,COOLDOWN:0}}]});
    if(p.endsWith('/addresses'))return reply({block:{cidr:'192.168.1.0/24',gateway:'192.168.1.1'},addresses:[]});
    if(p.includes('/notifications'))return reply({items:[],count:0});
    return reply({});
   }
   return url.origin===BASE?route.continue():route.abort();
  });
  await page.goto(BASE+'/seller/nodes/3ddf8e27-667f-4121-8a7e-49e38d105375/ipam',{waitUntil:'networkidle'});
  if(process.env.QA_DEBUG)console.log(page.url(),await page.locator('body').innerText());
  const section=page.getByRole('region',{name:'Additional IPv4 VPS tunnel'});
  const button=section.getByRole('button',{name:'Siapkan IP tambahan',exact:true});
  assert.equal(await button.isDisabled(),true);
  for(const control of await section.locator('select,input[type=password]').all()){const box=await control.boundingBox();assert.ok(box.height<=44,`control too tall: ${box.height}`);}
  assert.ok((await section.getByLabel('IP tambahan',{exact:true}).boundingBox()).height<=76);
  await section.getByLabel('IP tambahan',{exact:false}).fill('103.157.146.170\n103.157.146.172');
  await section.getByRole('combobox',{name:/Jaringan privat VM/}).selectOption('private');
  await section.getByLabel('Password root VPS tunnel',{exact:true}).fill('test-only-secret');
  assert.equal(await button.isDisabled(),true);
  await section.getByRole('checkbox').check();
  fail=true;await button.click();
  await section.getByRole('alert').filter({hasText:'IP tambahan belum terpasang'}).waitFor();
  assert.equal(await section.getByLabel('Password root VPS tunnel',{exact:true}).inputValue(),'');
  assert.equal(await button.isDisabled(),true);
  await section.getByLabel('Password root VPS tunnel',{exact:true}).fill('test-only-secret');
  await section.getByRole('checkbox').check();fail=false;await button.click();
  await section.getByText('103.157.146.170/32 — Siap digunakan',{exact:true}).waitFor();
  assert.equal(await section.getByLabel('Password root VPS tunnel',{exact:true}).inputValue(),'');
  assert.equal(await button.isDisabled(),true);
  await section.screenshot({path:`${out}/ipv4-${width}.png`});
  const box=await section.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,'form fits viewport');
  assert.deepEqual(errors,[]);assert.equal(actions.length,2);
  report.push({width,actions,errors});await context.close();
 }}finally{await browser.close();}
 fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
