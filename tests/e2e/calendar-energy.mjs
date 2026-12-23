// One person, one energy: the side card and the big card agree with coffee in the body, and the arrow on a PIN-locked
// card asks for the PIN first instead of changing the number and taking it back.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
process.env.SITE||='module-dist'
const a=await lab()
try{const {p,start,errors}=await a.open(1,{viewport:{width:1920,height:1080}},true);await start();await p.waitForTimeout(2500)
 const who=await p.evaluate(()=>{window.cal=window.RGCalendar?.root||document.querySelector('#calIframe').contentDocument;window.win=window.RGCalendar?.api||document.querySelector('#calIframe').contentWindow
  window.nums=n=>{const s=[...cal.querySelectorAll('.mk-side-card')].find(c=>c.dataset.worker===n),b=[...cal.querySelectorAll('#grafiks-list .mk-mid-card')].find(c=>c.dataset.worker===n);return [parseInt(s.querySelector('.sf-num').textContent),parseInt(b.querySelector('.mk-mid-meta-value').textContent),+b.querySelector('.mk-mid-meta-value').dataset.fat]}
  return [...cal.querySelectorAll('#radiographers-duty .mk-side-card')].map(c=>c.dataset.worker)[1]})
 const nums=()=>p.evaluate(n=>nums(n),who),press=d=>p.evaluate(([n,d])=>[...cal.querySelectorAll('.mk-side-card')].find(c=>c.dataset.worker===n).querySelector(`.sf-adj [data-d="${d}"]`).click(),[who,d])
 const before=await nums();assert.equal(before[0],before[1],'the same without coffee '+before)
 await p.evaluate(n=>{Object.defineProperty(win,'__minkaCaffeineNow',{get:()=>x=>x===n?{src:'coffee',mg:95,pts:7}:null,set(){}});cal.dispatchEvent(new CustomEvent('minka:coffee-changed'))},who);await p.waitForTimeout(400)
 const cup=await nums();assert.deepEqual(cup,[before[0]+7,before[0]+7,before[2]],'both cards count the caffeine '+cup)
 await p.evaluate(()=>win.mkRedrawDay?.());await p.waitForTimeout(600);assert.deepEqual(await nums(),cup,'also when the day is drawn again')
 // locked: nothing moves and nothing is sent until the PIN is right
 await p.evaluate(n=>{let s=null;window.sent=[];const f=win.MinkaApi.apiFetch;win.MinkaApi.apiFetch=(u,o)=>{if(String(u).startsWith('/api/skins')&&o?.method==='POST')sent.push(o.json);return f(u,o)}
  window.__mkUnifiedMedia=Object.assign({},window.__mkUnifiedMedia,{getSession:()=>s,signIn:x=>{s=x},api:async(k,b)=>k==='pin-status'?{hasPin:true}:b.pin==='1234'?{session:{name:n,sessionToken:'t'.repeat(64)}}:Promise.reject(Error('Nepareizs PIN'))});win.MinkaCardLock.refused(n)},who)
 await press(-5);await p.waitForTimeout(400);const dlg=()=>p.evaluate(()=>{const d=cal.querySelector('dialog.wm-pin');return !!d&&d.open&&d.getBoundingClientRect().width>200&&getComputedStyle(d).borderRadius==='28px'})
 assert.ok(await dlg(),'the PIN is asked for');assert.equal(await p.evaluate(()=>cal.querySelector('.wm-pin-text').textContent),'Ievadi savu PIN');if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'pin.png'});assert.deepEqual(await nums(),cup);assert.equal(await p.evaluate(()=>sent.length),0)
 const enter=v=>p.evaluate(v=>{const d=cal.querySelector('dialog.wm-pin');d.querySelector('.wm-pin-in').value=v;d.querySelector('.wm-pin-ok').click()},v)
 await enter('9999');await p.waitForTimeout(300);assert.ok(await dlg());assert.deepEqual(await nums(),cup)
 await enter('1234');await p.waitForTimeout(900);assert.ok(!await dlg());const low=await nums();assert.deepEqual(low.slice(0,2),[cup[0]-5,cup[0]-5],'then the press counts, on both cards '+low)
 // signed in: two quick presses are one save
 await p.evaluate(()=>{sent.length=0});await press(-5);await p.waitForTimeout(150);await press(-5);await p.waitForTimeout(1500);assert.deepEqual((await nums()).slice(0,2),[cup[0]-15,cup[0]-15]);const sent=await p.evaluate(()=>sent);assert.equal(sent.length,1,'one save');assert.match(sent[0].skin,/(^|;)fa:15,/);assert.equal(sent[0].mediaSession.length,64)
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'energy.png'})
 assert.deepEqual(errors,[]);console.log(process.env.SITE,'ok',before,cup,await nums())
}finally{await a.close()}
