import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
process.env.SITE||='module-dist'
const a=await lab()
try{
 for(let [world,width,height] of [['coffee',1366,768],['sweet',1920,1080]]){
  const {p,ctx,start,errors}=await a.open(1,{viewport:{width,height}})
  p.setDefaultTimeout(4800)
  await start()
  await p.locator('#mk-app-loader').waitFor({state:'hidden'})
  await p.locator('.mk-cl-candy').first().click()
  await p.locator('.sw-face').first().click()
  await p.locator('.cw-wcard[data-a="'+world+'"]').first().click()
  await p.waitForTimeout(1700)
  if(world==='coffee'){
   await p.locator('[data-ci=save]').first().click()
   await p.waitForTimeout(1700)
  }
  if(process.env.TAG)await p.screenshot({path:process.env.TAG+'-'+world+'.png'})
  const result=await p.evaluate(()=>{
   let d=RGCalendar.root,el=d.querySelector('.mk-gtool'),r=el.getBoundingClientRect()
   return {text:d.querySelector('.sw-candy').innerText.slice(0,125),toolbar:r.width,
    overflow:Array.from(el.querySelectorAll('button')).filter(b=>b.offsetWidth&&(b.getBoundingClientRect().left<r.left-1||b.getBoundingClientRect().right>r.right+1)).length,
    teal:getComputedStyle(d.querySelector('.sw-candy').closest('.pc98-root')).backgroundColor,
    svg:getComputedStyle(el,'::before').borderImageSource.includes("href='%23p'")}
  })
  console.log(world,width,JSON.stringify(result),errors)
  assert.equal(result.svg,true)
  assert.equal(result.overflow,0)
  assert.equal(result.teal,'rgba(0, 0, 0, 0)')
  assert.deepEqual(errors,[])
  await ctx.close()
 }
}finally{await a.close()}
