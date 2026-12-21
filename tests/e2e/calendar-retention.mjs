// Look for sustained growth after the same four dates have already been opened.
import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
for(const [id,site] of Object.entries(process.env.PAIR==='1'?{C:process.env.C||'../originalC',D:'module-dist'}:{A:process.env.A,B:process.env.B||'dist',C:process.env.C||'module-dist'})){
 if(!site)continue
 process.env.SITE=site
 const a=await lab()
 try{
  const {p,frame,start,errors,c,metrics}=await a.open(1)
  await start()
  await p.locator('#mk-app-loader').waitFor({state:'hidden'})
  await p.waitForTimeout(1500)
  for(let j=1;j<=Number(process.env.CYCLES||30);j++){
   await frame().evaluate(async()=>{
    const api=window.RGCalendar?.api||window
    const buttons=api.document.querySelectorAll('#grafiks-scroller .pill')
    for(const day of [4,7,9,21]){
     const key=String(day).padStart(2,'0')+'.12.2026'
     const start=performance.now()
     buttons[day-1].click()
     while(api.__mkDutySummary?.rg?.date!==key){
      if(performance.now()-start>5000)throw Error('Date did not change')
      await new Promise(requestAnimationFrame)
     }
     await new Promise(requestAnimationFrame)
    }
   })
   if([1,3,10,20,30,45,60,Number(process.env.CYCLES||30)].includes(j)){
    await p.waitForTimeout(1200)
    await c.send('HeapProfiler.collectGarbage')
    const m=await metrics()
    console.log(JSON.stringify({id,days:j*4,heapMiB:+(m.JSHeapUsedSize/1048576).toFixed(3),
      nodes:m.Nodes,listeners:m.JSEventListeners,documents:m.Documents,frames:m.Frames}))
   }
  }
  assert.deepEqual(errors,[])
 }finally{await a.close()}
}
