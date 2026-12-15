import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {precomputeFatigue} from '../../cloudflare/minka-api/src/fatigue.js';
// RATE=4 node tests/e2e/perf-idle.mjs <built localhost port> [other port]
// DAY_TEST=1 instead advances the clock in 30-minute jumps. This is a
// rollover and resume test, not a way to measure a full day of CPU time.
const dayTest=process.env.DAY_TEST==='1';
const now = Date.parse('2026-09-24T10:30:00+03:00');
const names=['ALPHA TEST','BETA TEST','GAMMA TEST','DELTA TEST'];
const days=Array.from({length:30},(_,i)=>({date:String(i+1).padStart(2,'0')+'.09.2026',workers:names.map(name=>({name,shift:'24',startTime:'08:00',endTime:'08:00'}))}));
const schedule={knownCarryovers:{},radiographers:{'SEPTEMBRIS 2026':days},radiologists:{'SEPTEMBRIS 2026':days.map(d=>({...d,workers:d.workers.slice(0,2)}))}};
const habit=Object.fromEntries(names.map(name=>[name,[4,3,2,1]]));
const preAt=now=>precomputeFatigue({schedule,deptDays:{},plans:{},habit,now});
const pre=preAt(now);
const tomorrow=dayTest?preAt(now+86400000):pre;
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
 await new Promise(r=>setTimeout(r,80));body=Date.now()>=${now+21.5*3600000}?${JSON.stringify(tomorrow)}:${JSON.stringify(pre)};
}else if(url.pathname==='/api/schedule'){await new Promise(r=>setTimeout(r,120));body=schedule;}`);
assert(fixture.includes('local-fixture-only') && fixture.includes('await new Promise(r=>setTimeout(r,80))'));
// PAIRED=1 starts isolated contexts together, under the same machine load.
async function run(port){
const ctx=await b.newContext({timezoneId:'Europe/Riga',viewport:{width:1440,height:900}});
await ctx.addInitScript({content:fixture+`
window.__hits=0; const mockFetch=window.fetch;
window.__intervalCalls=0;
const originalInterval=window.setInterval;
window.setInterval=function(fn,...args){
 if(typeof fn!=='function')return originalInterval.call(this,fn,...args);
 return originalInterval.call(this,function(...a){window.__intervalCalls++;return fn.apply(this,a)},...args);
};
window.fetch=(...args)=>{window.__hits++;return mockFetch(...args)};
`});
await ctx.addInitScript(({time,dayTest})=>{
 if(!dayTest){const d=Date; window.Date=class extends d{constructor(...a){super(...(a.length?a:[time+performance.now()]))}static now(){return time+Math.floor(performance.now())}};}
 if(top!==window)return;
 sessionStorage.setItem('rgFlowSeen','1');
 document.addEventListener('DOMContentLoaded',()=>{
  const el=document.querySelector('#mk-app-loader');
  new MutationObserver(()=>{if(el.style.display==='none')window.revealed??=Math.round(performance.now())}).observe(el,{attributes:true});
 });
},{time:now,dayTest});
const p=await ctx.newPage(); const c=await ctx.newCDPSession(p);
if(dayTest){
 await p.clock.install({time:new Date(now)});
 await p.clock.resume();
}
const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,100)));
await c.send('Performance.enable');await c.send('Emulation.setCPUThrottlingRate',{rate:+process.env.RATE||1});
const met=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));

await p.goto('http://127.0.0.1:'+port+'/',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.revealed,null,{timeout:15000});
await p.waitForTimeout(10000);
const frame=p.frame({url:/kalendars\/index/});
const vis=async hidden=>Promise.all([p,frame].map(f=>f.evaluate(hidden=>{
 for (const [k,v] of Object.entries({hidden,visibilityState:hidden?'hidden':'visible'}))
   Object.defineProperty(document,k,{configurable:true,get:()=>v});
 document.dispatchEvent(new Event('visibilitychange'));
},hidden)));
const hits=async()=>await p.evaluate(()=>window.__hits)+await frame.evaluate(()=>window.__hits);
const calls=async()=>await p.evaluate(()=>window.__intervalCalls)+await frame.evaluate(()=>window.__intervalCalls);
const live=async()=>frame.evaluate(()=>[document.querySelectorAll('#grafiks-list .card').length,document.querySelector('.duty-timer .val, .sl-ts-rem')?.textContent||'',window.__activeDateStr]);
async function sample(state,ms){
 await c.send('HeapProfiler.collectGarbage');
 const from=await hits(),intervals=await calls(),a=await met(),t0=Date.now();
 await p.waitForTimeout(ms);
 const m=await met(), t=Date.now()-t0;
 const row={port,state,t,hits:await hits()-from,intervalCalls:await calls()-intervals};
 for(const k of ['ThreadTime','ProcessTime','TaskDuration','ScriptDuration','RecalcStyleDuration','LayoutDuration','LayoutCount','RecalcStyleCount'])row[k]=+((m[k]-a[k])*(k.endsWith('Count')?1:1000)).toFixed(2);
 await c.send('HeapProfiler.collectGarbage');
 const end=await met();
 console.log(JSON.stringify({...row,heapKiB:Math.round(end.JSHeapUsedSize/1024),nodes:end.Nodes,listeners:end.JSEventListeners,live:await live(),errors}));
}
assert(await p.evaluate(()=>!!navigator.serviceWorker.controller),'No active service worker');
if(dayTest){
 for(let step=1;step<=48;step++){
  // Cross midnight and the 08:00 shift change with a hidden window.
  if(step%6===5 || step===27 || step===43)await vis(true);
  await p.clock.fastForward(1800000);
  if(step%6===0 || step===28 || step===44)await vis(false);
  await p.waitForTimeout(500);
  if(step%6===0){
   await sample('hour-'+step/2,1200);
   const [cards,clock,date]=await live();
   assert(cards>0 && clock && date===(step<43?'24.09.2026':'25.09.2026'),JSON.stringify({cards,clock,date}));
  }
 }
}else{
 await sample('visible',24000);
 await vis(true);
 await sample('hidden',24000);
 // Once the existing 60-second inactivity cutoff has passed, measure
 // an additional quiet window separately from the initial animation.
 if(process.env.LONG_IDLE==='1'){
  await p.waitForTimeout(5000);
  await sample('hidden-rest',30000);
 }
 await vis(false);
 await p.waitForTimeout(9000);
 await sample('rest',30000);
}
assert.deepEqual(errors,[]);
await ctx.close();
}
if(process.env.PAIRED==='1')await Promise.all(ports.map(run));
else for(const port of ports)await run(port);
}finally{await b.close()}
