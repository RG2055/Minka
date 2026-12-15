import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {precomputeFatigue} from '../../cloudflare/minka-api/src/fatigue.js';
const now = Date.parse('2026-09-24T10:30:00+03:00');
const names=['ALPHA TEST','BETA TEST','GAMMA TEST','DELTA TEST'];
const days=Array.from({length:30},(_,i)=>({date:String(i+1).padStart(2,'0')+'.09.2026',workers:names.map(name=>({name,shift:'24',startTime:'08:00',endTime:'08:00'}))}));
const schedule={knownCarryovers:{},radiographers:{'SEPTEMBRIS 2026':days},radiologists:{'SEPTEMBRIS 2026':days.map(d=>({...d,workers:d.workers.slice(0,2)}))}};
const habit=Object.fromEntries(names.map(name=>[name,[4,3,2,1]]));
const pre=precomputeFatigue({schedule,deptDays:{},plans:{},habit,now});
// Serve dist/ on loopback. Keep the actual service worker and HTTP cache
// active. Only the API is mocked. RATE=4 simulates a slower CPU.
const ports=process.argv.slice(2);
assert(ports.length && ports.every(p=>/^\d+$/.test(p)&&+p>0&&+p<=65535),'Pass local port(s) serving the Pages build');
const b=await chromium.launch({channel:'chrome',args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
try {
console.error(b.version());
let fixture=fs.readFileSync(new URL('../../scripts/local-audit-server.mjs', import.meta.url),'utf8').split('const fixture=String.raw`')[1].split(';`')[0].replace('delete Navigator.prototype.serviceWorker;','').replace('if(url.origin===location.origin)',"if(!navigator.onLine && url.origin!==location.origin)throw Error('offline'); if(url.origin===location.origin)")+';';
fixture=fixture.replace("if(url.pathname.includes('/api/schedule'))body=schedule;", `
if(url.pathname==='/api/fatigue'){
 await new Promise(r=>setTimeout(r,80));body=${JSON.stringify(pre)};
}else if(url.pathname==='/api/schedule'){await new Promise(r=>setTimeout(r,120));body=schedule;}`);
assert(fixture.includes('local-fixture-only') && fixture.includes('await new Promise(r=>setTimeout(r,80))'));
for(const port of ports){
const ctx=await b.newContext({timezoneId:'Europe/Riga',viewport:{width:1440,height:900}});
await ctx.addInitScript({content:fixture});
await ctx.addInitScript(({time})=>{
 const d=Date; window.Date=class extends d{constructor(...a){super(...(a.length?a:[time+performance.now()]))}static now(){return time+Math.floor(performance.now())}};
 if(top!==window)return;
 sessionStorage.setItem('rgFlowSeen','1');
 document.addEventListener('DOMContentLoaded',()=>{
  const el=document.querySelector('#mk-app-loader');
  new MutationObserver(()=>{if(el.style.display==='none')window.revealed??=Math.round(performance.now())}).observe(el,{attributes:true});
 });
 window.onmessage=e=>{if(e.data?.type==='minka:appReady')window.ready??=performance.now()};
 new PerformanceObserver(e=>window.lcp=e.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true});
},{time:Date.parse('2026-09-24T10:30:00+03:00')});
const p=await ctx.newPage(); const c=await ctx.newCDPSession(p);
await ctx.addInitScript(()=>{
  window.__perfLong=[];
  new PerformanceObserver(es=>{
    for(const entry of es.getEntries())window.__perfLong.push(Math.round(entry.duration));
  }).observe({type:'longtask',buffered:true});
});
const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,100)));
await c.send('Performance.enable');await c.send('Emulation.setCPUThrottlingRate',{rate:+process.env.RATE||1});
const met=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
const phases = (process.env.PERF_SCENARIOS || 'first,populate,warm,warm,warm,offline').split(',');
for(const scenario of phases){
 if(scenario==='offline')await ctx.setOffline(true);

 await p.goto('http://127.0.0.1:'+port+'/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.ready,null,{timeout:13000}).catch(()=>{});
 await p.waitForTimeout(2400);
 const m=await met();
 const r=await p.evaluate(async()=>{
 const f=document.querySelector('#calIframe')?.contentWindow;
 const reg=await navigator.serviceWorker.getRegistration();
 const cache=await caches.keys();
 const keys=cache.length?await (await caches.open(cache.at(-1))).keys():[];
 const reqs=[...performance.getEntriesByType('resource'),...f.performance.getEntriesByType('resource')].filter(e=>e.name.startsWith(location.origin));
 return {longest:Math.max(0,...window.__perfLong),longTasks:window.__perfLong.length,
   cardsScored:[...f.document.querySelectorAll('.mk-side-card[data-fat-score]')].map(e=>e.dataset.fatScore),
   shown:window.revealed,ready:Math.round(window.ready),lcp:window.lcp,sw:!!navigator.serviceWorker.controller,preload:reg&&await reg.navigationPreload.getState(),cached:keys.length,api:keys.filter(k=>k.url.includes('/api/')).length,resources:reqs.length,network:reqs.filter(e=>e.transferSize>0).length,cards:f.document.querySelectorAll('#grafiks-list .card').length,header:!!f.document.querySelector('#hxTop'),loaded:!!f.MinkaMonthCal};
 });
 assert(r.shown>0 && r.cards>=4 && r.loaded && r.header && r.api===0 && !errors.length);
 if(scenario==='offline')assert(r.network===0 && r.sw);
 console.log(JSON.stringify({port,scenario,...r,task:Math.round(m.TaskDuration*1000),
   script:Math.round(m.ScriptDuration*1000),style:Math.round(m.RecalcStyleDuration*1000),
   layout:Math.round(m.LayoutDuration*1000),heap:Math.round(m.JSHeapUsedSize/1024),errors:errors.slice(0,3)}));
 if(scenario==='populate')console.error(await c.send('Page.getInstallabilityErrors'));
}
await ctx.close()
}
} finally { await b.close(); }
