import {lab} from './engine-lab.mjs'
import {PNG} from 'pngjs'
import pixelmatch from 'pixelmatch'
import assert from 'node:assert/strict'
const sites={B:process.env.B||'dist',C:process.env.C||'module-dist'}
const tag=process.env.TAG||'check'
const pairs=new Map()
for(const [id,site] of Object.entries(sites)){
 process.env.SITE=site
 const a=await lab()
 try{
  for(const [url,sizes] of [
   ['/',[[1280,720],[1366,768],[1440,900],[1680,920],[1920,1080],[2560,1440],[3840,2160],[1440,900]]],
   ['/?app=rad',[[1440,900],[1920,1080]]],
   ['/mobile.html',[[320,568],[390,844],[430,932],[844,390]]]
  ]){
   const {ctx,p,errors}=await a.open(1,{viewport:{width:sizes[0][0],height:sizes[0][1]}})
   await ctx.addInitScript(()=>sessionStorage.setItem('radIntroSeen','1'))
   await ctx.addInitScript(()=>localStorage.setItem('mk_header_appearance_v1',JSON.stringify({background:'riga',palette:'peach',daily:false})))
   await p.goto(a.origin+url,{waitUntil:'domcontentloaded'})
   await p.locator('#mk-app-loader').waitFor({state:'hidden',timeout:12000})
   await p.waitForTimeout(1900)
   for(const [idx,[width,height]] of sizes.entries()){
    const key=url.slice(1).replace(/\W/g,'')+width+'-'+idx
    if(idx){await p.setViewportSize({width,height});await p.waitForTimeout(1100)}
    const info=await p.evaluate(async()=>{
     const f=document.getElementById('calIframe'),d=f?.contentDocument||window.RGCalendar?.root
     if(!d)return {missing:true}
     await d.fonts.ready
     const w=f?.contentWindow||RGCalendar.api
     const list=[d.documentElement,d.body,d.querySelector('#grafiks-app'),d.querySelector('#radiographers-duty'),...d.querySelectorAll('#grafiks-list .card')]
     const names=[...d.querySelectorAll('#radiographers-duty .sf-id b,#radiologists-duty .sf-id b')].map(e=>{
      const r=d.createRange()
      r.selectNodeContents(e)
      const width=f?r.getBoundingClientRect().width:w.rect(r).width
      return [e.textContent,width,parseFloat(getComputedStyle(e).fontSize)]
     }).filter(([,width])=>width>0)
     return {names,frame:!!f,width:w.innerWidth,height:w.innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,
      boxes:list.map(el=>{if(!el)return [];const b=f?el.getBoundingClientRect():w.rect(el);return [b.x,b.y,b.width,b.height].map(Math.round)})}
    })
    const png=await p.screenshot({path:tag+'-'+id+'-'+key+'.png'})
    if(id==='B'){pairs.set(key,{png,info});continue}
    const ref=pairs.get(key)
    const diff=pixelmatch(PNG.sync.read(ref.png).data,PNG.sync.read(png).data,null,width,height,{threshold:0.1})
    assert.ok(!info.missing && !info.frame && ref.info.frame)
    const delta=info.boxes.flat().map((v,i)=>Math.abs(v-ref.info.boxes.flat()[i]))
    const names=info.names.map(([name,width,size],i)=>{
     const [text,old,fs]=ref.info.names[i]||[]
     return text===name?[Math.abs(width-old),Math.abs(size-fs)]:[]
    })
    const textDelta=+Math.max(0,...names.flat()).toFixed(2)
    console.log(JSON.stringify({key,width,height,textDelta,textPairs:names.filter(n=>n.length).length,percent:+(100*diff/(width*height)).toFixed(4),maxShift:Math.max(...delta),cards:info.boxes.length-4,overflow:info.overflow,errors,...(Math.max(...delta)>2?{B:ref.info,C:info}:{})}))
    assert.equal(info.boxes.length,ref.info.boxes.length)
    assert.equal(info.overflow,0,key+' clipped content')
    assert.ok(Math.max(...delta)<=2,key+' displaced content')
    if(width>=2560){
     assert.ok(names.length>0&&names.every(n=>n.length),key+' missing names')
     assert.ok(textDelta<=2,key+' mismatched text '+JSON.stringify([ref.info.names,info.names]))
    }
    assert.deepEqual(errors,[])
   }
   await ctx.close()
  }
 }finally{await a.close()}
}
