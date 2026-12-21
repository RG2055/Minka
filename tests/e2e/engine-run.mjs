import {lab} from './engine-lab.mjs'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const rate=+(process.env.RATE||1),quick=!!process.env.QUICK,label=process.env.TAG||'check'
const a=await lab()
try{
 const {p,ctx,c,errors,frame,start,metrics}=await a.open(rate)
 const bc=await a.browser.newBrowserCDPSession()
 const wait=t=>p.waitForTimeout(t)
 const log=(kind,value)=>console.log(JSON.stringify({kind,value}))
 const failed=new Set()
 p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(a.origin))failed.add(new URL(r.url()).pathname)})
 await start();await wait(2500)
 const f=frame()
 const mem=async()=>{
 await c.send('HeapProfiler.collectGarbage')
 const m=await metrics(),ps=(await bc.send('SystemInfo.getProcessInfo')).processInfo
 let rss=null
 try{rss=execFileSync('ps',['-o','rss=','-p',ps.map(p=>p.id).join(',')],{encoding:'utf8'}).trim().split(/\s+/).reduce((s,x)=>s+Number(x),0)/1024}catch{}
 return {rss,heap:m.JSHeapUsedSize/1048576,nodes:m.Nodes,listeners:m.JSEventListeners,frames:m.Frames}
 }
 async function phase(kind,fn){
 const m=await metrics(),t=Date.now(),result=await fn(),n=await metrics()
 log(kind,{ms:Date.now()-t,cpu:(n.TaskDuration-m.TaskDuration)*1000,styles:n.RecalcStyleCount-m.RecalcStyleCount,layouts:n.LayoutCount-m.LayoutCount,result})
 }
 log('missing',[...failed].slice(0,20));log('init',await mem());log('calls',await f.evaluate(()=>window.calls))
 await p.screenshot({path:label+'.png'})
 await phase('idle',()=>wait(quick?300:5000))
 await phase('hover',async()=>{for(let i=0;i<60;i++){await p.mouse.move(30+i*20,145);await wait(14)}})
 const trace={}
 c.on('Tracing.dataCollected',({value})=>{for(const e of value)if(['Paint','CompositeLayers','Commit','Layout','UpdateLayoutTree'].includes(e.name)){trace[e.name]=(trace[e.name]||0)+1;if(e.name==='Layout'&&e.args?.beginData?.stackTrace)trace.forced=(trace.forced||0)+1}})
 await c.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline.stack',transferMode:'ReportEvents'})
 await phase('dates',async()=>{
 for(let i=0;i<(quick?4:100);i++){
 const d=1+i%28
 await f.locator('#grafiks-scroller .pill').nth(d-1).click({timeout:4000})
 await f.waitForFunction(d=>window.__mkDutySummary?.rg?.date===String(d).padStart(2,'0')+'.12.2026',d,{timeout:3500})
 }
 return f.evaluate(()=>window.ev)
 })
 const end=new Promise(r=>c.once('Tracing.tracingComplete',r));await c.send('Tracing.end');await end;log('trace',trace)
 await phase('search',async()=>{
 for(let i=0;i<(quick?2:50);i++){
 await f.evaluate(()=>window.MkHeaderX.openSearch())
 await wait(60)
 await f.evaluate(()=>window.MkHeaderX.closeSearch(false))
 await wait(185)
 }
 })
 log('pregame',await mem())
 await phase('candy',async()=>{
 for(let i=0;i<(quick?2:30);i++){
 await f.evaluate(()=>document.querySelector('.mk-cl-candy').click())
 await f.waitForSelector('.sw-candy',{state:'attached',timeout:4500});await wait(140)
 await f.evaluate(()=>document.querySelector('.mk-cl-candy').click())
 await f.waitForSelector('.sw-candy',{state:'detached',timeout:4000});await wait(130)
 }
 })
 await wait(1000);log('postgame',await mem())
 if(process.env.CLIP){
 await p.evaluate(()=>[...document.querySelectorAll('#radioIdleBtn,#radioToggle')].find(e=>e.offsetWidth)?.click())
 await p.waitForFunction(()=>typeof window.play==='function',null,{timeout:6000})
 await wait(1800);await p.evaluate(()=>window.play(location.origin+'/lab.mp3','Lab'))
 await p.waitForFunction('typeof audio!=="undefined" && !audio.paused && audio.currentTime>0.1',null,{timeout:5500}).catch(async e=>{log('audioErr',await p.evaluate('[audio.error?.message, audio.currentTime,audio.src.slice(0,40)]'));throw e})
 await phase('radio',async()=>{
 for(let i=0;i<12;i++){
 await f.evaluate(i=>document.querySelectorAll('#grafiks-scroller .pill')[i].click(),i);await wait(220)
 if(await p.evaluate(()=>window.__mkRadioPlaybackState().paused))throw Error('radio paused')
 }
 return p.evaluate(()=>window.__mkRadioPlaybackState())
 })
 }
 const bg=await ctx.newPage();await bg.bringToFront();await wait(400)
 log('visibility',await p.evaluate(()=>document.visibilityState))
 if(!await p.evaluate(()=>document.hidden)){
 for(const w of new Set([f,p.mainFrame()]))await w.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))})
 }
 await phase('hidden',async()=>{await wait(quick?350:5000);return p.evaluate(()=>window.__mkRadioPlaybackState?.())})
 await bg.close()
 for(const w of new Set([f,p.mainFrame()]))await w.evaluate(()=>{delete document.hidden;delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'))})
 if(process.env.SOAK)for(let i=0;i<Number(process.env.SOAK);i++){await wait(10000);log('soak',await mem())}
 log('errors',{errors,failed:[...failed].slice(0,20)})
}finally{await a.close()}
