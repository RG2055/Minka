// Every button of the header, the dock, the mood row and the person's window is pressed in both versions:
// what opens must hold the same amount of content. An empty tab raises no page error, so only this sees it.
import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
const sites={A:process.env.A,F:process.env.F||'module-dist'}
assert(sites.A,'Set A to the original build directory')
const TABS=['fatigue','calendar','emoji','skin']
async function run(site){
 process.env.SITE=site
 const a=await lab(),out={}
 const page=async fn=>{
  const {ctx,p,errors}=await a.open(1,{serviceWorkers:'block'},true)
  try{
   await p.goto(a.origin+'/',{waitUntil:'load'})
   await p.waitForFunction(()=>document.querySelector('#mk-app-loader')?.style.display==='none')
   await p.waitForTimeout(1200)
   await fn(p,p.frames().find(f=>f.url().includes('kalendars/index'))||p.mainFrame())
   assert.deepEqual(errors,[])
  }finally{await ctx.close()}
 }
 // elements and letters on screen, in the shell and the calendar together
 const size=p=>p.evaluate(()=>{
  const docs=[document,window.RGCalendar?.root||document.getElementById('calIframe')?.contentDocument]
  const seen=docs.flatMap(d=>[...d.body.querySelectorAll('*')]).filter(e=>!e.closest('svg svg,mk-frame')&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getClientRects().length)
  const text=seen.flatMap(e=>[...e.childNodes]).filter(n=>n.nodeType===3).map(n=>n.data.trim()).join('')
  return [seen.length,text.length]
 })
 const buttons=`[...document.querySelectorAll('#bottomBtnBar button,#bottomBtnBar a')].filter(b=>b.offsetWidth)`
 const inner=`[...(window.RGCalendar?.root||document.getElementById('calIframe').contentDocument).querySelectorAll('#hxTop button,.mk-cl-bar button,.scroll-row button:not(.pill),.rg-feedback-card button,.duty-block button')].filter(b=>b.offsetWidth)`
 const names=async(p,list)=>p.evaluate(`${list}.map(b=>(b.getAttribute('aria-label')||b.title||b.textContent.trim()||b.className).slice(0,40))`)
 let count
 await page(async p=>{out.start=await size(p);count=[await names(p,buttons),await names(p,inner)]})
 const jobs=[]
 for(const tab of TABS)jobs.push(['person '+tab,async(p,f)=>{
  await f.locator('#grafiks-list .card').first().click();await p.waitForTimeout(900)
  await f.locator('#toggle-'+tab).click()
 }])
 count.forEach((list,k)=>list.forEach((name,i)=>{
  if(/RG Music|Iziet/.test(name))return
  jobs.push([(k?'calendar ':'dock ')+i+' '+name,p=>p.evaluate(`${k?inner:buttons}[${i}].click()`)])
 }))
 const next=async()=>{for(let j;j=jobs.shift();)await page(async(p,f)=>{await j[1](p,f);await p.waitForTimeout(2600);out[j[0]]=await size(p)}).catch(e=>{out[j[0]]='FAILED '+e.message.slice(0,160)})}
 try{await Promise.all([next(),next(),next()])}finally{await a.close()}
 return out
}
const [A,F]=await Promise.all([run(sites.A),run(sites.F)])
let bad=0
for(const k of new Set([...Object.keys(A),...Object.keys(F)])){
 const x=A[k],y=F[k],same=Array.isArray(x)&&Array.isArray(y)&&x.every((v,i)=>Math.abs(v-y[i])<=Math.max(6,v*.04))
 if(!same)bad++
 console.log(same?'ok  ':'DIFF',k,JSON.stringify(x),JSON.stringify(y))
}
assert.equal(bad,0,bad+' views differ')
