// The header's windows take real clicks: a press inside them must not count as a click outside the calendar.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
process.env.SITE||='module-dist'
const a=await lab()
try{const {p,start,errors}=await a.open(1,{viewport:{width:1920,height:1080}},true);await start();await p.waitForTimeout(1500)
 await p.evaluate(()=>{window.cal=window.RGCalendar?.root||document.querySelector('#calIframe').contentDocument})
 const at=s=>p.evaluate(s=>{const e=cal.querySelector(s);if(!e)throw Error('missing '+s);const b=e.getBoundingClientRect(),f=document.getElementById('calIframe'),q=f&&!window.RGCalendar?f.getBoundingClientRect():{x:0,y:0,width:1},z=f&&!window.RGCalendar?q.width/f.contentWindow.innerWidth:1;return [q.x+(b.x+b.width/2)*z,q.y+(b.y+b.height/2)*z]},s)
 const open=id=>p.evaluate(id=>{const d=cal.getElementById(id);return !!d&&!d.hidden&&!d.__closing},id)
 const active=()=>p.evaluate(()=>cal.querySelector('.pill.active').id)
 // press, look, release: as a hand does it
 async function press(s,id){await p.mouse.move(...await at(s));await p.mouse.down();await p.waitForTimeout(60);const stays=id&&await open(id);await p.mouse.up();await p.waitForTimeout(500);if(id)assert.ok(stays,id+' stays open while '+s+' is pressed')}
 await press('#miniCalBtn');assert.ok(await open('hxDate'))
 await press('#hxDate .hx-dp-title','hxDate');assert.ok(await open('hxDate'),'a press beside the days keeps it')
 await press('#hxDate [data-date="07.12.2026"]','hxDate');await p.waitForTimeout(400);assert.equal(await active(),'p-07-12-2026');assert.ok(!await open('hxDate'))
 await press('#miniCalBtn');await press('#hxDate [data-dp="today"]','hxDate');await p.waitForTimeout(400);assert.equal(await active(),'p-21-12-2026')
 await press('#miniCalBtn');await press('#miniCalBtn');assert.ok(!await open('hxDate'),'its button closes it')
 // the tools menu, and the two windows it opens
 await press('#hxTop [data-menu="tools"]');assert.ok(await open('hxPop'));await press('#hxPop [data-tool="cal"]','hxPop');assert.ok(await open('hxDate'));await press('#hxDate [data-date="08.12.2026"]','hxDate');await p.waitForTimeout(400);assert.equal(await active(),'p-08-12-2026')
 await press('#hxTop [data-menu="tools"]');await press('#hxPop [data-tool="phones"]','hxPop');assert.ok(await open('hxPhones'));await press('#hxPhones input','hxPhones');assert.ok(await open('hxPhones'))
 // a click elsewhere closes: in the calendar and on the dock
 await p.mouse.click(960,900);await p.waitForTimeout(500);assert.ok(!await open('hxPhones'))
 await press('#miniCalBtn');assert.ok(await open('hxDate'));await p.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,composed:true})));await p.waitForTimeout(400);assert.ok(!await open('hxDate'),'a click on the dock closes it')
 assert.deepEqual(errors,[]);console.log(process.env.SITE,'ok')
}finally{await a.close()}
