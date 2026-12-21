import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
// A hit-test still succeeded when a warm-up made BOTH columns disappear.
for(const site of [process.env.B||'dist','module-dist']){
 process.env.SITE=site
 const a=await lab()
 try{
  const {p,frame,start,errors,ctx}=await a.open(1,{viewport:{width:1280,height:720}})
  await ctx.addInitScript(()=>localStorage.setItem('mk_header_appearance_v1',JSON.stringify({background:'riga',palette:'peach',daily:false})))
  await start()
  await p.waitForTimeout(2100)
  for(const [width,height] of [[1366,768],[1440,900],[1680,920]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(780)
  }
  if(site==='module-dist'){
   assert.equal(await p.locator('#nsPanelContent .ns-panel-head').count(),0)
   await p.evaluate(()=>RGCalendar.send({type:'nsWarm'}))
  }
  let warm=0
  for(let i=0;i<32;i++){
   const r=await frame().evaluate(()=>{
    const d=window.RGCalendar?.root||document
    const ns=d.getElementById('nsOverlay')
    return {unparked:!ns.classList.contains('ns-parked'),visibility:getComputedStyle(ns).visibility,
     count:d.querySelectorAll('.side-panel .mk-side-card').length}
   })
   if(r.unparked)warm++
   const png=PNG.sync.read(await p.screenshot({clip:{x:0,y:202,width:1680,height:94}}))
   let left=0,right=0
   for(let j=0;j<png.data.length;j+=4){
    if(png.data[j]<=95)continue
    const x=(j/4)%1680
    if(x>=18 && x<226)left++
    if(x>=1454 && x<1662)right++
   }
   console.log(JSON.stringify({site,i,...r,left,right}))
   assert.ok(left>150 && right>150)
   assert.equal(r.visibility,'hidden')
   await p.waitForTimeout(120)
  }
  assert.ok(warm>0)
  assert.deepEqual(errors,[])
 }finally{await a.close()}
}
