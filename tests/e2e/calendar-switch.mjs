// The first day switches after a start (no snapshot of the page, the picked day shown) and the radio's dancers:
// inside the mood's bubble while the music plays, gone when it stops. SITE=dist or module-dist.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
const a=await lab()
try{
 const {ctx,p,errors}=await a.open(1,{serviceWorkers:'allow',viewport:{width:1920,height:950}},true)
 await ctx.addInitScript(()=>{window.snapshots=0;for(const P of [Element.prototype,Document.prototype]){const o=P.startViewTransition;if(o)P.startViewTransition=function(...x){window.top.snapshots++;return o.apply(this,x)}}})
 await p.goto(a.origin+'/',{waitUntil:'load'})
 await p.waitForFunction(()=>document.querySelector('#mk-app-loader')?.style.display==='none')
 await p.evaluate(()=>{window.cal=()=>window.RGCalendar?.root||document.getElementById('calIframe').contentDocument})
 const pick=async day=>{
  await p.evaluate(d=>cal().querySelectorAll('#grafiks-scroller .pill')[d-1].click(),day)
  await p.waitForFunction(d=>{const t=cal().querySelector('#grafiks-dateTitle').textContent;return new RegExp('(^|\\D)0?'+d+'(\\D|$)').test(t)},day,{timeout:1500})
 }
 for(const day of [27,3,22,23])await pick(day)
 assert.equal(await p.evaluate(()=>snapshots),0,'a day switch must not snapshot the page')
 const dancers=()=>p.evaluate(()=>{
  const b=cal().querySelector('.mk-bowl');if(!b)return null
  const l=b.parentNode.querySelector('.rg-mood-glass-lens'),r=b.getBoundingClientRect(),g=l.getBoundingClientRect()
  return {inside:r.width>40&&r.left>=g.left-1&&r.right<=g.right+1&&r.top>=g.top-1&&r.bottom<=g.bottom+1,opacity:+getComputedStyle(b).opacity,frame:[...b.querySelectorAll('i')].map(i=>i.style.transform+i._n).join()}
 })
 await p.evaluate(()=>document.getElementById('radioIdleBtn').click())
 await p.waitForFunction(()=>typeof window.play==='function');await p.waitForTimeout(1600)
 await p.evaluate(()=>window.play(location.origin+'/lab.mp3','Lab'))
 await p.waitForFunction('!audio.paused && audio.currentTime>0.1')
 await p.evaluate(()=>window.toggleRadio())
 await p.waitForFunction(()=>{const m=document.getElementById('radioMini');return !m.hidden&&m.classList.contains('rgm-playing')})
 await p.waitForFunction(()=>{const b=cal().querySelector('.mk-dancing > .mk-bowl');return b&&+getComputedStyle(b).opacity===1},null,{timeout:8000})
 const one=await dancers();await p.waitForTimeout(700);const two=await dancers()
 assert.ok(one.inside&&two.inside,'dancers inside the bubble '+JSON.stringify(two))
 const sharp=await p.evaluate(()=>{const c=cal().querySelector('.mk-bowl i > canvas'),f=window.RGCalendar?.root?null:document.getElementById('calIframe');return c.width/(c.getBoundingClientRect().width*(f?f.getBoundingClientRect().width/f.contentWindow.innerWidth:1)*devicePixelRatio)})
 assert.ok(sharp>.8,'dancers drawn at the size shown '+sharp)
 assert.notEqual(one.frame,two.frame,'dancers move')
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-play.png'})
 await pick(24);await p.waitForTimeout(600)
 const three=await dancers();assert.ok(three.inside&&three.opacity===1,'after a day switch '+JSON.stringify(three))
 await p.evaluate(()=>audio.pause());await p.waitForTimeout(1200)
 assert.equal((await dancers()).opacity,0,'dancers leave with the music')
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-pause.png'})
 assert.deepEqual(errors,[])
 await ctx.close()
 // a sharp screen loads the 2x pictures: the dream clouds over the night's beds
 const night=await a.open(1,{serviceWorkers:'block',viewport:{width:1440,height:820},deviceScaleFactor:2},true),missing=[]
 night.p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(a.origin))missing.push(r.url())})
 await night.p.goto(a.origin+'/',{waitUntil:'load'})
 await night.p.waitForFunction(()=>document.querySelector('#mk-app-loader')?.style.display==='none')
 await night.p.waitForFunction(()=>typeof window.toggleNsFromParent==='function')
 await night.p.evaluate(()=>{window.cal=()=>window.RGCalendar?.root||document.getElementById('calIframe').contentDocument;window.toggleNsFromParent()})
 await night.p.waitForFunction(()=>{const c=[...cal().querySelectorAll('.ns-dream-cloud')];return c.length&&c.every(i=>i.naturalWidth&&/240\.webp/.test(i.currentSrc))},null,{timeout:30000})
 assert.deepEqual(missing,[])
 console.log('ok')
}finally{await a.close()}
