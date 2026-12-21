import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
process.env.SITE||='module-dist'
const a=await lab()
try{
 const {p,c,ctx,start,metrics,errors}=await a.open(1,{serviceWorkers:'allow'},true)
 const b=await a.browser.newBrowserCDPSession()
 const cpu=async()=>Object.fromEntries((await b.send('SystemInfo.getProcessInfo')).processInfo.map(q=>[q.id,[q.type,q.cpuTime]]))
 await ctx.addInitScript(()=>{
  window.ticks={}
  window.activity={fft:0,stalls:0,pcmBytes:0,pcmCreated:0}
  const createBuffer=BaseAudioContext.prototype.createBuffer
  BaseAudioContext.prototype.createBuffer=function(...args){
   const buffer=createBuffer.apply(this,args)
   activity.pcmBytes+=buffer.numberOfChannels*buffer.length*4
   activity.pcmCreated++
   return buffer
  }
  const keys=new WeakMap()
  for(const name of ['requestAnimationFrame','requestIdleCallback','setTimeout','setInterval']){
   const schedule=window[name]
   window[name]=function(fn,delay,...args){
    if(typeof fn!=='function')return schedule(fn,delay,...args)
    let id=keys.get(fn)
    if(!id){
     id=name+' '+(fn.name||fn.toString().slice(0,59))+' '+(name.startsWith('set')?delay:'')
     keys.set(fn,id)
    }
    return schedule(function(...xs){
     const t=performance.now()
     try{return fn.apply(this,xs)}finally{
      const data=ticks[id]||=[0,0]
      data[0]++;data[1]+=performance.now()-t
     }
    },delay,...args)
   }
  }
  for(const name of ['getByteFrequencyData','getFloatFrequencyData','getByteTimeDomainData','getFloatTimeDomainData']){
   const original=AnalyserNode.prototype[name]
   AnalyserNode.prototype[name]=function(...args){activity.fft++;return original.apply(this,args)}
  }
 })
 await start()
 await p.waitForTimeout(10000)
 async function phase(name,n=5){
  const radio=name.startsWith('radio')
  if(radio)n=Number(process.env.RADIO_SECONDS||n)
  await p.waitForTimeout(750)
  await p.evaluate(()=>{window.ticks={};activity.fft=0})
  const start=await cpu()
  let prev=await metrics()
  const t0=prev.Timestamp,rows=[]
  for(let i=0;i<n;i++){
   await p.waitForTimeout(1000)
   const m=await metrics()
   rows.push(+((m.TaskDuration-prev.TaskDuration)/(m.Timestamp-prev.Timestamp)*100).toFixed(3));prev=m
  }
  const end=await cpu()
  const data=await p.evaluate(()=>({hidden:document.hidden,ticks,activity,audio:typeof audio==='undefined'?null:[audio.currentTime,audio.paused]}))
  const processes={}
  for(const [id,[type,t]] of Object.entries(end))if(start[id])processes[type]=(processes[type]||0)+(t-start[id][1])*100/(prev.Timestamp-t0)
  console.log(JSON.stringify({name,rows,processes,...data}))
  if(radio&&name!=='radio-idle')assert.ok(!data.audio[1])
 }
 const hide=async value=>p.evaluate(v=>{
  for(const [key,val]of Object.entries({hidden:true,visibilityState:'hidden'})){
   if(v)Object.defineProperty(document,key,{value:val,configurable:true})
   else delete document[key]
  }
  document.dispatchEvent(new Event('visibilitychange'))
 },value)
 const {windowId}=await c.send('Browser.getWindowForTarget')
 await phase('calendar',Number(process.env.IDLE||10))
 await c.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'minimized'}}).catch(()=>{})
 await p.waitForTimeout(950)
 const native=await p.evaluate(()=>document.hidden)
 if(process.env.RG_TEST_MINIMIZE==='1')assert.ok(native,'OS minimization did not hide the test window')
 if(!native)await hide(true)
 await phase(native?'minimized':'simulated-hidden',Number(process.env.IDLE||10))
 await c.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'normal'}}).catch(()=>{})
 if(!native)await hide(false)
 await p.bringToFront()
 if(process.env.CLIP){
  await p.evaluate(()=>document.getElementById('radioIdleBtn').click())
  await p.waitForFunction(()=>typeof window.play==='function')
  await p.waitForTimeout(1800)
  await phase('radio-idle')
  await p.evaluate(()=>window.play(location.origin+'/lab.mp3','Lab'))
  await p.waitForFunction('!audio.paused && audio.currentTime>0.1')
  await p.evaluate("audio.loop=true;audio.addEventListener('waiting',()=>activity.stalls++)")
  await phase('radio-visual')
  if(native){
   await c.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'minimized'}})
   await p.waitForTimeout(950)
   assert.ok(await p.evaluate(()=>document.hidden))
  }else await hide(true)
  await phase('radio-hidden')
 }
 assert.deepEqual(errors,[])
}finally{await a.close()}
