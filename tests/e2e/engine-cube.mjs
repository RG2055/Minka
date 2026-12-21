import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
const a=await lab()
try{
 const {p,frame,start,errors,c,metrics}=await a.open(1)
 p.on('pageerror',e=>console.error(e.message))
 p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(a.origin))console.log(r.status(),new URL(r.url()).pathname)})
 await start()
 await p.waitForTimeout(3000)
 const f=frame()
 await f.evaluate(()=>{
  addEventListener('message',e=>{
   const el=document.querySelector('#testCube')
   if (e.origin!==location.origin || e.source!==el?.contentWindow)return
   if(e.data.type==='candy:ready')e.source.postMessage({type:'candy:start',label:'1',level:1,player:'TEST 001',avatar:'',leaders:[],boosts:{},muted:true},location.origin)
   if(e.data.type==='candy:playing')el.dataset.ready='1'
  })
 })
 for(let i=0;i<Number(process.env.CYCLES||3);i++){
  await f.evaluate(()=>{
   const el=document.createElement('iframe')
   el.id='testCube';el.src='/kalendars/games/wellpop/index.html?embed=1&candy=1'
   el.style.cssText='position:fixed;inset:0;z-index:2147483647;width:100%;height:100%;border:0'
   document.body.append(el)
  })
  await f.waitForFunction(()=>document.querySelector('#testCube').dataset.ready,null,{timeout:16000})
  const cube=p.frames().find(x=>x.url().includes('wellpop/index'))
  if(!i){
   await p.waitForTimeout(900)
   await p.screenshot({path:(process.env.TAG||'check')+'-cube.png'})
   const restored=await cube.evaluate(async()=>{
    const gl=[...document.querySelectorAll('canvas')].map(e=>e.getContext('webgl2')).find(Boolean)
    const ext=gl?.getExtension('WEBGL_lose_context')
    if(!ext)return 'unsupported'
    return new Promise(resolve=>{
     gl.canvas.addEventListener('webglcontextrestored',()=>resolve(!gl.isContextLost()),{once:true})
     gl.canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),150),{once:true})
     ext.loseContext();setTimeout(()=>resolve(false),4000)
    })
   })
   console.log('restore',restored)
   assert.notEqual(restored,false)
   await p.waitForTimeout(600)
   await p.screenshot({path:(process.env.TAG||'check')+'-restored.png'})
  }
  for(const paused of [true,false]){
   await f.evaluate(paused=>document.querySelector('#testCube').contentWindow.postMessage({type:'candy:pause',paused},location.origin),paused)
   await p.waitForTimeout(120)
  }
  assert(await f.evaluate(()=>{
   const el=document.querySelector('#testCube'),w=el.contentWindow,api=w.__rgCube
   api.destroy();api.destroy()
   const done=!w.__rgCube
   el.remove()
   return done
  }))
  await p.waitForTimeout(350)
  await c.send('HeapProfiler.collectGarbage')
  const m=await metrics()
  console.log(i+1,m.Nodes,m.JSEventListeners,m.JSHeapUsedSize)
 }
 assert.deepEqual(errors,[])
}finally{await a.close()}
