// Biljards in the published build: level under every name, a rival's video and the table's own sounds load, nothing is missing.
// SITE=dist (the calendar in a frame, as on GitHub Pages) or module-dist.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
process.env.SITE||='module-dist'
const a=await lab()
try{
 const {p,errors}=await a.open(1,{viewport:{width:1470,height:800}},true),bad=[]
 p.on('response',r=>{if(r.status()>=400&&/pool|name-styles/.test(r.url()))bad.push(r.url())})
 await p.goto(a.origin+'/',{waitUntil:'load'})
 await p.waitForFunction(()=>{const f=document.getElementById('calIframe');window.cal=window.RGCalendar?.root||f?.contentDocument;window.cw=window.RGCalendar?.api||f?.contentWindow;return cal?.querySelectorAll('#grafiks-list .card').length>=4&&cal.querySelector('.mk-cl-pool')})
 await p.waitForTimeout(1000)
 const click=s=>p.evaluate(s=>cal.querySelector(s).click(),s),wait=f=>p.waitForFunction(f,null,{timeout:12000})
 await p.evaluate(()=>{if(cw.MinkaRecords)cw.MinkaRecords.enqueue=()=>{}})
 await click('.mk-cl-pool');await wait(()=>[...cal.querySelectorAll('.p9-lv')].some(e=>/^\d+\. līmenis$/.test(e.textContent)))
 await click('.p9-face');await wait(()=>cal.querySelector('[data-profile="3"]'))
 await p.mouse.click(5,300)   // sounds need a real press
 await click('[data-profile="3"]');await wait(()=>[...cal.querySelectorAll('.p9 video')].some(v=>v.currentTime>.1))
 await click('[data-lv]');await wait(()=>cal.querySelector('.p9-nm'));await p.waitForTimeout(800)
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);console.log(process.env.SITE,'OK')
}finally{await a.close()}
