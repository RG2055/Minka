// Independent reproduction, fresh browser per pair. No DevTools tracing.
import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
process.env.SITE||='module-dist'
for(let i=0;i<Number(process.env.RUNS||20);i++){
 const app=await lab()
 try{
  const {p,ctx,start,errors}=await app.open(1,{serviceWorkers:'allow'},true)
  await ctx.addInitScript(()=>{
   window.framesOverBudget=[]
   if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
    new PerformanceObserver(l=>{
     for(const e of l.getEntries()){
      framesOverBudget.push({
        start:e.startTime,ms:e.duration,block:e.blockingDuration,
        layout:e.styleAndLayoutStart?e.startTime+e.duration-e.styleAndLayoutStart:0,
        scripts:e.scripts.map(s=>[s.sourceURL.replace(location.origin,''),s.sourceFunctionName,s.duration,s.forcedStyleAndLayoutDuration])
      })
     }
    }).observe({type:'long-animation-frame',buffered:true})
   }
   function ready(){
    const d=window.RGCalendar?.root
    if(document.getElementById('mk-app-loader')?.style.display==='none'&&
       d?.querySelector('#grafiks-list .card')&&!d.documentElement.classList.contains('mk-schedule-booting')&&
       d.querySelectorAll('#grafiks-scroller .pill')[3]?.getClientRects().length){
     window.readyAt=performance.now()
    }else requestAnimationFrame(ready)
   }
   document.addEventListener('DOMContentLoaded',ready,{once:true})
  })
  for(const mode of ['cold','warm']){
   const q=mode==='cold'?p:await ctx.newPage()
   if(mode==='cold')await start()
   else await q.goto(app.origin+'/',{waitUntil:'domcontentloaded'})
   await q.waitForFunction(()=>window.readyAt)
   const delay=await q.evaluate(()=>Math.max(0,2600-performance.now()))
   await q.waitForTimeout(delay)
   const data=await q.evaluate(()=>({readyAt,framesOverBudget,lt,visible:document.visibilityState,count:RGCalendar.root.querySelectorAll('#grafiks-list .card').length}))
   assert.equal(data.visible,'visible')
   assert.equal(data.count,7)
   assert.deepEqual(errors,[])
   console.log(JSON.stringify({i,mode,...data}))
   await q.close()
  }
 }finally{await app.close()}
}
