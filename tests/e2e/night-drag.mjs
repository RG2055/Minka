// Nakts: a bed and a card can be dragged with a finger and with the mouse; nothing is left behind.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
const a=await lab(),shots=process.env.SHOTS
await Promise.all([[390,844,3,true,'touch'],[1024,768,2,false,'touch'],[1366,650,1,false,'mouse']].map(async([w,h,s,m,how])=>{
 const {p,c,errors}=await a.open(1,{viewport:{width:w,height:h},deviceScaleFactor:s,hasTouch:how==='touch',isMobile:m},true)
 await p.goto(a.origin+(m?'/mobile.html':'/'),{waitUntil:'load'})
 await p.waitForFunction(()=>{const f=document.querySelector('#calIframe');window.R=window.RGCalendar?.root||f?.contentDocument;window.A=window.RGCalendar?.api||f?.contentWindow;return R?.querySelectorAll('#grafiks-list .card').length>=4&&A?.toggleNsOverlay})
 await p.waitForTimeout(2000);await p.evaluate(()=>{window.q=s=>R.querySelector(s);A.toggleNsOverlay(true)})
 await p.waitForFunction(()=>q('.ns-room-bed[data-i="1"]'));await p.waitForTimeout(3000)
 const at=s=>p.evaluate(s=>{const r=q(s).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},s)
 const T=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
 const down=how==='touch'?async(x,y)=>{await T('touchStart',x,y);await p.waitForTimeout(260)}:async(x,y)=>{await p.mouse.move(x,y);await p.mouse.down()}
 const move=how==='touch'?(x,y)=>T('touchMove',x,y):(x,y)=>p.mouse.move(x,y),up=how==='touch'?()=>T('touchEnd'):()=>p.mouse.up()
 const order=s=>p.evaluate(s=>[...R.querySelectorAll(s)].map(e=>[e.dataset.worker,Math.round(e.getBoundingClientRect().left),Math.round(e.getBoundingClientRect().top)].join('@')).sort().join('|'),s)
 for(const [what,A,B] of [['bed','.ns-room-bed[data-i="0"]','.ns-room-bed[data-i="1"]'],['card','.nsc-full-card[data-i="0"]','.nsc-full-card[data-i="1"]']]){
  await p.evaluate(s=>q(s).scrollIntoView({block:'center'}),A);await p.waitForTimeout(400)
  const list=what==='bed'?'.ns-room-bed[data-i]':'.nsc-full-card',was=await order(list),x=await at(A),y=await at(B)
  await down(...x);for(let i=1;i<=12;i++){await move(x[0]+(y[0]-x[0])*i/12,x[1]+(y[1]-x[1])*i/12);await p.waitForTimeout(16)}
  await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>R.querySelectorAll('.ns-lift').length+'/'+R.querySelectorAll('.ns-yield').length),'1/1',`${w} ${how}: the ${what} is lifted and the other gives way`)
  if(shots)await p.screenshot({path:`${shots}/${w}-${what}.png`})
  await up();await p.waitForTimeout(900)
  assert.notEqual(await order(list),was,`${w} ${how}: the ${what}s traded places`)
  assert.equal(await p.evaluate(()=>R.querySelectorAll('.ns-lift,.ns-yield,.ns-landing,.ns-lift-shade,.ns-carrying').length+document.querySelectorAll('.ns-lift-shield').length),0,`${w} ${how}: nothing left behind`)
 }
 assert.equal(errors.length,0,errors.join())
}))
await a.close();console.log('night drag: finger and mouse')
