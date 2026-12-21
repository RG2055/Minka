import fs from 'node:fs'
import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
process.env.SITE||='module-dist'
const a=await lab()
try{
 const {p,c,ctx,start,frame,metrics,errors}=await a.open(1,{serviceWorkers:'allow'},true)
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
 const navigationMs=[]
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
  const snap=async()=>({cpu:await cpu(),m:await metrics(),state:await p.evaluate(()=>[document.hidden,typeof audio==='undefined'?null:audio.currentTime,typeof audio==='undefined'?null:audio.paused])})
  if(process.env.PROFILE){
   await c.send('Profiler.enable')
   await c.send('Profiler.setSamplingInterval',{interval:500})
   await c.send('Profiler.start')
  }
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
  if(process.env.PROFILE){
   const {profile}=await c.send('Profiler.stop')
   await c.send('Profiler.disable')
   for(const node of profile.nodes)node.callFrame.url=node.callFrame.url.replace(a.origin+'/','').split('?')[0]
   fs.writeFileSync(process.env.TAG+'-'+name+'.cpuprofile',JSON.stringify(profile))
  }
  const dt=prev.m.Timestamp-first.m.Timestamp
  const processes={}
  for(const [id,[type,t]] of Object.entries(prev.cpu))if(first.cpu[id])processes[type]=(processes[type]||0)+(t-first.cpu[id][1])*100/dt
  const diff=k=>prev.m[k]-first.m[k]
  const data=await p.evaluate(()=>({hidden:document.hidden,ticks,activity,long:lt.length,audio:typeof audio==='undefined'?null:[audio.currentTime,audio.paused]}))
  console.log(JSON.stringify({name,dt,i,navigationMs:name==='navigation'?navigationMs:undefined,version:a.browser.version(),main:100*diff('TaskDuration')/dt,style:diff('RecalcStyleCount'),layout:diff('LayoutCount'),processes,samples,...data,errors}))
  assert.equal(samples.filter(s=>s.state[0]!==name.includes('minimized')).length,0)
  if(name.startsWith('radio'))assert.ok(data.audio&&!data.audio[1])
  if(name.startsWith('radio')&&process.env.CONTINUOUS){
   assert.ok(samples.every(({state})=>state[2]===false))
   assert.ok(data.audio[0]-first.state[1]>dt*.97)
   assert.equal(data.activity.stalls,0)
  }
  if(name==='radio-off' && process.env.CHECK_FFT)assert.equal(data.activity.fft,0)
  if(name==='radio-on')assert.ok(data.activity.fft>0)
  assert.deepEqual(errors,[])
 }
 await phase('calendar')
 if(wants('minimized')){await minimize(true);await phase('minimized');await minimize(false)}
 await phase('navigation',async i=>{
  const idx=[3,6,8,20][i%4],start=performance.now()
  if(process.env.NAV_TIMING){
   const elapsed=await p.evaluate(async n=>{
    const calendar=window.RGCalendar?.api||document.getElementById('calIframe').contentWindow
    const key=String(n+1).padStart(2,'0')+'.12.2026'
    const pill=calendar.document.querySelectorAll('#grafiks-scroller .pill')[n]
    const t=performance.now()
    pill.click()
    do{
     await new Promise(requestAnimationFrame)
     if(performance.now()-t>6000)throw Error('Date did not change')
    }while(calendar.__mkDutySummary?.rg?.date!==key)
    await new Promise(requestAnimationFrame)
    return performance.now()-t
   },idx)
   navigationMs.push(elapsed)
   await wait(Math.max(0,850-performance.now()+start))
  }else{
   await frame().evaluate(n=>(window.RGCalendar?.root||document).querySelectorAll('#grafiks-scroller .pill')[n].click(),idx)
   await wait(850)
  }
 })
 const box=await frame().locator('#grafiks-list .card').first().boundingBox()
 await phase('hover',async i=>{await p.mouse.move(box.x+(i%2?box.width*0.5:-4),box.y+box.height/2);await wait(110)})
 await p.mouse.move(1,1)
 if(wants('game')||wants('game-active')||wants('after')){
  const g=frame()   // the iframe in A, the page itself in B9
  const toggle=()=>g.evaluate(()=>(window.RGCalendar?.root||document).querySelector('.mk-cl-candy').click())
  await toggle()
  await g.locator('.sw-face').first().click()
  await g.locator('.cw-wcard[data-a="sweet"]').first().click()
  await wait(2400)
  await p.screenshot({path:process.env.TAG+'-game.png'})
  if(process.env.ACTIVE_GAME){
   const go=g.locator('.sw-ib-go').first()
   await go.click()
   await go.waitFor({state:'hidden',timeout:4500})
   const board=g.locator('.sw-candy .pc98-board').first()
   await board.waitFor({state:'visible'})
   await wait(1400)
   await p.screenshot({path:process.env.TAG+'-active.png'})
   const b=await board.boundingBox()
   assert.ok(b?.width>100&&b.height>100)
   await phase('game-active',async i=>{
    // Fifteen deliberate swaps over five minutes, staying below the turn budget.
    if(i%20===0 && i<300){
     const n=i/20,x=b.x+(n%8+0.5)*b.width/10,y=b.y+((n*3)%7+.5)*b.height/7
     await p.mouse.move(x,y);await p.mouse.down()
     await p.mouse.move(x+b.width/10,y,{steps:5});await p.mouse.up()
    }
    await wait(1000)
   })
   await p.screenshot({path:process.env.TAG+'-end.png'})
  }else await phase('game')
  await toggle()
  await g.locator('.sw-candy').first().waitFor({state:'hidden'})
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
