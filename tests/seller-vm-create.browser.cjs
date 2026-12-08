// Local preview only; every API call is intercepted. No real VM is created.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../messages/id.json').sellerVmCreate;
const BASE = process.env.QA_BASE_URL || 'http://127.0.0.1:3217';
if (!['localhost','127.0.0.1','[::1]'].includes(new URL(BASE).hostname)) throw Error('Local preview required');
const out = process.env.QA_REPORT_DIR || '/tmp/nodekpt-seller-vm-create';
fs.mkdirSync(out,{recursive:true});
const node = {id:'fixture-node',name:'Jakarta',type:'PROXMOX',status:'ACTIVE',location:'Jakarta',hostname:'fixture.invalid',_count:{vpsInstances:0}};
const pkg = {id:'package',name:'VPS Jakarta',isActive:true,fulfillmentType:'AUTO',productType:'VARIANT',nodeId:node.id,variants:[
  {id:'small',name:'Small',vcpu:1,ramMb:1024,diskGb:20,isActive:true},
  {id:'large',name:'Large',vcpu:2,ramMb:4096,diskGb:40,isActive:true},
  {id:'other',name:'Other node',vcpu:2,ramMb:4096,diskGb:40,isActive:true,nodeId:'elsewhere'},
]};
const options = {supported:true,node,templates:[{id:'debian',name:'Debian 12',family:'linux',minRamMb:512,minDiskGb:3,username:'root'},
  {id:'windows',name:'Windows Server',family:'windows',minRamMb:2048,minDiskGb:30,username:'Administrator'}],
  blocks:[{id:'ip',cidr:'192.168.1.0/24',kind:'NAT',free:253}],limits:{maxVcpu:8,maxRamMb:8192,maxDiskGb:100}};

