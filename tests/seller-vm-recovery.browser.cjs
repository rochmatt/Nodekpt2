// All API requests are fixtures. Never controls production VMs.
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert=require('node:assert/strict');const fs=require('node:fs');
const base=process.env.QA_BASE_URL || 'http://127.0.0.1:3000';
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('Local preview required');
const out=process.env.QA_REPORT_DIR || '/tmp/nodekpt-vm-recovery/browser';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true});try{for(const width of [1440,390]){
 const ctx=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});await ctx.addCookies([{name:'NEXT_LOCALE',value:'id',url:base}]);
 const page=await ctx.newPage();page.setDefaultTimeout(10000);const errors=[],writes=[],restricted=[];page.on('pageerror',e=>errors.push(e.message));
 let data={instance:{nodeId:'fixture',vmId:'103',hostname:'coba-test-1',status:'ERROR',sellerVmId:'job',ipAddress:'192.168.1.101',specs:{vcpu:2,ramMb:4096,diskGb:50},node:{name:'id',type:'PROXMOX'}},provisioning:{id:'job',status:'FAILED',stage:'PROVISION_ACCESS',canRetry:true,error:'Akses RDP/NAT belum terkonfirmasi.'},capabilities:{start:false,stop:false,restart:false,console:false},activity:[]};
 await ctx.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),p=u.pathname;const reply=x=>route.fulfill({contentType:'application/json',body:JSON.stringify(x)});
 if(p.startsWith('/api/')){
 if(p==='/api/realtime/stream')return route.fulfill({status:204});
 if(p==='/api/auth/me')return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
 if(p==='/api/auth/refresh')return reply({});
 if(p==='/api/auth/profile/completion')return reply({complete:true,missing:[]});
 if(r.method()==='POST'&&p.endsWith('/seller-vms/job/retry')){writes.push(p);data.provisioning={...data.provisioning,status:'QUEUED',error:null,canRetry:false};data.instance.status='CREATING';return reply({job:data.provisioning});}
 if(!['GET','HEAD'].includes(r.method())){writes.push(p);return route.fulfill({status:409,contentType:'application/json',body:'{}'});}
 if(p.endsWith('/dashboard'))return reply(data);
 if(/\/(network|firewall|reinstall\/options)$/.test(p)){restricted.push(p);return route.fulfill({status:409,contentType:'application/json',body:'{}'});}
 if(p.includes('notifications'))return reply({items:[],count:0});return reply({});}
 return u.origin===base?route.continue():route.abort();});
 await page.goto(`${base}/seller/nodes/fixture/vms/103`,{waitUntil:'networkidle'});
 await page.getByText('Akses RDP/NAT belum terkonfirmasi.').waitFor();
 await page.screenshot({path:`${out}/failed-${width}.png`,fullPage:true});
 for(const tab of ['network','firewall','reinstall','upgrade','console']){await page.evaluate(hash=>{location.hash=hash},tab);await page.waitForTimeout(100);}
 assert.deepEqual(restricted,[]);assert.deepEqual(writes,[]);
 await page.getByRole('button',{name:'Coba lagi',exact:true}).click();
 await page.waitForFunction(()=>!document.body.innerText.includes('Akses RDP/NAT belum terkonfirmasi.'));
 assert.deepEqual(writes,['/api/seller/nodes/fixture/seller-vms/job/retry']);assert.equal(await page.getByRole('button',{name:'Coba lagi',exact:true}).count(),0);
 data.provisioning={id:'job',status:'READY',stage:'READY',canRetry:false,error:null};data.instance.status='RUNNING';data.instance.publicAccess={host:'103.157.146.167',loginPort:10101,loginProtocol:'RDP'};data.capabilities={start:false,stop:true,restart:true,console:true};
 await page.getByRole('button',{name:'Muat ulang status',exact:true}).click();await page.getByText('103.157.146.167:10101',{exact:true}).first().waitFor();
 await page.evaluate(()=>{location.hash='overview'});await page.waitForTimeout(100);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:`${out}/ready-${width}.png`,fullPage:true});assert.deepEqual(errors,[]);await ctx.close();console.log('PASS',width);
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
