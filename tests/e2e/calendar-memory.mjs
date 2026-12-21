import {lab} from './engine-lab.mjs'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const root=process.env.TAG||'memory'
process.env.SITE||='module-dist'
const a=await lab()
try{
 const {p,ctx,c,metrics,errors}=await a.open(1,{serviceWorkers:'allow'},true)
 const b=await a.browser.newBrowserCDPSession()
 let layers=[],audio=0


 c.on('WebAudio.contextCreated',()=>audio++)
 await c.send('WebAudio.enable')
 async function measure(phase){
  await c.send('HeapProfiler.collectGarbage')
  const m=await metrics()
  const {processInfo}=await b.send('SystemInfo.getProcessInfo')
  const processes=processInfo.map(({id,type})=>{
   const rss=+execFileSync('ps',['-o','rss=','-p',String(id)],{encoding:'utf8'}).trim()/1024
   return {id,type,rss}
  })
  const info=await p.evaluate(async()=>{
    const d=[document,window.RGCalendar?.root,...Array.from(document.querySelectorAll('iframe'),f=>f.contentDocument)].filter(Boolean)
    const find=s=>d.flatMap(x=>[...x.querySelectorAll(s)])
    const canvas=find('canvas'),img=find('img'),unique=new Map(img.map(i=>[i.currentSrc||i.src,i]))
    const urls=performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.initiatorType,e.decodedBodySize])
    const keys=location.protocol.startsWith('http')?await caches.keys():[]
    const entries=[]
    for(const k of keys)entries.push([k,(await (await caches.open(k)).keys()).length])
    return {canvas:canvas.length,canvasPixels:canvas.reduce((n,e)=>n+e.width*e.height,0),images:img.length,unique:unique.size,imgPixels:[...unique.values()].reduce((n,i)=>n+i.naturalWidth*i.naturalHeight,0),dom:find('*').length,entries,urls}
  })
  // A page CDP connection from about:blank can miss layer updates after navigation.
  const compositor=await ctx.newCDPSession(p)
  layers=[]
  compositor.on('LayerTree.layerTreeDidChange',r=>{if(r.layers?.length)layers=r.layers})
  await compositor.send('LayerTree.enable')
  await p.waitForTimeout(500)
  const tree=layers.filter(e=>e.drawsContent)
  await compositor.detach()
  const mem=[]
  const collect=({value})=>{for(const e of value)if(e.args?.dumps)mem.push(e)}
  b.on('Tracing.dataCollected',collect)
  await b.send('Tracing.start',{traceConfig:{includedCategories:['disabled-by-default-memory-infra']},transferMode:'ReportEvents'})
  const dump=await b.send('Tracing.requestMemoryDump',{levelOfDetail:'detailed'})
  const finish=new Promise(r=>b.once('Tracing.tracingComplete',r))
  await b.send('Tracing.end');await finish;b.off('Tracing.dataCollected',collect)
  const workers=(await b.send('Target.getTargets')).targetInfos.filter(t=>t.type.includes('worker')).map(t=>t.type)
  const roots=await c.send('DOM.getDetachedDomNodes').then(x=>x.detachedNodes).catch(()=>null)
  const detached=roots?.map(e=>e.retainedNodeIds.length)
  const retained=roots?.filter(e=>e.retainedNodeIds.length>20).map(e=>[e.treeNode.nodeName,e.treeNode.attributes?.slice(0,4),e.retainedNodeIds.length])
  const data={phase,processes,heap:m.JSHeapUsedSize,nodes:m.Nodes,docs:m.Documents,listeners:m.JSEventListeners,detached,retained,workers,audio,layers:tree.length,area:tree.reduce((n,e)=>n+e.width*e.height,0),...info}
  fs.writeFileSync(root+'-'+phase+'.json',JSON.stringify(data))
  fs.writeFileSync(root+'-'+phase+'-dump.json',JSON.stringify(mem))
  console.log(phase,dump,mem.length,processes.length,info.urls.length,errors)
 }
 await p.goto('about:blank')
 await p.waitForTimeout(1200)
 await measure('blank')
 for(const mode of ['cold','warm']){
   await p.goto(a.origin+'/')
   await p.waitForFunction(()=>document.querySelector('#mk-app-loader')?.style.display==='none')
   await p.waitForTimeout(9500)
   await measure(mode)
 }
 if(process.env.CLIP){
   await p.evaluate(()=>document.getElementById('radioIdleBtn').click())
   await p.waitForFunction(()=>typeof window.play==='function')
   await p.waitForTimeout(1800)
   await p.evaluate(()=>window.play(location.origin+'/lab.mp3','Lab'))
   await p.waitForFunction('!audio.paused && audio.currentTime>0.1')
   await p.evaluate("audio.loop=true;setVizStyle(24)")
   await p.waitForTimeout(3500)
   await measure('audio')
   if(await p.evaluate('audio.paused'))throw Error('No active audio')
 }
}finally{await a.close()}
