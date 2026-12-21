// Run against actual built resources. NEGATIVE points at the archived pre-fix C.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {lab} from './engine-lab.mjs'
const read=(dir,f)=>fs.readFileSync(dir+'/'+f,'utf8')
function inventory(dir){
 const broken=[],images=[],skipped=[]
 for(const f of fs.readdirSync(dir,{recursive:true}).filter(x=>/\.(?:m?js|html|css|svg)$/.test(x))){
  const s=read(dir,f)
  const integrated=f==='kalendars/calendar.mjs'||f.startsWith('kalendars/ui/')
  for(const m of s.matchAll(/(?:url\(\s*|(?:xlink:)?href\s*=\s*)(?:\\?["'])?([^"'()\s]*?%23[\w.-]+)/gi)){
   if(!m[1].startsWith('%23')&&integrated)broken.push([f,m.index,m[1]])
  }
  if(f.endsWith('.svg'))images.push([f,s])
  for(const m of s.matchAll(/data:image\/svg\+xml[^,]{0,40},((?:%3c|<)svg(?:(?!data:image\/svg\+xml)[\s\S]){1,60000}?(?:%3c|<)(?:%2f|\/)svg(?:%3e|>))/gi)){
   try{images.push([f+':'+m.index,decodeURIComponent(m[1].replace(/%(?![\da-f]{2})/gi,'%25')).replaceAll('\\"','"')])}catch{skipped.push(f+':'+m.index)}
  }
 }
 return {broken,images,skipped}
}
export function check(root){
 const missing=[],defs=new Map(),types={},duplicates=[]
 for(const el of root.querySelectorAll('[id]')){
  if(defs.has(el.id)&&el.closest('svg'))duplicates.push(el.id)
  defs.set(el.id,el)
 }
 for(const el of root.querySelectorAll('*')){
  for(const k of el.getAttributeNames()){
   const value=el.getAttribute(k)
   if(!value||value.includes('data:image/'))continue
   const ids=Array.from(value.matchAll(/url\(\s*["']?#([^"')\s]+)/gi),m=>m[1])
   if((k==='href'||k==='xlink:href')&&el.closest('svg')&&value.startsWith('#'))ids.push(value.slice(1))
   for(const id of ids){
    const type=defs.get(id)?.localName
    types[type]=(types[type]||0)+1
    if(!type || ({mask:['mask'],'clip-path':['clipPath'],filter:['filter'],fill:['linearGradient','radialGradient','pattern'],stroke:['linearGradient','radialGradient','pattern']}[k]?.includes(type)===false))missing.push([el.localName,k,id,type])
   }
  }
 }
 return {missing,duplicates,types}
}
if(process.env.NEGATIVE){
 const old=inventory(process.env.NEGATIVE)
 console.log('negative',old.broken.length,Object.entries(Object.groupBy(old.broken,r=>r[0])).map(([k,v])=>[k,v.length]))
 assert.equal(old.broken.length,45)
}
process.env.SITE||='module-dist'
const {broken,images,skipped}=inventory(process.env.SITE)
assert.deepEqual(broken,[])
const a=await lab()
try{
 const {p,frame,start}=await a.open(1)
 await p.addInitScript({content:'window.__check='+check.toString()})
 await start()
 await p.waitForTimeout(1400)
 const report=await p.evaluate(input=>{
  const result={total:input.length,refs:{},invalid:[],bad:[],templates:[]}
  for(const [file,s] of input){
   const doc=new DOMParser().parseFromString(s,'image/svg+xml')
   if(doc.querySelector('parsererror')){
    if(/\$\{|['"]\s*\+|\{\{/.test(s))result.templates.push(file)
    else result.invalid.push([file,s.slice(0,125)])
    continue
   }
   const r=__check(doc)
   if(r.missing.length||r.duplicates.length)result.bad.push([file,r])
   for(const [k,n] of Object.entries(r.types))result.refs[k]=(result.refs[k]||0)+n
  }
  return result
 },images)
 const live=[await p.evaluate(()=>__check(document)),await frame().evaluate(()=>__check(window.RGCalendar?.root||document))]
 console.log(JSON.stringify({report,live,skipped}))
 assert.deepEqual([...report.invalid,...report.bad,...skipped,...live.flatMap(v=>v.missing.concat(v.duplicates))],[])
}finally{await a.close()}
