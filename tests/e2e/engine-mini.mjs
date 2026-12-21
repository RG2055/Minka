import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
const a=await lab()
try{
 const {p,ctx,start,errors}=await a.open(1)
 await start()
 await p.waitForTimeout(1600)
 await p.evaluate(()=>{
  const button=document.createElement('button')
  button.id='labPiP';button.textContent='Mini'
  button.style.cssText='position:fixed;inset:0 auto auto 0;z-index:2147483647'
  button.onclick=async()=>{
   const win=await RGPlatform.openMini((doc,signal)=>{
    doc.body.textContent='RG'
    signal.addEventListener('abort',()=>{window.miniReleased=true})
   })
   window.miniResult=win?.document.body.textContent||'unavailable'
   win?.close()
  }
  document.body.append(button)
 })
 await p.locator('#labPiP').click({timeout:5000})
 await p.waitForFunction(()=>window.miniResult,null,{timeout:5000})
 const state=await p.evaluate(()=>window.miniResult)
 console.log('Document PiP',state)
 if(state==='RG')await p.waitForFunction(()=>window.miniReleased,null,{timeout:4000})
 const alt=await ctx.newPage()
 await alt.addInitScript(()=>{
  Object.defineProperty(window,'documentPictureInPicture',{value:undefined})
  Object.defineProperty(window,'launchQueue',{value:undefined})
 })
 await alt.goto(a.origin+'/')
 assert.equal(await alt.evaluate(()=>window.RGPlatform.capabilities.mini),false)
 assert.equal(await alt.evaluate(()=>window.RGPlatform.openMini(()=>{})),null)
 await alt.waitForFunction(()=>(window.RGCalendar?.root||document.querySelector('#calIframe')?.contentDocument)?.querySelector('#grafiks-list .card'))
 assert.deepEqual(errors,[])
 console.log('fallback loaded')
}finally{await a.close()}
