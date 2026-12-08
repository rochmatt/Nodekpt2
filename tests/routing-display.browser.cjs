// All API requests are fixtures; this test never operates a real VM.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert=require('node:assert/strict');const fs=require('node:fs');
const base=process.env.QA_BASE_URL || 'http://127.0.0.1:3229';
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('Local preview required');
const out=process.env.QA_REPORT_DIR || '/tmp/nodekpt-routing-display-browser';fs.mkdirSync(out,{recursive:true});
const node={id:'fixture',name:'Jakarta',type:'PROXMOX',status:'ACTIVE',location:'Indonesia',_count:{vpsInstances:0}};
const vm={vmId:'101',name:'seller-vm-1',status:'RUNNING',cores:2,ramMb:4096,diskGb:30,managed:true,managedBy:{ipAddress:'192.168.1.2',vpsId:'fixture-vps',buyer:'preview@example.invalid',orderNumber:'KPT-1813'},publicAccess:{host:'31.56.195.2',loginPort:10002,loginProtocol:'RDP'},sellerVm:{id:'job',ipAddress:'192.168.1.2',canAssign:true,status:'READY'}};
const initial={instance:{...vm,hostname:vm.name,nodeId:node.id,node,ipAddress:'192.168.1.2',specs:{vcpu:2,ramMb:4096,diskGb:30}},usage:{cpuPct:12.5,ramUsedMb:2048,diskUsedGb:8,diskTotalGb:30,capturedAt:new Date().toISOString()},bandwidth:{scope:'sinceBoot',usedBytes:'3221225472',rxBytes:'1073741824',txBytes:'2147483648',quotaBytes:null},activity:[],capabilities:{}};
(async()=>{const browser=await chromium.launch({headless:true});const results=[];try{
for(const width of (process.env.QA_WIDTHS || '1440,390').split(',').map(Number)){
 const ctx=await browser.newContext({viewport:{width,height:1100},serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});await ctx.addCookies([{name:'NEXT_LOCALE',value:'id',url:base}]);
 const page=await ctx.newPage();page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(90000);const errors=[];let data=structuredClone(initial),inventory=structuredClone(vm),reads=0;
 page.on('pageerror',e=>errors.push(e.message));
 await ctx.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),p=u.pathname;const reply=x=>route.fulfill({contentType:'application/json',body:JSON.stringify(x)});
 if(p.startsWith('/api/')){
 if(p==='/api/realtime/stream')return route.fulfill({status:204});
 if(p==='/api/auth/me')return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
 if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
 if(!['GET','HEAD'].includes(r.method()))return reply({});
 if(p.endsWith('/dashboard')){reads++;return reply(data);}
 if(p==='/api/seller/nodes')return reply({nodes:[node]});
 if(p.endsWith('/vms'))return reply({vms:[inventory],schedules:{}});
 if(p.endsWith('/seller-vms'))return reply({jobs:[]});
 if(p==='/api/seller/packages')return reply({packages:[]});
 if(p.includes('notifications'))return reply({items:[],count:0});return reply({});}
 return u.origin===base?route.continue():route.abort();});
 await page.goto(`${base}/seller/nodes?node=fixture&tab=vms`,{waitUntil:'networkidle'});
 await page.getByText('31.56.195.2:10002',{exact:true}).waitFor();
 assert.equal(await page.getByText('192.168.1.2',{exact:true}).count(),0);
 await page.getByText('31.56.195.2:10002',{exact:true}).locator('..').getByRole('button').click();
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'31.56.195.2:10002');
 await page.screenshot({path:`${out}/list-${width}.png`,fullPage:true});
 await page.goto(`${base}/seller/nodes/fixture/vms`,{waitUntil:'networkidle'});await page.getByText('31.56.195.2:10002',{exact:true}).waitFor();
 await page.goto(`${base}/seller/nodes/fixture/vms/101`,{waitUntil:'networkidle'});
 const header=page.locator('header').filter({has:page.getByRole('heading',{name:'seller-vm-1',exact:true})});
 await header.getByText('31.56.195.2:10002',{exact:true}).waitFor();assert.equal(await header.getByText('192.168.1.2',{exact:true}).count(),0);
 const cpu=page.getByRole('progressbar',{name:'Pemakaian CPU',exact:true});await cpu.waitFor();assert.equal(await cpu.getAttribute('aria-valuenow'),'13');
 assert.equal(await page.getByRole('progressbar',{name:'Memori (RAM)',exact:true}).getAttribute('aria-valuenow'),'50');
 assert.equal(await page.getByRole('progressbar',{name:'Penyimpanan Disk',exact:true}).getAttribute('aria-valuenow'),'27');
 await page.getByText(/Sejak VM menyala/).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:`${out}/metrics-${width}.png`,fullPage:true});
 if(process.env.QA_POLL_TEST==='1'&&width===1440){data.usage.cpuPct=25;const before=reads;await page.waitForTimeout(31000);assert(reads>before);assert.equal(await cpu.getAttribute('aria-valuenow'),'25');}
 data.instance.publicAccess=null;data.usage.diskUsedGb=null;data.usage.diskTotalGb=null;
 await header.getByRole('button',{name:'Muat ulang status',exact:true}).click();
 await header.getByText('Akses publik belum tersedia',{exact:true}).waitFor();assert.equal(await header.getByText('192.168.1.2',{exact:true}).count(),0);
 await page.getByText(/pemakaian disk belum dilaporkan/).waitFor();assert.equal(await page.getByRole('progressbar',{name:'Penyimpanan Disk',exact:true}).count(),0);
 data.instance.status='STOPPED';data.usage=null;data.bandwidth=null;
 await header.getByRole('button',{name:'Muat ulang status',exact:true}).click();await page.getByText('2 vCPU',{exact:true}).waitFor();assert.equal(await page.getByRole('progressbar').count(),0);
 assert.deepEqual(errors,[]);results.push({width,passed:true,reads});await ctx.close();console.log('PASS',width);
}
}finally{await browser.close();fs.writeFileSync(`${out}/browser-results.json`,JSON.stringify(results,null,2));}})().catch(e=>{console.error(e);process.exitCode=1});
