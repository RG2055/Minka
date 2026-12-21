// Alternate build order to expose system load drift between sequential suites.
import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
const roots={A:process.env.BASELINE,F:process.env.SITE||'dist'}
assert(roots.A,'Provide BASELINE')
const rate=Number(process.env.RATE||1)
for(let i=0;i<Number(process.env.RUNS||5);i++){
 for(const v of (i%2?'FA':'AF')){
  process.env.SITE=roots[v]
  const a=await lab()
  try{
   const {p,frame,start,errors,metrics,c}=await a.open(rate)
   const cold=await start()
   await p.waitForTimeout(600)
   const coldCPU=1000*(await metrics()).TaskDuration
   const warm=await start()
   await p.waitForTimeout(1000)
   const f=frame()
   async function phase(fn){
    const t=Date.now(),m=await metrics()
    await fn()
    const n=await metrics()
    return {ms:Date.now()-t,cpu:1000*(n.TaskDuration-m.TaskDuration),layouts:n.LayoutCount-m.LayoutCount}
   }
   const dates=await phase(async()=>{
    for(let d=1;d<=16;d++){
     await f.locator('#grafiks-scroller .pill').nth(d-1).click()
     await f.waitForFunction(d=>window.__mkDutySummary?.rg?.date===String(d).padStart(2,'0')+'.12.2026',d)
    }
   })
   const candy=await phase(async()=>{
    for(let j=0;j<6;j++)for(const visible of [true,false]){
     await f.evaluate(()=>document.querySelector('.mk-cl-candy').click())
     await f.waitForFunction(visible=>!!document.querySelector('.sw-candy')===visible,visible)
     await p.waitForTimeout(150)
    }
   })
   await c.send('HeapProfiler.collectGarbage')
   const m=await metrics()
   assert.deepEqual(errors,[])
   console.log(JSON.stringify({v,i,rate,cold,warm,coldCPU,dates,candy,nodes:m.Nodes,listeners:m.JSEventListeners}))
  }finally{await a.close()}
 }
}
