// Run against a local frontend preview; all API requests use synthetic fixtures.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE || 'playwright');
const fs=require('fs'),assert=require('assert/strict');
const path=require('node:path');
const messages=require('../messages/id.json');
const reportDir=process.env.QA_REPORT_DIR || path.join(require('node:os').tmpdir(),'nodekpt-ipv4-browser');
fs.mkdirSync(reportDir,{recursive:true});
const BASE=process.env.QA_BASE_URL || 'http://127.0.0.1:3198';
if (!['localhost','127.0.0.1','[::1]'].includes(new URL(BASE).hostname)) throw new Error('Use a local frontend preview');
const node={id:'fixture-node',name:'Preview Proxmox',type:'PROXMOX',status:'ACTIVE',hostname:'preview.invalid',location:'Jakarta',maxConcurrent:2,rateLimitPerMinute:5,addonPriceIpv4:null,addonMaxIpv4:null,_count:{vpsInstances:1}};
const pkg={id:'fixture-product',name:'Preview VPS',nodeId:node.id,fulfillmentType:'AUTO',productType:'VARIANT',status:'ACTIVE',isActive:true,vcpu:1,ramMb:1024,diskGb:20,priceMonthly:50000,variants:[{id:'small',name:'Small',vcpu:1,ramMb:1024,diskGb:20,priceMonthly:50000,isActive:true},{id:'large',name:'Large',vcpu:2,ramMb:2048,diskGb:40,priceMonthly:100000,isActive:true}]};
const stock={available:true,remaining:1,monthlyPrice:15000,amount:7500,recurringDelta:15000,billingCycle:'MONTHLY',allocations:[]};
(async()=>{const browser=await chromium.launch({headless:true}),results=[];
try{for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});await context.addCookies([{name:'NEXT_LOCALE',value:'id',url:BASE}]);const page=await context.newPage();page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(60000);
 const errors=[],writes=[];let role='BUYER',ipv4={...stock},requestError=false;
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),p=u.pathname;const reply=(x,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(x)});
 if(p.startsWith('/api/')){
 if(p==='/api/realtime/stream')return route.fulfill({status:204});
 if(p==='/api/auth/me')return reply({user:{id:'fixture-user',name:'Preview',role,email:'fixture@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
 if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
 if(!['GET','HEAD'].includes(req.method())){writes.push({p,method:req.method(),body:req.postDataJSON()});if(p.endsWith('/ipv4-addons'))return requestError?reply({error:'Stok IPv4 publik habis'},409):reply({invoiceNumber:'MINV-FIXTURE'});if(p.endsWith('/upgrade-targets'))return reply({selected:req.postDataJSON().targetIds,candidates:[{...pkg.variants[1],nodeName:node.name,location:'Jakarta'}]});return reply({});}
 if(p.endsWith('/ipv4-addons'))return reply(ipv4);
 if(p.endsWith('/addons'))return reply({hostname:'preview-vps',pricing:{vcpu:null,ramGb:null,diskGb:null,backup:null},current:{vcpu:1,ramMb:1024,diskGb:20},base:{vcpu:1,ramMb:1024,diskGb:20},addons:{vcpu:0,ramMb:0,diskGb:0}});
 if(p==='/api/buyer/wallet')return reply({balance:1000000,spendableBalance:1000000});
 if(p==='/api/seller/nodes')return reply({nodes:[node]});
 if(p==='/api/seller/packages')return reply({packages:[pkg]});
 if(p.endsWith('/upgrade-targets'))return reply({selected:['large'],candidates:[{...pkg.variants[1],nodeName:node.name,location:'Jakarta'}]});
 if(p.endsWith('/os-images')||p.endsWith('/os-images.json'))return reply({images:[]});
 if(p.includes('/notifications'))return reply({count:0,items:[]});
 return reply({});}
 if(u.origin===BASE)return route.continue();return route.abort();});
 await page.goto(BASE+'/buyer/vps/fixture-vps/upgrade',{waitUntil:'networkidle'});
 const panel=page.locator('section[aria-labelledby="ipv4-heading"]');await panel.getByRole('button',{name:messages.vpsIpv4.buy}).waitFor();
 assert.match(await panel.innerText(),/7.500/);assert.match(await panel.innerText(),/15.000/);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await panel.screenshot({path:reportDir+`/buyer-${width}.png`});
 requestError=true;await panel.getByRole('button',{name:messages.vpsIpv4.buy}).click();await panel.getByRole('alert').waitFor();assert.match(await panel.innerText(),/Stok IPv4 publik habis/);
 requestError=false;await panel.getByRole('button',{name:messages.vpsIpv4.buy}).click();await page.waitForURL('**/buyer/invoices/MINV-FIXTURE');
 assert.deepEqual(writes.filter(x=>x.p.endsWith('/ipv4-addons')).map(x=>x.body),[{},{}]);
 ipv4={...stock,available:false,reason:'Batas tercapai',allocations:[{id:'a',address:'203.0.113.200',status:'ERROR'},{id:'b',address:'203.0.113.201',status:'APPLIED'},{id:'c',address:'203.0.113.202',status:'RESERVED',invoiceStatus:'UNPAID',invoiceNumber:'MINV-FIXTURE'}]};
 await page.goto(BASE+'/buyer/vps/fixture-vps/upgrade',{waitUntil:'networkidle'});await panel.getByText(messages.vpsIpv4.ERROR,{exact:true}).waitFor();await panel.getByText(messages.vpsIpv4.APPLIED,{exact:true}).waitFor();assert.equal(await panel.getByRole('button',{name:messages.vpsIpv4.buy}).count(),0);await panel.getByRole('link',{name:messages.vpsIpv4.pay}).waitFor();
 role='SELLER';await page.goto(BASE+'/seller/nodes',{waitUntil:'networkidle'});await page.getByRole('button',{name:messages.sellerNodeWs.moreOptions,exact:true}).click();await page.getByRole('button',{name:messages.sellerNodeWs.editNode,exact:true}).click();
 await page.getByLabel(messages.sellerNodes.nePriceIpv4,{exact:true}).fill('15000');await page.getByLabel(messages.sellerNodes.neMaxIpv4,{exact:true}).fill('4');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByLabel(messages.sellerNodes.nePriceIpv4,{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:reportDir+`/seller-node-${width}.png`});
 await page.getByRole('button',{name:messages.sellerNodes.neSaveChanges,exact:true}).click();
 const save=writes.find(x=>x.p==='/api/seller/nodes/fixture-node');assert.equal(save.method,'PUT');assert.equal(save.body.addonPriceIpv4,15000);assert.equal(save.body.addonMaxIpv4,4);
 await page.goto(BASE+'/seller/packages/editor/fixture-product',{waitUntil:'networkidle'});
 const checks=page.getByRole('checkbox',{name:/Large/});await checks.waitFor();assert(await checks.isChecked());await checks.uncheck();await page.getByRole('button',{name:messages.sellerPackages.upgradeSave,exact:true}).click();
 assert.deepEqual(writes.find(x=>x.p.endsWith('/upgrade-targets')).body,{targetIds:[]});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await checks.scrollIntoViewIfNeeded();await page.screenshot({path:reportDir+`/seller-plans-${width}.png`});
 assert.deepEqual(errors,[]);results.push({width,pass:true,checks:['buyer prices','empty trusted checkout payload','error recovery','invoice redirect','allocation states','seller IPv4 save','individual plan selection','no overflow','no page errors']});console.log('PASS',width);await context.close();
}}finally{await browser.close();fs.writeFileSync(reportDir+'/verification.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