(async()=>{
  const browser = await chromium.launch({headless:true});
  const results=[];
  try {
    for (const width of (process.env.QA_WIDTHS || '1440,390,320').split(',').map(Number)) {
      const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
      await context.addCookies([{name:'NEXT_LOCALE',value:'id',url:BASE}]);
      const page=await context.newPage();page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(90000);
      const errors=[],writes=[];let catalog=[pkg],failCatalog=false,failCreate=false,supported=true,job=null,failStatus=false;
      page.on('pageerror',e=>errors.push(e.message));
      await context.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url()),p=url.pathname;
        const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
        if (p.startsWith('/api/')) {
          if(p==='/api/realtime/stream')return route.fulfill({status:204});
          if(p==='/api/auth/me')return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
          if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
          if(!['GET','HEAD'].includes(req.method())){
            writes.push({p,body:req.postDataJSON()});
            if(p.endsWith('/seller-vms/job/retry')){job={...job,status:'QUEUED',stage:'PROVISION_ACCESS',canRetry:false,error:null};return reply({job});}
            if(p.endsWith('/seller-vms')){if(failCreate)return reply({error:'Response uncertain'},503);job={id:'job',status:'QUEUED',hostname:'seller-test'};return reply({job},202);}
            return reply({});
          }
          if(p==='/api/seller/packages')return failCatalog?reply({error:'Catalog unavailable'},503):reply({packages:catalog});
          if(p==='/api/seller/nodes')return reply({nodes:[node]});
          if(p.endsWith('/seller-vms/options'))return reply({...options,supported});
          if(p.endsWith('/seller-vms'))return failStatus?reply({error:'Status temporarily unavailable'},503):reply({jobs:job?[job]:[]});
          if(p.endsWith('/vms'))return reply({vms:[],schedules:{}});
          if(p.includes('/notifications'))return reply({items:[],count:0});
          return reply({});
        }
        return url.origin===BASE?route.continue():route.abort();
      });
      const create=BASE+`/seller/nodes/${node.id}/vms/create`;
      const list=BASE+`/seller/nodes/${node.id}/vms`;
      await page.goto(list,{waitUntil:'networkidle'});
      await page.getByRole('link',{name:m.title,exact:true}).click();
      await page.waitForURL(create);
      const plan=page.locator('select[name="planKey"]');await plan.waitFor();
      assert.equal(await page.locator('dialog[open]').count(),0); // the header search keeps a closed <dialog> in every page (2026-12-04)
      assert.equal(await plan.locator('option').count(),3);
      assert.equal(await page.locator('input[name="ramMb"]').inputValue(),'1024');
      await plan.selectOption('package:large');
      assert.equal(await page.locator('input[name="vcpu"]').inputValue(),'2');
      assert.equal(await page.locator('input[name="ramMb"]').inputValue(),'4096');
      assert.equal(await page.locator('input[name="diskGb"]').inputValue(),'40');
      assert(await page.locator('input[name="vcpu"]').evaluate(el=>el.readOnly));
      await page.locator('select[name="osImageId"]').selectOption('windows');
      await plan.selectOption('package:small');
      await page.getByText(m.incompatiblePlan,{exact:true}).waitFor();
      assert(await page.getByRole('button',{name:m.submit,exact:true}).isDisabled());
      await plan.selectOption('custom');
      await page.locator('input[name="ramMb"]').fill('3072');
      assert.equal(await page.locator('input[name="ramMb"]').inputValue(),'3072');
      await plan.selectOption('package:large');
      await page.locator('input[name="hostname"]').fill('seller-test');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:path.join(out,`create-${width}.png`),fullPage:true});
      failCreate=true;await page.getByRole('button',{name:m.submit,exact:true}).click();
      await page.getByText(m.uncertain,{exact:true}).waitFor();assert(await plan.isDisabled());
      failCreate=false;await page.getByRole('button',{name:m.retryRequest,exact:true}).click();
      await page.getByRole('heading',{name:m.operationTitle,exact:true}).waitFor();
      assert.equal(new URL(page.url()).pathname,new URL(create).pathname);
      assert.equal(new URL(page.url()).searchParams.get('vmJob'),'job');
      assert.equal(await plan.count(),0);
      const requests=writes.filter(w=>w.p.endsWith('/seller-vms'));
      assert.equal(requests.length,2);assert.deepEqual(requests[0].body,requests[1].body);
      assert.equal(requests[0].body.vcpu,2);assert.equal(requests[0].body.diskGb,40);
      await page.getByText('seller-test',{exact:true}).waitFor();
      await page.reload({waitUntil:'networkidle'});
      await page.getByRole('heading',{name:m.operationTitle,exact:true}).waitFor();
      assert.equal(writes.filter(w=>w.p.endsWith('/seller-vms')).length,2);
      failStatus=true;
      await page.getByRole('button',{name:m.refresh,exact:true}).click();
      await page.getByRole('alert').filter({hasText:'Status temporarily unavailable'}).waitFor();
      assert.equal(await plan.count(),0);
      failStatus=false;job={...job,status:'FAILED',stage:'PROVISION_ACCESS',canRetry:true,error:'Access setup failed'};
      await page.getByRole('button',{name:m.refresh,exact:true}).click();
      await page.getByText('Access setup failed',{exact:true}).waitFor();
      await page.getByRole('button',{name:m.retry,exact:true}).click();
      await page.waitForFunction(()=>!document.body.innerText.includes('Access setup failed'));
      assert.equal(writes.filter(w=>w.p.endsWith('/seller-vms/job/retry')).length,1);
      job={...job,status:'READY',stage:'READY',vmId:'105'};
      // The next automatic poll must complete without changing pages.
      await page.getByRole('heading',{name:m.operationReady,exact:true}).waitFor();
      assert.equal(new URL(page.url()).pathname,new URL(create).pathname);
      assert.equal(await page.getByRole('link',{name:m.operationOpenVm,exact:true}).getAttribute('href'),`/seller/nodes/${node.id}/vms/105`);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:path.join(out,`ready-${width}.png`),fullPage:true});
      await page.reload({waitUntil:'networkidle'});
      await page.getByRole('heading',{name:m.operationReady,exact:true}).waitFor();
      assert.equal(writes.filter(w=>w.p.endsWith('/seller-vms')).length,2);
      await page.getByRole('link',{name:m.backToVms,exact:true}).last().click();await page.waitForURL(list);
      await page.goto(list+'?create=1',{waitUntil:'networkidle'});await page.waitForURL(create);await plan.waitFor();
      catalog=[];await page.reload({waitUntil:'networkidle'});await page.getByText(m.noPackages,{exact:true}).waitFor();
      assert.equal(await plan.inputValue(),'custom');
      failCatalog=true;await page.reload({waitUntil:'networkidle'});await page.getByText('Catalog unavailable',{exact:true}).waitFor();
      assert.equal(await plan.count(),0);
      failCatalog=false;catalog=[pkg];await page.getByRole('button',{name:m.retry,exact:true}).click();await plan.waitFor();
      supported=false;await page.reload({waitUntil:'networkidle'});await page.getByText(m.unsupported,{exact:true}).waitFor();assert.equal(await plan.count(),0);
      if (width===1440) {
        supported=true;
        await page.goto(BASE+`/seller/nodes?node=${node.id}&tab=seller-vms`,{waitUntil:'networkidle'});
        const links=page.getByRole('link',{name:m.title,exact:true});await links.first().waitFor();
        assert.equal(await links.count(),2);
        for (const link of await links.all()) assert.equal(await link.getAttribute('href'),new URL(create).pathname);
        await links.last().click();await page.waitForURL(create);await plan.waitFor();
        await context.addCookies([{name:'NEXT_LOCALE',value:'en',url:BASE}]);
        await page.reload({waitUntil:'networkidle'});
        await page.getByRole('heading',{name:'Create Seller VM',exact:true}).waitFor();
        await page.getByText('Package / plan',{exact:true}).waitFor();
      }
      assert.deepEqual(errors,[]);
      results.push({width,pass:true});console.log('PASS',width);await context.close();
    }
  } finally {await browser.close();fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
