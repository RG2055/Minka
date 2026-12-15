// Run against scripts/local-audit-server.mjs only. No real API, credentials, or staff data.
import {chromium} from 'playwright';
import {precomputeFatigue} from '../../cloudflare/minka-api/src/fatigue.js';
import assert from 'node:assert/strict';
const [base, runs='1', mode='cold,warm,missing,changed', rate='4'] = process.argv.slice(2);
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const now = Date.parse('2026-09-24T10:30:00+03:00');
const names=['ALPHA TEST','BETA TEST','GAMMA TEST','DELTA TEST'];
const days=Array.from({length:30},(_,i)=>({date:String(i+1).padStart(2,'0')+'.09.2026',workers:names.map(name=>({name,shift:'24',startTime:'08:00',endTime:'08:00'}))}));
const schedule={knownCarryovers:{},radiographers:{'SEPTEMBRIS 2026':days},radiologists:{'SEPTEMBRIS 2026':days.map(d=>({...d,workers:d.workers.slice(0,2)}))}};
const habit=Object.fromEntries(names.map(name=>[name,[4,3,2,1]]));
const pre=precomputeFatigue({schedule,deptDays:{},plans:{},habit,now});
const browser=await chromium.launch(process.env.PERF_CHROME ? {channel:'chrome'} : {});
console.error(browser.version());
try {
for(let n=0;n<+runs;n++) for(const scenario of mode.split(',')){
 const ctx=await browser.newContext({viewport:{width:1440,height:900},timezoneId:'Europe/Riga'});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!==base)return r.abort();
  if(!/\/(fatigue|calendar|__fixture)\.js$/.test(u.pathname))return r.continue();
  const response=await r.fetch(); let body=await response.text();
  if(u.pathname==='/__fixture.js'){
   body=body.replace("if(url.pathname.includes('/api/schedule'))body=schedule;",`
   if(url.pathname==='/api/fatigue'){
     window.probe.fetch++; await new Promise(r=>setTimeout(r,80));
     if('${scenario}'==='missing')throw Error('offline');
     body=${JSON.stringify(pre)};
   }else if(url.pathname==='/api/schedule'){
     await new Promise(r=>setTimeout(r,120)); body=schedule;
     if('${scenario}'==='changed')body.radiographers['SEPTEMBRIS 2026'][23].workers[0].name='NEW TEST';
   }`);
  } else body=body.replace('let local=null;\n    const model=p?', 'if(p)window.probe.pre++;let local=null;\n    const model=p?')
    .replace('const settings={...sleepAssumptions(workerName),...overrides};','window.probe.local++;const settings={...sleepAssumptions(workerName),...overrides};')
    .replace('if(models.has(key))return models.get(key);','$&window.probe.build++;')
    .replace('function g_updateList() {','$& window.probe.list++;')
    .replace('function buildSideScheduleIndex(sourceStore, selectedDateStr, now) {','$& window.probe.side++;')
    .replace('function getMonthHoursForWorker(workerName, isRd) {','$& window.probe.month++;');
  await r.fulfill({response,body});
 });
 await ctx.addInitScript(({scenario,schedule,pre})=>{
  window.probe={fetch:0,pre:0,local:0,build:0,store:0,list:0,side:0,month:0};
  document.addEventListener('minka:storeReady',()=>window.probe.store++);
  if(window===top){
   if(['warm','changed'].includes(scenario)) {
    // Init scripts run before the synthetic server installs its storage namespace.
    localStorage.setItem('minka:audit:minka_schedule_cache_v3',JSON.stringify(schedule));
    localStorage.setItem('minka:audit:minkaFatigueV1',JSON.stringify(pre));
   }
   window.addEventListener('message',e=>{if(e.data?.type==='minka:appReady')window.probe.ready??=Math.round(performance.now())});
   new PerformanceObserver(es=>{for(const e of es.getEntries())window.probe.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
   new PerformanceObserver(es=>{for(const e of es.getEntries())if(!e.hadRecentInput)window.probe.cls=(window.probe.cls||0)+e.value}).observe({type:'layout-shift',buffered:true});
  }
 },{scenario,schedule,pre});
 const p=await ctx.newPage();await p.clock.setFixedTime(new Date(now));
 if(process.env.DEBUG_PROBE)p.on('console',m=>{if(m.type()!=='error')console.error(m.text().slice(0,150))});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:+rate});
 await p.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.probe?.ready,null,{timeout:15000}).catch(async e=>{console.error(errors,await p.evaluate(()=>[window.probe,document.querySelector('#calIframe')?.src,document.querySelector('#calIframe')?.contentWindow.probe,document.body.innerText.slice(0,100)]));throw e});
 await p.waitForTimeout(2100);
 const m=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
 const result=await p.evaluate(()=>{
   const f=document.querySelector('#calIframe').contentWindow;
   return {ready:window.probe.ready,lcp:window.probe.lcp,cls:window.probe.cls||0,...f.probe,match:f.__fatigue.inputsDigest(f.__fatigue.preDay())===JSON.parse(localStorage.getItem('minkaFatigueV1'))?.rev,
      cards:f.document.querySelectorAll('#grafiks-list .card').length,changed:!!f.document.querySelector('[data-worker="NEW TEST"]'),scores:[...f.document.querySelectorAll('.mk-side-card[data-fat-score]')].map(e=>e.dataset.fatScore)};
 });
 console.log(JSON.stringify({scenario,n,...result,task:Math.round(m.TaskDuration*1000),style:Math.round(m.RecalcStyleDuration*1000),layout:Math.round(m.LayoutDuration*1000),script:Math.round(m.ScriptDuration*1000),errors}));
 assert(!errors.length && result.cards>=4);
 if(scenario==='changed')assert(result.changed);
 if(scenario==='missing')assert(result.build>0);
 if(scenario==='warm')assert(result.match && result.build===0 && result.fetch===0 && result.pre>0);
 if(scenario==='cold')assert(result.match && result.fetch===1 && result.pre>0);
 if(process.env.CHECK_PERF && ['cold','warm'].includes(scenario))assert(result.store===1 && result.list===1 && result.build===0);
 await ctx.close();
}
}finally{await browser.close()}
