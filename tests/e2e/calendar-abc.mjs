// Alternate the three builds, fresh profile per pair, SW and HTTP cache shared
// only between the cold and warm navigation of the very same pair.
import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const pairMode=process.env.PAIR==='1'
const audit=process.env.B9==='1'
const sites=audit?{A:process.env.A,...(process.env.D?{D:process.env.D}:{}),F:process.env.F||'module-dist'}:pairMode?{C:process.env.C||'../originalC',D:'module-dist'}:{A:process.env.A,B:process.env.B||'dist',C:process.env.C||'module-dist'}
assert(pairMode||sites.A,'Set A to the original build directory')
const labs=[]
const rate=Number(process.env.RATE||4),runs=Number(process.env.RUNS||20)
const round=x=>Math.round(x*100)/100
const mb=bytes=>round(bytes/1048576)
async function measure([id,a],i){
 let {ctx,p,c,errors}=await a.open(rate,{serviceWorkers:'allow'},true)
 const metrics=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
 const frame=()=>p.frames().find(f=>f.url().includes('kalendars/index'))||p.mainFrame()
 const bc=await a.browser.newBrowserCDPSession()
 const gc=async()=>{await c.send('HeapProfiler.collectGarbage');return metrics()}
 const rows=[]
 try{
  await ctx.addInitScript(()=>{
   if(window!==top)return
   const mark=window.__marks={}
   function check(){
    const d=window.RGCalendar?.root||document.getElementById('calIframe')?.contentDocument
    if(!d?.querySelector('#grafiks-list .card'))return requestAnimationFrame(check)
    mark.cards??=performance.now()
    const l=document.getElementById('mk-app-loader')
    if(!l || l.style.opacity==='0'||l.style.display==='none') mark.fade??=performance.now()
    if(mark.fade && (!l||getComputedStyle(l).opacity<1||l.style.display==='none'))mark.visible??=performance.now()
    if(mark.visible && (!l||l.style.display==='none') && !d.documentElement.classList.contains('mk-schedule-booting')){
     const el=d.querySelectorAll('#grafiks-scroller .pill')[3]
     if(el?.getClientRects().length && getComputedStyle(el).pointerEvents!=='none'){
      mark.interactive=performance.now()
      return
     }
    }
    requestAnimationFrame(check)
   }
   document.addEventListener('DOMContentLoaded',check,{once:true})
  })
  let paint=0
  for(const mode of ['cold','warm']){
   if(mode==='warm'){
    // Preserve Cache Storage, the HTTP cache and localStorage. A new
    // renderer prevents cross-navigation CDP duration counter resets.
    await p.close()
    p=await ctx.newPage()
    p.on('pageerror',e=>errors.push(e.message))
    c=await ctx.newCDPSession(p)
    await c.send('Performance.enable')
    await c.send('Network.enable')
    await c.send('Emulation.setCPUThrottlingRate',{rate})
   }
   c.on('Tracing.dataCollected',({value})=>{
    for(const ev of value)if(ev.name==='Paint' && ev.ph==='X')paint+=ev.dur/1000
   })
   const base=await metrics()
   paint=0
   await c.send('Tracing.start',{categories:'devtools.timeline',transferMode:'ReportEvents'})
   await p.goto(a.origin+'/',{waitUntil:'domcontentloaded'})
   await p.waitForFunction(()=>window.__marks.interactive,null,{timeout:16000})
   const time=await p.evaluate(()=>performance.now())
   await p.waitForTimeout(Math.max(0,2600-time))
   const m=await metrics()
   const stamps=await p.evaluate(()=>({...window.__marks,observed:performance.now(),sw:!!navigator.serviceWorker.controller,
      count:(window.RGCalendar?.root||document.getElementById('calIframe').contentDocument).querySelectorAll('#grafiks-list .card').length,
      long:lt.length,maxTask:Math.max(0,...lt),module:!!window.RGCalendar}))
   const done=new Promise(resolve=>c.once('Tracing.tracingComplete',resolve))
   await c.send('Tracing.end')
   await done
   assert.equal(stamps.count,7)
   assert.equal(stamps.module,id==='C'||id==='D'||id==='F')
   if(mode==='warm')assert.ok(stamps.sw)
   const mem=await gc()
   const {processInfo}=await bc.send('SystemInfo.getProcessInfo')
   const ps=execFileSync('ps',['-o','rss=','-p',processInfo.map(q=>q.id).join(',')],{encoding:'utf8'})
   const rss=round(ps.trim().split(/\s+/).reduce((s,v)=>s+Number(v),0)/1024)
   assert.ok(rss>0)
   assert(base.TaskDuration<0.1 && m.TaskDuration>base.TaskDuration)
   const delta=k=>m[k]-base[k]
   rows.push({initial:base.TaskDuration,final:m.TaskDuration,id,i,mode,rate,version:a.browser.version(),...stamps,rss,heap:mb(mem.JSHeapUsedSize),nodes:mem.Nodes,listeners:mem.JSEventListeners,
     main:round(delta('TaskDuration')*1000),style:delta('RecalcStyleCount'),styleMs:round(delta('RecalcStyleDuration')*1000),
     layouts:delta('LayoutCount'),layoutMs:round(delta('LayoutDuration')*1000),paintMs:round(paint)})
   if(mode==='cold')await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  }
  if(process.env.STARTUP_ONLY==='1'){
   assert.deepEqual(errors,[])
   for(const row of rows)console.log(JSON.stringify(row))
   return
  }
  async function phase(fn){
   const b=await metrics()
   await fn()
   const m=await metrics()
   return round(100*(m.TaskDuration-b.TaskDuration)/(m.Timestamp-b.Timestamp))
  }
  const warm=rows[1],wait=t=>p.waitForTimeout(t)
  warm.idle=await phase(()=>wait(800))
  const box=await frame().locator('#grafiks-list .card').first().boundingBox()
  assert.ok(box?.width)
  warm.hover=await phase(async()=>{
    for(let n=0;n<12;n++){
      await p.mouse.move(box.x+(n%2?box.width*0.5:-4),box.y+box.height/2)
      await wait(55)
    }
  })
  await p.mouse.move(1,1)
  const navigate=()=>p.evaluate(async()=>{
    const api=window.RGCalendar?.api||document.getElementById('calIframe').contentWindow
    const raf=()=>new Promise(requestAnimationFrame)
    const result=[]
    for(const day of [4,7,9,21]){
      const button=api.document.querySelectorAll('#grafiks-scroller .pill')[day-1]
      const t=performance.now()
      button.click()
      const key=String(day).padStart(2,'0')+'.12.2026'
      do{
        await raf()
        if(performance.now()-t>6000)throw Error('Date did not change')
      }while(api.__mkDutySummary?.rg?.date!==key)
      await raf()
      result.push(performance.now()-t)
    }
    return result
  })
  const times=await navigate()
  await wait(600)
  const before=await gc()
  times.push(...await navigate(),...await navigate())
  await wait(600)
  const after=await gc()
  warm.navs=times
  warm.nav=round(times.slice().sort((x,y)=>x-y)[5])
  warm.heapGrowth=mb(after.JSHeapUsedSize-before.JSHeapUsedSize)
  warm.nodeGrowth=after.Nodes-before.Nodes
  warm.listenerGrowth=after.JSEventListeners-before.JSEventListeners
  const tab=await ctx.newPage()
  await tab.bringToFront()
  warm.hiddenNative=await p.evaluate(()=>document.hidden)
  if(!warm.hiddenNative)for(const f of new Set([p.mainFrame(),frame()]))await f.evaluate(()=>{
    for(const [k,value] of Object.entries({visibilityState:'hidden',hidden:true})) Object.defineProperty(document,k,{configurable:true,value})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await wait(300)
  warm.background=await phase(()=>wait(900))
  assert.deepEqual(errors,[])
  for(const row of rows)console.log(JSON.stringify(row))
 }finally{await bc.detach();await ctx.close()}
}
try{
 for(const [id,root] of Object.entries(sites)){process.env.SITE=root;labs.push([id,await lab()])}
 for(let i=Number(process.env.START||0);i<runs;i++){
  const order=[...labs]
  if(order.length>2)order.push(...order.splice(0,Math.floor(i/2)%order.length))
  if(i%2)order.reverse()
  for(const pair of order)await measure(pair,i)
 }
}finally{for(const [,a] of labs)await a.close()}
