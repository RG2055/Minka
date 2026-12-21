import {lab} from './engine-lab.mjs'
const a=await lab()
try{
for(const rate of (process.env.RATES||'1,4').split(',').map(Number)){
for(let i=0;i<Number(process.env.RUNS||10);i++){
 const {ctx,p,c,errors,frame,start,metrics}=await a.open(rate)
 const req=new Map()
 c.on('Network.responseReceived',e=>{if(e.response.url.startsWith(a.origin))req.set(e.requestId,{type:e.type,url:e.response.url,bytes:0})})
 c.on('Network.loadingFinished',e=>{if(req.has(e.requestId))req.get(e.requestId).bytes=e.encodedDataLength})
 for(const mode of ['cold','warm']){
 req.clear()
 const ms=await start().catch(e=>{console.error(errors,p.frames().map(f=>f.url()),e.message);throw e})
 await p.waitForTimeout(600)
 const n=await metrics(),rs=[...req.values()],sum=t=>rs.filter(r=>r.type===t).reduce((s,r)=>s+r.bytes,0)
 const extra=await frame().evaluate(()=>({cls:window.cls,long:window.lt?.length,api:window.calls?.length,faces:document.querySelectorAll('#grafiks-list .card').length}))
 console.log(JSON.stringify({version:a.browser.version(),rate,i,mode,ms,cpu:n.TaskDuration*1000,layouts:n.LayoutCount,styles:n.RecalcStyleCount,requests:rs.length,js:sum('Script'),css:sum('Stylesheet'),heap:n.JSHeapUsedSize,nodes:n.Nodes,listeners:n.JSEventListeners,...extra,errors}))
 }
 await ctx.close()
}
}
}finally{await a.close()}
