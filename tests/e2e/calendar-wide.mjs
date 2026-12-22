// An enlarged window (2048 px and wider): the side cards' stepper stays clear of the next shift's time,
// and the night's start and end can be changed. SITE=dist or module-dist.
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
const a=await lab()
try{
 for(const [width,height] of [[1920,1080],[2560,1300],[3840,2000]]){
  const {ctx,p,errors}=await a.open(1,{viewport:{width,height}},true)
  await p.goto(a.origin+'/',{waitUntil:'load'})
  await p.waitForFunction(()=>document.querySelector('#mk-app-loader')?.style.display==='none')
  await p.waitForTimeout(1500)
  await p.evaluate(()=>{window.cal=()=>window.RGCalendar?.root||document.getElementById('calIframe').contentDocument})
  const cards=await p.evaluate(()=>[...cal().querySelectorAll('.mk-side-card')].map(c=>{
   const box=q=>{const b=c.querySelector(q)?.getBoundingClientRect();return b&&[b.left,b.right]}
   const b=c.getBoundingClientRect()
   return {card:[b.left,b.right],fat:box('.sf-fat'),next:box('.sf-bn')}
  }))
  assert.ok(cards.some(c=>c.fat&&c.next),'a card with a stepper and a next shift')
  for(const c of cards.filter(c=>c.fat)){
   assert.ok(c.fat[0]>=c.card[0]&&c.fat[1]<=c.card[1],width+': stepper inside its card '+JSON.stringify(c))
   if(c.next)assert.ok(c.fat[0]>=c.next[1],width+': stepper beside the time '+JSON.stringify(c))
  }
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-'+width+'.png'})
  await p.evaluate(()=>window.toggleNsFromParent())
  await p.waitForFunction(()=>cal().querySelectorAll('#nsPanel select.nss').length===2)
  await p.waitForTimeout(1200)
  const times=()=>p.evaluate(()=>[...cal().querySelectorAll('#nsPanel .nss-display')].map(e=>e.textContent))
  for(const i of [0,1]){
   const before=(await times())[i]
   const at=await p.evaluate(i=>{const b=cal().querySelectorAll('#nsPanel select.nss')[i].getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]},i)
   // in the iframe version the frame's own place and size on the page count too
   const off=await p.evaluate(()=>{const f=window.RGCalendar?.root?null:document.getElementById('calIframe');if(!f)return [0,0,1];const b=f.getBoundingClientRect();return [b.x,b.y,b.width/f.contentWindow.innerWidth]})
   await p.mouse.click(off[0]+at[0]*off[2],off[1]+at[1]*off[2]);await p.waitForTimeout(400)
   const [text,x,y]=await p.evaluate(before=>{const e=[...cal().querySelectorAll('.ns-wheel-item')].find(e=>/^\d/.test(e.textContent)&&e.textContent!==before),b=e.getBoundingClientRect();return [e.textContent,b.x+b.width/2,b.y+b.height/2]},before)
   // the panel is drawn anew behind the open list (new fatigue numbers, another computer's change)
   await p.evaluate(()=>cal().dispatchEvent(new CustomEvent('minka:fatigue-updated')));await p.waitForTimeout(100)
   await p.mouse.click(off[0]+x*off[2],off[1]+y*off[2]);await p.waitForTimeout(600)
   assert.equal((await times())[i],text,width+': the night takes the chosen time')
  }
  assert.deepEqual(errors,[])
  await ctx.close()
 }
 console.log('ok')
}finally{await a.close()}
