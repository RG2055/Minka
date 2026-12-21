import {lab} from './engine-lab.mjs'
import {SourceMap} from 'node:module'
import fs from 'node:fs'
const root=process.env.TAG||'cost'
const map=new SourceMap(JSON.parse(fs.readFileSync(root+'.map','utf8')))
process.env.SITE||='module-dist'
const a=await lab()
try{
 const {ctx,p}=await a.open(4,{serviceWorkers:'allow'},true)
 await p.close()
 for(const mode of ['cold','warm','noSW','noStore','warm2']){
  const page=await ctx.newPage(),c=await ctx.newCDPSession(page)
  await c.send('Network.enable')
  await page.addInitScript(()=>{
   const io=window.storageCosts={lsReads:0,lsWrites:0,lsMs:0,dbOpens:0,transactions:0}
   for(const name of ['getItem','setItem','removeItem']){
    const fn=Storage.prototype[name]
    Storage.prototype[name]=function(...args){
     if(this!==localStorage)return fn.apply(this,args)
     const t=performance.now()
     io[name==='getItem'?'lsReads':'lsWrites']++
     try{return fn.apply(this,args)}finally{io.lsMs+=performance.now()-t}
    }
   }
   for(const [proto,name,key] of [[IDBFactory.prototype,'open','dbOpens'],[IDBDatabase.prototype,'transaction','transactions']]){
    const fn=proto[name]
    proto[name]=function(...args){io[key]++;return fn.apply(this,args)}
   }
  })
  if(mode==='noSW')await c.send('Network.setBypassServiceWorker',{bypass:true})
  if(mode==='noStore')await page.addInitScript(()=>{for(const key of Object.keys(localStorage))if(/schedule_cache|minkaFatigue|NightStats/.test(key))localStorage.removeItem(key)})
  await c.send('Emulation.setCPUThrottlingRate',{rate:4})
  await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:500});await c.send('Profiler.start')
  await page.goto(a.origin+'/',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('#mk-app-loader')?.style.display==='none',null,{timeout:16000})
  const {profile}=await c.send('Profiler.stop')
  const info=await page.evaluate(()=>({io:storageCosts,time:Math.round(performance.now()),sw:!!navigator.serviceWorker.controller,lt,calls,cards:RGCalendar.root.querySelectorAll('#grafiks-list .card').length,db:performance.getEntriesByType('resource').filter(e=>e.name.includes('calendar.mjs')).map(r=>[r.startTime,r.duration])}))
  const hits=new Map()
  for(let i=1;i<profile.samples.length;i++){
    const id=profile.samples[i-1]
    hits.set(id,(hits.get(id)||0)+profile.timeDeltas[i])
  }
  const lines=JSON.parse(fs.readFileSync(root+'.lines','utf8'))
  const list=profile.nodes.map(n=>{
   const f=n.callFrame
   let file=f.url.replace(a.origin+'/','').split('?')[0],line=f.lineNumber+1,col=f.columnNumber+1
   if(file==='kalendars/calendar.mjs'){
    const e=map.findEntry(line-1,col-1),src=lines.findLast(x=>x[0]<=e.originalLine)
    if(src){file=src[1];line=e.originalLine-src[0]+1;col=e.originalColumn+1}
   }
   if(f.functionName==='initialize' && file==='scripts/calendar/runtime.mjs')file='kalendars/calendar.mjs (pirms minifikācijas)'
   return {id:n.id,name:f.functionName||'(callback)',file,line,col,ms:(hits.get(n.id)||0)/1000,children:n.children||[]}
  })
  fs.writeFileSync(root+'-'+mode+'.json',JSON.stringify({info,list}))
  console.log(mode,JSON.stringify(info).slice(0,218))
  if(mode==='cold')await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await page.close()
 }
}finally{await a.close()}
