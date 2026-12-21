// Laboratory only. No instrumentation in the production player.
import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
if(!process.env.CLIP)throw Error('Set CLIP to a local MP3 or ADTS AAC file')
const a=await lab()
try{
 const {p,c,frame,start,metrics,errors}=await a.open(1)
 const bc=await a.browser.newBrowserCDPSession()
 const processTime=async()=>(await bc.send('SystemInfo.getProcessInfo')).processInfo.reduce((s,v)=>s+v.cpuTime,0)
 const contexts=new Map()
 c.on('WebAudio.contextCreated',e=>contexts.set(e.context.contextId,e.context))
 c.on('WebAudio.contextWillBeDestroyed',e=>contexts.delete(e.contextId))
 await c.send('WebAudio.enable')
 await p.addInitScript(()=>{
  window.labAudio={reads:0,fft:0,paint:0,stalls:0}
  const track=(proto,key,bucket,filter)=>{
   const fn=proto[key]
   proto[key]=function(...args){
    if(filter&&!filter(this))return fn.apply(this,args)
    const t=performance.now(),v=fn.apply(this,args)
    labAudio[bucket]+=performance.now()-t
    if(bucket==='fft')labAudio.reads++
    return v
   }
  }
  for(const name of ['getByteFrequencyData','getFloatFrequencyData','getByteTimeDomainData','getFloatTimeDomainData'])track(AnalyserNode.prototype,name,'fft')
  track(CanvasRenderingContext2D.prototype,'stroke','paint',e=>!!e.canvas.closest('.rmx-viz'))
 })
 await start()
 await p.waitForTimeout(2800)
 await p.evaluate(()=>[...document.querySelectorAll('#radioIdleBtn,#radioToggle')].find(e=>e.offsetWidth).click())
 await p.waitForFunction(()=>typeof window.play==='function')
 await p.waitForTimeout(1500)
 const path=process.env.CLIP.endsWith('.aac')?'/lab.aac':'/lab.mp3'
 await p.evaluate(path=>window.play(location.origin+path,'Lab'),path)
 await p.waitForFunction('!audio.paused && audio.currentTime>0.1',null,{timeout:8000})
 await p.evaluate("audio.addEventListener('waiting',()=>labAudio.stalls++)")
 console.log(JSON.stringify({version:a.browser.version(),path,contexts:[...contexts.values()].map(v=>[v.contextType,v.sampleRate])}))
 for(const phase of ['visible','hidden','resume']){
  if(phase!=='visible')for(const f of new Set([frame(),p.mainFrame()]))await f.evaluate(hide=>{
   if(hide){
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true})
   }else{delete document.hidden;delete document.visibilityState}
   document.dispatchEvent(new Event('visibilitychange'))
  },phase==='hidden')
  await p.waitForTimeout(400)
  const snap=()=>p.evaluate('({...labAudio,t:audio.currentTime,paused:audio.paused})')
  const s=await snap(),m=await metrics(),cpu=await processTime()
  await p.waitForTimeout(3000)
  const v=await snap(),n=await metrics(),total=await processTime()
  const render=[]
  for(const contextId of contexts.keys())try{
   const {realtimeData}=await c.send('WebAudio.getRealtimeData',{contextId})
   render.push(realtimeData)
  }catch{}
  console.log(JSON.stringify({phase,progress:v.t-s.t,fftCalls:v.reads-s.reads,fftMs:v.fft-s.fft,strokeMs:v.paint-s.paint,stalls:v.stalls-s.stalls,mainMs:1000*(n.TaskDuration-m.TaskDuration),processSecondsDelta:total-cpu,render}))
  assert(!v.paused&&v.t>s.t)
  if(phase==='hidden')assert.equal(v.reads,s.reads)
 }
 assert.deepEqual(errors,[])
}finally{await a.close()}
