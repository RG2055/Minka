import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {PNG} from 'pngjs'
import pixelmatch from 'pixelmatch'
const failures=[]
const ref=new Map(),tag=process.env.TAG||'state'
for(const [id,site] of Object.entries({A:process.env.A,F:process.env.F||'module-dist'})){
 process.env.SITE=site
 const a=await lab()
 try{
  const {p,frame,start,errors}=await a.open(1)
  await start()
  await p.locator('#mk-app-loader').waitFor({state:'hidden'})
  await p.waitForTimeout(3200)
  p.setDefaultTimeout(7500)
  const f=frame(),pill=f.locator('#grafiks-scroller .pill').nth(3),card=f.locator('#grafiks-list .card').first()
  async function capture(name,loc,wait=150){
   await p.waitForTimeout(wait)
   const result=await loc.evaluate(el=>{
    const style=pseudo=>{
     const s=getComputedStyle(el,pseudo)
     return Object.fromEntries(['fontSize','fontFamily','color','backgroundColor','fontWeight','display','zIndex','overflow','animationName','transitionProperty','content','opacity','borderRadius','lineHeight'].map(k=>[k,s[k]]))
    }
    const cs=getComputedStyle(el)
    const variables=Object.fromEntries([...cs].filter(k=>k.startsWith('--')).map(k=>[k,cs.getPropertyValue(k).trim().replaceAll(location.origin,'')]))
    const root=el.getRootNode(),b=el.getBoundingClientRect(),at=root.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
    return {element:style(),before:style('::before'),after:style('::after'),variables,hover:el.matches(':hover'),active:el.matches(':active'),focus:root.activeElement===el,pressed:el.getAttribute('aria-pressed'),title:el.title,hit:el.contains(at),class:el.className.toString()}
   })
   const box=await loc.boundingBox()
   assert.ok(box?.width&&box?.height,name)
   const clip={x:Math.max(0,Math.floor(box.x)-4),y:Math.max(0,Math.floor(box.y)-4),width:Math.ceil(box.width)+8,height:Math.ceil(box.height)+8}
   const im=PNG.sync.read(await p.screenshot({path:tag+'-'+id+'-'+name+'.png',clip}))
   fs.writeFileSync(tag+'-'+id+'-'+name+'.json',JSON.stringify({result,box}))
   if(id==='A')ref.set(name,{result,box,im})
   else {
    const orig=ref.get(name)
    const pixels=im.width===orig.im.width&&im.height===orig.im.height?pixelmatch(im.data,orig.im.data,null,im.width,im.height,{threshold:.1}):null
    const changes=[]
    for(const t of ['element','before','after'])for(const [k,v] of Object.entries(result[t]))if(v!==orig.result[t][k])changes.push(t+'.'+k)
    const vars=Object.keys(orig.result.variables).filter(k=>result.variables[k]!==orig.result.variables[k])
    if(name==='ruler'||name==='hover')assert.deepEqual(vars.filter(k=>k!=='--mk-day-photo'),[])
    console.log(JSON.stringify({name,pixels,area:im.width*im.height,changes,vars:vars.length,hit:result.hit,hover:result.hover,active:result.active,focus:result.focus,pressed:result.pressed,shift:Math.max(...Object.keys(box).map(k=>Math.abs(box[k]-orig.box[k])))}))
    // Mouse focus is deliberately retained in B8+ for keyboard continuation.
    // The old div had no tabindex. Its visual pressed state must still match.
    const mousePick=name==='pressed'||name==='selected'
    if(mousePick){
     assert.equal(result.focus,true)
     assert.equal(result.pressed,'true')
     assert.equal(pixels,0,name)
    }
    for(const k of ['active','focus','pressed','hit','hover']){
     if(k==='focus'&&mousePick)continue
     if(result[k]!==orig.result[k])failures.push([name,k,result[k],orig.result[k]])
    }
   }
  }
  await capture('ruler',f.locator('.sl-ruler').first())
  await pill.hover()
  await capture('hover',pill,560)
  // A omitted tabindex=-1 on unselected days, corrected in B8.
  // Compare keyboard focus on the same focusable day, then exercise the fix.
  const current=f.locator('#grafiks-scroller .pill[tabindex="0"]').first()
  await current.focus()
  await capture('focus',current)
  assert.ok(await current.evaluate(e=>e.getRootNode().activeElement===e))
  await current.evaluate(e=>e.blur())
  await pill.hover()
  await p.mouse.down()
  await capture('pressed',pill,550)
  await p.mouse.up()
  await p.waitForTimeout(850)
  await capture('selected',pill)
  await card.hover()
  await capture('card',card,750)
  await card.click({button:'right'})
  await f.locator('#mk-ctx-menu .mk-ctx-item').first().hover()
  await capture('context',f.locator('#mk-ctx-menu'),550)
  await p.mouse.move(1,1)
  await f.evaluate(()=> (window.RGCalendar?.api||window).g_toggleView())
  await capture('list',f.locator('#grafiks-list'),650)
  await f.evaluate(()=> (window.RGCalendar?.api||window).g_toggleView())
  await capture('grid',f.locator('#grafiks-list'),700)
  await card.click()
  await capture('popup',f.locator('#worker-modal'),700)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(650)
  // Open the existing picker without recording a drink. The tooltip lives
  // inside the overlay and can be clipped even when its anchor is visible.
  await card.locator('.mk-coffee-add').evaluate(button=>button.click())
  const info=f.locator('.mk-caf-info').first(),tip=info.locator('.mk-caf-tip')
  await p.waitForTimeout(500)
  await info.hover()
  await capture('tooltip',tip,400)
  const bounds=await tip.boundingBox()
  assert.ok(bounds && bounds.x>=0 && bounds.y>=0 &&
    bounds.x+bounds.width<=p.viewportSize().width &&
    bounds.y+bounds.height<=p.viewportSize().height)
  assert.equal(await tip.evaluate(el=>getComputedStyle(el).opacity),'1')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(450)
  if(id==='F'){
   const other=f.locator('#grafiks-scroller .pill').nth(7)
   await other.focus()
   assert.ok(await other.evaluate(e=>e.getRootNode().activeElement===e))
   await other.evaluate(e=>e.blur())
  }
  await f.locator('.mk-cl-more').first().click()
  await capture('menu',f.locator('.mk-cl-panel').first(),550)
  await capture('menu-control',f.locator('.mk-cl-panel [data-tab=layout]').first())
  assert.deepEqual(errors,[])
 }finally{await a.close()}
}

assert.deepEqual(failures,[])
