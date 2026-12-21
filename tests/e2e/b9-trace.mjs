import {lab} from './engine-lab.mjs'
import {SourceMap} from 'node:module'
import fs from 'node:fs'
const root=process.env.MAP||'../costD'
const map=new SourceMap(JSON.parse(fs.readFileSync(root+'.map','utf8')))
const lines=JSON.parse(fs.readFileSync(root+'.lines','utf8'))
function loc(f){
 if(!f.url?.includes('calendar.mjs'))return f.url?.split('/').at(-1)?.split('?')[0]+':'+f.lineNumber
 const e=map.findEntry(f.lineNumber-1,f.columnNumber-1)
 const [start,file]=lines.findLast(([s])=>s<=e.originalLine)||[0,'?']
 return file+':'+(e.originalLine-start+1)
}
const a=await lab()
try{
 const {p,ctx,c,start}=await a.open(1,{serviceWorkers:'allow'},true)
 for(const i of [0,1,2]){
  const events=[]
  const collect=({value})=>events.push(...value)
  c.on('Tracing.dataCollected',collect)
  await c.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.stack,v8,blink.user_timing',transferMode:'ReportEvents'})
  await start()
  await p.waitForTimeout(1800)
  const done=new Promise(r=>c.once('Tracing.tracingComplete',r))
  await c.send('Tracing.end');await done;c.off('Tracing.dataCollected',collect)
  const all=events.filter(e=>e.ph==='X').sort((x,y)=>x.ts-y.ts)
  const tasks=all.filter(e=>e.name==='RunTask'&&e.dur>30000)
  fs.writeFileSync(process.env.TAG+i+'.json',JSON.stringify(all.filter(e=>e.dur>=500)))
  for(const t of tasks){
   const parts=all.filter(e=>e!==t&&e.pid===t.pid&&e.tid===t.tid&&e.ts>=t.ts&&e.ts<t.ts+t.dur&&e.dur>1900)
   if(!parts.some(x=>/Layout|FunctionCall|Evaluate|Update|ParseHTML/.test(x.name)))continue
   console.log(i,Math.round(t.dur/1000),parts.map(e=>{let f=e.args?.data||e.args?.beginData||{};f=f.stackTrace?.[0]||f;return e.name+' '+Math.round(e.dur/1000)+(f.url?' '+f.functionName+' '+loc(f):'')}).join(' | ').slice(0,1250))
  }
 }
}finally{await a.close()}
