// Local browser fixtures only: no real VM is deleted or retried.
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || '/tmp/nodekpt-client-balances-browser/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3217';
if (!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw Error('Local preview required');
const out = process.env.QA_REPORT_DIR || '/tmp/nodekpt-inline-vm-progress';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const locale of (process.env.QA_LOCALES || 'id,en').split(',')) for (const width of (process.env.QA_WIDTHS || '1440,390,320').split(',').map(Number)) {
      const t = require(`../messages/${locale}.json`).sellerVmCreate;
      const tt = require(`../messages/${locale}.json`).sellerVmTerminate;
      const ctx = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await ctx.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: base }]);
      const page = await ctx.newPage(); page.setDefaultTimeout(20000);
      const errors = [], writes = []; let job = null, deleted = false;
      page.on('pageerror', e => errors.push(e.message));
      await ctx.route('**/*', route => {
        const r = route.request(), u = new URL(r.url()), p = u.pathname;
        const reply = (x,status=200) => route.fulfill({ status, contentType:'application/json', body:JSON.stringify(x) });
        if (p.startsWith('/api/')) {
          if(p==='/api/realtime/stream') return route.fulfill({status:204});
          if(p==='/api/auth/me') return reply({user:{id:'preview',name:'Preview',role:'SELLER',email:'preview@example.invalid',isVerified:true,twoFactorEnabled:true,profileCompletedAt:'2026-11-01',onboardingEnforced:false},permissions:[],session:{expiresAt:new Date(Date.now()+7200000).toISOString(),idleMs:7200000}});
          if(p==='/api/auth/profile/completion') return reply({complete:true,missing:[]});
          if(r.method()==='POST') {
            if(p.endsWith('/terminate') || p.endsWith('/seller-vms/job/retry')) writes.push(p);
            if(p.endsWith('/terminate')) {job={id:'job',hostname:'test-vm',vmId:'105',status:'QUEUED',stage:'TERMINATE_QUEUED'}; return reply({jobId:job.id,status:job.status,stage:job.stage},202);}
            if(p.endsWith('/seller-vms/job/retry')) {job={...job,status:'QUEUED',canRetry:false,error:null};return reply({job});}
            return reply({});
          }
          if(p.endsWith('/seller-vms')) return reply({jobs:job?[job]:[]});
          if(p.endsWith('/dashboard')) return deleted ? reply({error:'VM not found'},404) : reply({instance:{nodeId:'fixture',vmId:'105',hostname:'test-vm',status:'RUNNING',sellerVmId:'job',ipAddress:'192.168.1.101',specs:{vcpu:2,ramMb:4096,diskGb:50},node:{name:'Jakarta',type:'PROXMOX'}},provisioning:{id:'job',status:'READY',stage:'READY'},capabilities:{start:false,stop:true,restart:true,console:true},activity:[]});
          if(p.includes('notifications')) return reply({items:[],count:0});
          return reply({});
        }
        return u.origin===base?route.continue():route.abort();
      });
      const url=base+'/seller/nodes/fixture/vms/105';
      await page.goto(url,{waitUntil:'networkidle'});
      await page.getByRole('button',{name:tt.title,exact:true}).click();
      const dialog=page.getByRole('dialog');
      await dialog.locator('input:not([type="checkbox"])').fill('test-vm');
      await dialog.getByRole('checkbox').check();
      await dialog.getByRole('button',{name:tt.submit,exact:true}).click();
      await page.getByRole('heading',{name:t.operationDeleting,exact:true}).waitFor();
      assert.equal(new URL(page.url()).pathname,new URL(url).pathname);
      assert.equal(new URL(page.url()).searchParams.get('vmJob'),'job');
      await page.reload({waitUntil:'networkidle'});
      await page.getByRole('heading',{name:t.operationDeleting,exact:true}).waitFor();
      assert.equal(writes.length,1);
      job={...job,status:'FAILED',error:'Cleanup needs review',canRetry:true,stage:'TERMINATE_CLEANUP'};
      await page.getByRole('button',{name:t.refresh,exact:true}).click();
      await page.getByText('Cleanup needs review',{exact:true}).waitFor();
      await page.getByRole('button',{name:t.retry,exact:true}).click();
      await page.waitForFunction(()=>!document.body.innerText.includes('Cleanup needs review'));
      assert.equal(writes.length,2);
      deleted=true;job={...job,status:'DELETED',stage:'DELETED',vmId:null,canRetry:false};
      await page.getByRole('heading',{name:t.operationDeleted,exact:true}).waitFor();
      assert.equal(new URL(page.url()).pathname,new URL(url).pathname);
      assert.equal(await page.getByRole('link',{name:t.operationOpenVm,exact:true}).count(),0);
      await page.reload({waitUntil:'networkidle'});
      await page.getByRole('heading',{name:t.operationDeleted,exact:true}).waitFor();
      assert.equal(writes.length,2);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:`${out}/deleted-${locale}-${width}.png`,fullPage:true});
      assert.deepEqual(errors,[]);
      await page.getByRole('link',{name:t.backToVms,exact:true}).click();
      await page.waitForURL('**/seller/nodes?node=fixture&tab=seller-vms');
      await ctx.close();console.log('PASS termination',locale,width);
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
