import {lab} from './engine-lab.mjs'
import {PNG} from 'pngjs'
import pixelmatch from 'pixelmatch'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const raw=fs.readFileSync('kalendars/js/page/minka-skins.js','utf8')
const grads=[...raw.split('var GRADS = [')[1].split('];')[0].matchAll(/id:\s*'([^']+)'/g)].map(m=>m[1])
const path=process.env.TAG||'tiles'
const ref=[],report=[]
for(const [id,site] of Object.entries({A:process.env.A,F:process.env.F||'module-dist'})){
 process.env.SITE=site
 const a=await lab()
 try{
  const {p,frame,start,errors}=await a.open(1)
  await start()
  await p.waitForTimeout(2100)
  const f=frame()
  const items=await f.evaluate(grads=>{
   const w=window.RGCalendar?.api||window,d=w.document
   const ids=new Set(w.MinkaSkinKit.IMG_GROUPS.flatMap(g=>g.ids))
   for(const m of w.MinkaCardMaterials||[])ids.add(m.id)
   const host=d.createElement('div')
   host.id='audit-sheet'
   host.style.cssText='position:fixed;left:8px;top:8px;width:1000px;height:640px;display:grid;grid-template-columns:repeat(5,200px);grid-template-rows:repeat(4,160px);background:#111;z-index:2147483647;pointer-events:none'
   const style=d.createElement('style')
   style.textContent='#audit-sheet *,#audit-sheet *::before,#audit-sheet *::after{animation:none!important;transition:none!important}'
   // Skin rules depend on the grid ancestor. Use a shallow copy in the
   // isolated test sheet to keep the live calendar's own layout untouched.
   const grid=d.getElementById('grafiks-list').cloneNode(false)
   grid.style.cssText='display:contents!important'
   host.appendChild(grid)
   d.head.appendChild(style);d.body.appendChild(host)
   return [...grads.map(id=>({t:'grad',id})),...[...ids].map(id=>({t:'img',id}))]
  },grads)
  assert.equal(items.length,440)
  const hashes=new Set()
  for(let offset=0;offset<items.length;offset+=20){
   const batch=items.slice(offset,offset+20)
   const info=await f.evaluate(async batch=>{
    const w=window.RGCalendar?.api||window,d=w.document
    const host=d.getElementById('audit-sheet').firstElementChild,base=d.querySelector('#grafiks-list .card[data-worker]')
    host.replaceChildren()
    const result=[]
    await Promise.all(batch.map(async skin=>{
     const card=base.cloneNode(true)
     for(const [k,v] of Object.entries({position:'relative',transform:'none',translate:'none',rotate:'none',scale:'none',top:'0',left:'0',width:'152px',height:'152px',margin:'4px',opacity:'1','min-width':'0','min-height':'0'}))card.style.setProperty(k,v,'important')
     w.mkApplySkinToEl(card,skin)
     host.appendChild(card)
     const bg=card.style.getPropertyValue('--mk-skin-img')
     const src=bg.match(/url\(["']?([^"')]+)/)?.[1]
     result.push([skin.id,bg.replaceAll(location.origin,'')])
     if(src){const img=new Image();img.src=src;await img.decode()}
    }))
    await d.fonts.ready
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    return result
   },batch)
   // A decode promise can resolve before the compositor replaces every tile.
   // Require two identical frames of the same sheet independently per build.
   const take=()=>f.locator('#audit-sheet').screenshot()
   let before=await take(),stable=false
   for(let frame=0;frame<5;frame++){
    await p.waitForTimeout(140)
    const next=await take()
    if(next.equals(before)){stable=true;break}
    console.log('repaint',id,offset,frame)
    before=next
   }
   assert.ok(stable,'unstable '+id+' sheet '+offset)
   fs.writeFileSync(path+'-'+id+offset+'.png',before)
   const png=PNG.sync.read(before)
   for(let j=0;j<20;j++){
    const tile=new PNG({width:152,height:152})
    PNG.bitblt(png,tile,4+j%5*200,4+Math.floor(j/5)*160,152,152,0,0)
    const hash=createHash('sha256').update(tile.data).digest('hex')
    hashes.add(hash)
    if(id==='A')ref.push({tile,meta:info[j]})
    else{
     const r=ref[offset+j]
     assert.deepEqual(info[j],r.meta)
     const n=pixelmatch(r.tile.data,tile.data,null,152,152,{threshold:0.08})
     report.push({id:info[j][0],pixels:n,total:152*152})
    }
   }
  }
  console.log(id,hashes.size,errors)
  assert.equal(hashes.size,440,'identical or unpainted cards')
  assert.deepEqual(errors,[])
 }finally{await a.close()}
}
fs.writeFileSync(path+'.json',JSON.stringify(report))
console.log('compared',report.length,'changed',report.filter(r=>r.pixels).length,'worst',report.toSorted((a,b)=>b.pixels-a.pixels).slice(0,4))
assert.ok(report.every(r=>r.pixels/r.total<.005))
