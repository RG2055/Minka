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
 const wait=t=>p.waitForTimeout(t)
 const seconds=Number(process.env.SECONDS_PER_MODE||300)
 const {windowId}=await c.send('Browser.getWindowForTarget')
 const minimize=async hidden=>{
  await c.send('Browser.setWindowBounds',{windowId,bounds:{windowState:hidden?'minimized':'normal'}})
  if(!hidden)await p.bringToFront()
  await wait(1200)
  assert.equal(await p.evaluate(()=>document.hidden),hidden)
 }
 const only=process.env.MODES?.split(',')
 const wants=name=>!only||only.includes(name)
 await wait(8000)
 async function phase(name,action){
  if(!wants(name))return
  console.error(new Date(),name)
  await wait(1000)
  await p.evaluate(()=>{window.ticks={};activity.fft=activity.stalls=0;lt.length=0})
  const snap=async()=>({cpu:await cpu(),m:await metrics(),state:await p.evaluate(()=>[document.hidden,window.audio?.currentTime,window.audio?.paused])})
  const first=await snap(),samples=[]
  let prev=first,i=0
  do{
   if(action)await action(i++)
   else await wait(1000)
   if(performance.now()>= (samples.at(-1)?.time||0)+5000 || !samples.length){
    const x=await snap()
    samples.push({time:performance.now(),seconds:x.m.Timestamp-first.m.Timestamp,main:100*(x.m.TaskDuration-prev.m.TaskDuration)/(x.m.Timestamp-prev.m.Timestamp),heap:x.m.JSHeapUsedSize,nodes:x.m.Nodes,state:x.state})
    prev=x
   }
  }while(prev.m.Timestamp-first.m.Timestamp<seconds)
  const dt=prev.m.Timestamp-first.m.Timestamp
  const processes={}
  for(const [id,[type,t]] of Object.entries(prev.cpu))if(first.cpu[id])processes[type]=(processes[type]||0)+(t-first.cpu[id][1])*100/dt
  const diff=k=>prev.m[k]-first.m[k]
  const data=await p.evaluate(()=>({hidden:document.hidden,ticks,activity,long:lt.length,audio:typeof audio==='undefined'?null:[audio.currentTime,audio.paused]}))
  console.log(JSON.stringify({name,dt,i,version:a.browser.version(),main:100*diff('TaskDuration')/dt,style:diff('RecalcStyleCount'),layout:diff('LayoutCount'),processes,samples,...data,errors}))
  assert.equal(samples.filter(s=>s.state[0]!==name.includes('minimized')).length,0)
  if(name.startsWith('radio'))assert.ok(data.audio&&!data.audio[1])
  assert.deepEqual(errors,[])
 }
 await phase('calendar')
 if(wants('minimized')){await minimize(true);await phase('minimized');await minimize(false)}
 await phase('navigation',async i=>{
  await p.evaluate(n=>RGCalendar.root.querySelectorAll('#grafiks-scroller .pill')[n].click(),[3,6,8,20][i%4]);await wait(850)
 })
 const box=await p.locator('#grafiks-list .card').first().boundingBox()
 await phase('hover',async i=>{await p.mouse.move(box.x+(i%2?box.width*0.5:-4),box.y+box.height/2);await wait(110)})
 await p.mouse.move(1,1)
 if(wants('game')||wants('after')){
  const toggle=()=>p.evaluate(()=>RGCalendar.root.querySelector('.mk-cl-candy').click())
  await toggle()
  await p.locator('.sw-face').first().click()
  await p.locator('.cw-wcard[data-a="sweet"]').first().click()
  await wait(2400)
  await p.screenshot({path:process.env.TAG+'-game.png'})
  await phase('game')
  await toggle()
  await p.locator('.sw-candy').first().waitFor({state:'hidden'})
  await phase('after')
 }
 if(!only||only.some(s=>s.startsWith('radio'))){
  await p.evaluate(()=>document.getElementById('radioIdleBtn').click())
  await p.waitForFunction(()=>typeof window.play==='function')
  await wait(1800)
  await p.evaluate(()=>window.play(location.origin+'/lab.mp3','Lab'))
  await p.waitForFunction('!audio.paused && audio.currentTime>0.1')
  await p.evaluate("audio.loop=true;audio.addEventListener('waiting',()=>activity.stalls++);setVizStyle(12)")
  await phase('radio-off')
  await p.evaluate("setVizStyle(24)")
  await phase('radio-on')
  if(wants('radio-minimized')){await minimize(true);await phase('radio-minimized')}
 }
}finally{await a.close()}
