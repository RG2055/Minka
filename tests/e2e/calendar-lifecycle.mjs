import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
process.env.SITE||='module-dist'
const a=await lab()
try{
 const {p,ctx,c,metrics,start,errors}=await a.open(1)
 p.setDefaultTimeout(7000)
 let requests=0
 p.on('request',req=>{if(new URL(req.url()).pathname==='/kalendars/calendar.mjs')requests++})
 await start()
 await p.locator('#mk-app-loader').waitFor({state:'hidden'})
 const mounted=await p.evaluate(async()=>{
  const host=document.getElementById('rgSchedule')
  const root=RGCalendar.root,api=RGCalendar.api,store=api.__grafiksStore
  const trials=await Promise.all(Array.from({length:25},()=>RGCalendar.mount(host,host.dataset.baseSrc)))
  return {single:!!store && trials.every(v=>v===api && v.__grafiksStore===store) && root===RGCalendar.root,
    frames:document.querySelectorAll('#calendarEmbed iframe').length,
    roots:root.querySelectorAll('#grafiks-app').length}
 })
 mounted.requests=requests
 console.log('mount',mounted)
 assert.deepEqual(mounted,{single:true,requests:1,frames:0,roots:1})
 await p.waitForTimeout(1400)
 const date=()=>p.evaluate(()=>RGCalendar.api.__mkDutySummary?.rg?.date)
 await p.locator('#grafiks-scroller .pill').nth(20).focus()
 await p.keyboard.press('ArrowRight')
 console.log('focus',await p.evaluate(()=>[RGCalendar.root.activeElement?.id,RGCalendar.root.querySelector('#grafiks-scroller .pill.active')?.id]))
 await p.keyboard.press('Enter')
 await p.waitForTimeout(500)
 assert.equal(await date(),'22.12.2026')
 await p.locator('#grafiks-scroller .pill').nth(21).focus()
 await p.keyboard.press('ArrowLeft')
 console.log('focus',await p.evaluate(()=>[RGCalendar.root.activeElement?.id,RGCalendar.root.querySelector('#grafiks-scroller .pill.active')?.id]))
 await p.keyboard.press('Enter')
 await p.waitForTimeout(500)
 assert.equal(await date(),'21.12.2026')
 console.log('one day per arrow and Enter')
 for(let j=0;j<12;j++){
  await p.locator('#monthCalDocBtn').click()
  await p.waitForFunction(()=>RGCalendar.api.MinkaMonthCal?.isOpen())
  await p.waitForTimeout(350)
  await p.locator('#monthCalDocBtn').click()
  await p.waitForFunction(()=>!RGCalendar.api.MinkaMonthCal?.isOpen())
  await p.waitForTimeout(420)
  const blocked=await p.evaluate(()=>RGCalendar.root.querySelector('#grafiks-app').closest('[inert]')!=null)
  assert.equal(blocked,false)
  if([1,5,11].includes(j)){
    await c.send('HeapProfiler.collectGarbage')
    const m=await metrics()
    console.log(JSON.stringify({loops:j+1,nodes:m.Nodes,listeners:m.JSEventListeners,heap:m.JSHeapUsedSize}))
  }
 }
 assert.deepEqual(errors,[])
 await ctx.close()
 const mobile=await a.open(1,{viewport:{width:390,height:844},hasTouch:true})
 const q=mobile.p
 q.setDefaultTimeout(8000)
 await q.goto(a.origin+'/mobile.html')
 await q.locator('#grafiks-list .card').first().waitFor({state:'attached'})
 await q.waitForTimeout(1200)
 for(const [btn,kind] of [['statsDocBtn','stats'],['nsToggleBtnParent','night']]){
  await q.locator('#'+btn).tap()
  await q.waitForFunction(k=>history.state?.mkSheet===k,kind)
  await q.waitForTimeout(700)
  await q.evaluate(()=>history.back())
  await q.waitForFunction(()=>!history.state?.mkSheet && !RGCalendar.api.__nsOverlayOpen && !RGCalendar.root.querySelector('#stats-modal[open]'))
  console.log('mobile Back',kind)
 }
 assert.deepEqual(mobile.errors,[])
}finally{await a.close()}
