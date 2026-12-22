import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
process.env.SITE||='module-dist'
const a=await lab()
try {
 const {p,start,errors}=await a.open(1,{viewport:{width:1920,height:1080}})
 await start()
 await p.locator('#mk-app-loader').waitFor({state:'hidden'})
 await p.locator('.mk-cl-candy').first().click()
 await p.locator('.sw-candy').first().waitFor({state:'visible'})
 await p.waitForTimeout(800)
 const res=await p.evaluate(async()=>{
  const d=RGCalendar.root, tray=d.querySelector('.mk-cl-game[data-c="candy"] .mk-gtool')
  const base=getComputedStyle(tray,'::before').backgroundImage.match(/url\("data:[^"]*"\)/g)[2]
  const image=new Image()
  image.src=base.slice(5,-2)
  await image.decode()
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  return {base:base.includes('/%23'),alpha:ctx.getImageData(20,28,1,1).data[3],
    bg:getComputedStyle(d.querySelector('.sw-candy').closest('.pc98-root')).backgroundColor}
 })
 console.log(res)
 assert.deepEqual(res,{base:false,alpha:255,bg:'rgba(0, 0, 0, 0)'})
 for(const value of ['131','0']){
  await p.evaluate(txt=>{RGCalendar.root.querySelector('#grafiks-list .rg-feedback-card .rg-feedback-action-count').textContent=txt},value)
  await p.waitForFunction(txt=>{
   const el=RGCalendar.root.querySelector('.mk-gtool [data-gt-chat]')
   return el.textContent===txt && el.hidden===(txt==='0')
  },value,{timeout:2000})
  if(value==='131' && process.env.TAG)await p.screenshot({path:process.env.TAG+'.png'})
 }
 for(const file of fs.readdirSync(process.env.SITE+'/kalendars',{recursive:true})){
  if(file==='calendar.mjs'||file.startsWith('ui/')&&/\.(css|mjs)$/.test(file))
   assert.doesNotMatch(fs.readFileSync(process.env.SITE+'/kalendars/'+file,'utf8'),/\/kalendars\/[a-z/]*%23/i,file)
 }
 assert.deepEqual(errors,[])
 console.log('Candy background, SVG fill, late chat count and reset OK')
} finally {await a.close()}
