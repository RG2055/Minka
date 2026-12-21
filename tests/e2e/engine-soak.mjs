import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
const a=await lab()
try{
 const {p,frame,start,metrics,c,errors}=await a.open(1)
 await start();await p.waitForTimeout(3000)
 const f=frame()
 async function record(n){
  await c.send('HeapProfiler.collectGarbage')
  const m=await metrics()
  console.log(JSON.stringify({n,nodes:m.Nodes,listeners:m.JSEventListeners,heap:m.JSHeapUsedSize/1048576,frames:m.Frames,cpu:m.TaskDuration}))
 }
 await record(0)
 for(let n=0;n<30;n++){
  for(const present of [true,false]){
   await f.evaluate(()=>document.querySelector('.mk-cl-candy').click())
   // Returning a DOM handle here retains every retired board in DevTools.
   await f.waitForFunction(present=>!!document.querySelector('.sw-candy')===present,present,{timeout:5000})
   await p.waitForTimeout(180)
  }
 }
 await record(30)
 for(let i=1;i<=Number(process.env.SOAK||12);i++){
  await p.waitForTimeout(10000);await record('idle'+i*10)
 }
 assert.deepEqual(errors,[])
}finally{await a.close()}
