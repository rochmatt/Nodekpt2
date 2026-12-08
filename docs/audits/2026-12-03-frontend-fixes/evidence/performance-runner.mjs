import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import {startFlow} from './node_modules/lighthouse/core/index.js';
const out='/tmp/nodekpt-ui-fixes-20261203/performance-final';fs.mkdirSync(out,{recursive:true});const report=[];
const scenarios=[];
for(const[surface,path]of[['home','/'],['catalog','/marketplace']])for(let run=1;run<=3;run++)for(const[version,port]of[['before',3000],['after',3259]])scenarios.push([`${surface}-${version}-${run}`,`http://127.0.0.1:${port}`,path]);
for(const[name,base,path]of scenarios){
 let quota=await fetch('http://127.0.0.1:4000/api/public/site-design',{signal:AbortSignal.timeout(15000)});
 while(Number(quota.headers.get('ratelimit-remaining'))<70){console.log(JSON.stringify({waitingForApiQuota:true,seconds:quota.headers.get('ratelimit-reset')}));await new Promise(r=>setTimeout(r,Math.min(60000,Math.max(1000,Number(quota.headers.get('ratelimit-reset'))*1000))));quota=await fetch('http://127.0.0.1:4000/api/public/site-design',{signal:AbortSignal.timeout(15000)});}
 const browser=await puppeteer.launch({executablePath:'/root/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const deadline=setTimeout(()=>{console.log(JSON.stringify({name,timeout:true}));browser.process()?.kill('SIGTERM');},120000);
 try{const page=await browser.newPage();await page.setRequestInterception(true);page.on('request',r=>{if(r.isInterceptResolutionHandled())return;['GET','HEAD','OPTIONS'].includes(r.method())?r.continue():r.respond({status:204,body:''});});
 const flow=await startFlow(page,{name,flags:{onlyCategories:['performance'],formFactor:'mobile',locale:'en-US',maxWaitForLoad:45000,disableStorageReset:true}});
 await flow.navigate(base+path);const result=await flow.createFlowResult(),lhr=result.steps[0].lhr;fs.writeFileSync(out+`/lighthouse-${name}.json`,JSON.stringify(lhr,null,2));
 const ids=['first-contentful-paint','largest-contentful-paint','speed-index','total-blocking-time','cumulative-layout-shift','total-byte-weight','unused-javascript','unused-css-rules','document-latency-insight','lcp-discovery-insight','image-delivery-insight','dom-size-insight'];
 const metrics={name,path,version:lhr.lighthouseVersion,settings:lhr.configSettings,score:lhr.categories.performance.score,warnings:lhr.runWarnings,error:lhr.runtimeError,audits:Object.fromEntries(ids.filter(k=>lhr.audits[k]).map(k=>[k,{value:lhr.audits[k].numericValue,display:lhr.audits[k].displayValue,score:lhr.audits[k].score,details:lhr.audits[k].details}]))};report.push(metrics);fs.writeFileSync(out+'/performance-results.json',JSON.stringify(report,null,2));console.log(JSON.stringify({name,score:metrics.score,error:metrics.error,metrics:Object.fromEntries(ids.filter(k=>metrics.audits[k]).map(k=>[k,metrics.audits[k].display||metrics.audits[k].value]))}));
 }catch(e){report.push({name,error:e.message});fs.writeFileSync(out+'/performance-results.json',JSON.stringify(report,null,2));console.log(JSON.stringify({name,error:e.message}));}finally{clearTimeout(deadline);await browser.close().catch(()=>{});}
}
