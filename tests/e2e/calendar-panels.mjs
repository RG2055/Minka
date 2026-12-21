import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import pixelmatch from 'pixelmatch'
const pics=new Map()
for(const [id,site] of Object.entries({B:process.env.B||'dist',C:process.env.C||'module-dist'})){
 process.env.SITE=site
 const a=await lab()
 try{
  const {p,frame,start,errors}=await a.open(1,{viewport:{width:1680,height:920}})
  await start()
  const f=frame()
  async function capture(name){
   await p.waitForTimeout(1000)
   const png=PNG.sync.read(await p.screenshot({path:(process.env.TAG||'check')+'-'+id+'-'+name+'.png'}))
   const boxes=await f.evaluate(()=>{
    const d=window.RGCalendar?.root||document
    return Array.from(d.querySelectorAll('dialog[open],#radiographers-duty .mk-side-card:first-child')).map(e=>{
     const b=e.getBoundingClientRect()
     return [e.id||e.classList[0],...[b.x,b.y,b.width,b.height].map(Math.round)]
    })
   })
   const diff=id==='B'?0:pixelmatch(pics.get(name).data,png.data,null,png.width,png.height,{threshold:.1})
   console.log(id,name,JSON.stringify(boxes),(100*diff/png.width/png.height).toFixed(3))
   if(id==='B')pics.set(name,png)
  }
  await p.waitForTimeout(1650)
  await capture('fresh')
  await p.setViewportSize({width:1920,height:1080})
  await p.waitForTimeout(650)
  await capture('zoom')
  for(const [fn,name] of [['openStatsFromDock','stats'],['toggleNsFromParent','night'],['openMonthCalFromDock','month'],['openSettingsFromDock','settings']]){
   await p.evaluate(k=>window[k](),fn)
   await capture(name)
   if(name==='settings'){
    const version=await f.locator('#tkVerSub').innerText()
    assert.match(version,/^Kalendārs \d{2}\.\d{2}\.\d{4}, kartītes \d{2}\.\d{2}\.\d{4}$/)
    console.log(id,version)
   }
   if(name==='settings')await p.keyboard.press('Escape')
   else await p.evaluate(k=>window[k](),fn)
   await p.waitForTimeout(500)
  }
  assert.deepEqual(errors,[])
 }finally{await a.close()}
}
