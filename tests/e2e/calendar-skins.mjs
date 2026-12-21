import {lab} from './engine-lab.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const raw=fs.readFileSync('kalendars/js/page/minka-skins.js','utf8')
const grads=[...raw.split('var GRADS = [')[1].split('];')[0].matchAll(/id:\s*'([^']+)'/g)].map(m=>m[1])
const builds=[]
for(const root of [process.env.B||'dist',process.env.C||'module-dist']){
 process.env.SITE=root
 const a=await lab()
 try{
  const {p,frame,start,errors}=await a.open(1)
  await start()
  await p.waitForTimeout(1400)
  const skins=await frame().evaluate(grads=>{
    const w=window.RGCalendar?.api||window,d=w.document
    const ids=new Set(w.MinkaSkinKit.IMG_GROUPS.flatMap(g=>g.ids))
    for(const m of w.MinkaCardMaterials||[])ids.add(m.id)
    const result={}
    const sample=d.querySelector('#grafiks-list .card')
    for(const t of ['grad','img'])for(const id of t==='grad'?grads:ids){
     const card=sample.cloneNode(true)
     w.mkApplySkinToEl(card,{t,id})
     const bg=card.style.getPropertyValue('--mk-skin-img')
     result[t+':'+id]=bg.replaceAll(location.origin,'')
    }
    return result
  },grads)
  const empty=[],missing=[]
  for(const [k,bg] of Object.entries(skins)){
   if(!bg)empty.push(k)
   if(k.startsWith('img:')){
    const u=bg.match(/url\(["']?([^"')]+)/)?.[1]
    if(!u||!fs.existsSync(root+new URL(u,a.origin).pathname))missing.push(k)
   }
  }
  const images=Object.entries(skins).filter(([id])=>id.startsWith('img:')).map(([,v])=>v.match(/url\(["']?([^"')]+)/)?.[1])
  const undecodable=await frame().evaluate(async urls=>{
    const failed=[]
    for(let i=0;i<urls.length;i+=6)await Promise.all(urls.slice(i,i+6).map(async url=>{
      const img=new Image()
      img.src=url
      try{await img.decode()}catch{failed.push(url)}
    }))
    return failed
  },images)
  console.log(root,JSON.stringify({entries:Object.keys(skins).length,gradients:grads.length,empty,missing,undecodable,errors}))
  assert.deepEqual([empty,missing,undecodable],[[],[],[]])
  builds.push(skins)
  assert.deepEqual(errors,[])
 }finally{await a.close()}
}
const changed=Object.keys({...builds[0],...builds[1]}).filter(k=>builds[0][k]!==builds[1][k])
console.log('changed',changed.length,changed.slice(0,5).map(k=>[k,...builds.map(x=>x[k])]))
assert.equal(changed.length,0)
