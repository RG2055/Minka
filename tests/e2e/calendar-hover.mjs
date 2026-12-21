// Separate cursor work from one-off initializations scheduled during startup.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
for(const [id,site] of Object.entries({C:process.env.C||'../originalC',D:'module-dist'})){
 process.env.SITE=site
 const a=await lab()
 try{
  const {p,start,metrics,errors}=await a.open(4,{serviceWorkers:'allow'},true)
  await start()
  await p.waitForFunction(()=>document.querySelector('#mk-app-loader')?.style.display==='none')
  await p.waitForTimeout(10000)
  const box=await p.locator('#grafiks-list .card').first().boundingBox()
  assert.ok(box?.width)
  for(let i=0;i<20;i++){
   const before=await metrics()
   for(let j=0;j<12;j++){
    await p.mouse.move(box.x+(j%2?box.width*0.5:-4),box.y+box.height/2)
    await p.waitForTimeout(55)
   }
   const after=await metrics()
   const delta=k=>after[k]-before[k]
   console.log(JSON.stringify({id,i,mainPct:100*delta('TaskDuration')/delta('Timestamp'),layoutMs:1000*delta('LayoutDuration'),styleMs:1000*delta('RecalcStyleDuration'),scriptMs:1000*delta('ScriptDuration')}))
   await p.mouse.move(1,1)
   await p.waitForTimeout(250)
  }
  assert.deepEqual(errors,[])
 }finally{await a.close()}
}
