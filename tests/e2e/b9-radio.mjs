import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
process.env.SITE||='module-dist'
const a=await lab()
try{
 const {p,start,errors,ctx}=await a.open(1,{serviceWorkers:'allow'})
 await start()
 await p.locator('#mk-app-loader').waitFor({state:'hidden'})
 await p.evaluate(()=>document.getElementById('radioIdleBtn').click())
 await p.waitForFunction(()=>typeof window.play==='function')
 await p.waitForTimeout(1600)
 await p.evaluate(()=>window.play(location.origin+'/lab.mp3','Lab'))
 await p.waitForFunction('!audio.paused && audio.currentTime>0.1')
 const result=await p.evaluate(async()=>{
  npStationLogo='data/radio-default.svg'
  setNowUI('','Test','')
  const meta=()=>navigator.mediaSession.metadata.artwork[0]
  const image=new Image()
  image.src=meta().src
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const data=ctx.getImageData(0,0,512,512).data
  let inset=512,count=0
  for(let i=0;i<512*512;i++)if(data[i*4+1]>105){
   const x=i%512,y=i>>9
   count++;inset=Math.min(inset,x,y,511-x,511-y)
  }
  return {inset,count,size:image.naturalWidth,type:meta().type,cover:new URL(image.src).pathname}
 })
 console.log('media',result)
 assert.ok(result.count>30000&&result.inset>=75&&result.size===512&&result.type==='image/png')
 await p.waitForTimeout(350)
 await p.locator('#rmx .rmx-art').screenshot({path:process.env.TAG+'-radio.png',timeout:4500})
 await p.evaluate(()=>setNowUI('Artist','Song',location.origin+'/data/radio-logos/lr1.webp'))
 await p.waitForFunction(()=>navigator.mediaSession.metadata.artwork[0].src.endsWith('lr1.webp')&&document.querySelector('#npCover').naturalWidth>0,null,{timeout:3500})
 await p.evaluate(()=>setNowUI('Artist','Song',location.origin+'/test-broken.png'))
 await p.waitForFunction(()=>navigator.mediaSession.metadata.artwork[0].src.endsWith('radio-default.png'),null,{timeout:3500})
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 await ctx.setOffline(true)
 assert.equal(await p.evaluate(async()=> (await fetch('data/radio-default.png')).ok),true)
 assert.deepEqual(errors,[])
 console.log('Valid cover, 404 fallback, Media Session, offline PNG OK')
}finally{await a.close()}
