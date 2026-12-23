// A station that hangs up or goes silent mid-song: RG must reconnect while the buffer still plays.
import assert from 'node:assert/strict'
import http from 'node:http'
import {chromium} from 'playwright'
import {lab,fixture} from './engine-lab.mjs'
const frame=Buffer.alloc(626);frame.writeUInt32BE(0xfffbb000)   // one silent 192 kb/s MP3 frame, 26 ms
const sound=ms=>Buffer.concat(Array(Math.round(ms/26.12)).fill(frame)),connections={}
const srv=http.createServer((q,r)=>{
  const mode=q.url.slice(1,-4),first=!connections[mode];connections[mode]=(connections[mode]||0)+1
  assert.equal(q.headers.range,'bytes=0-');r.writeHead(200,{'content-type':'audio/mpeg','access-control-allow-origin':'*'});r.write(sound(3000))
  const began=Date.now(),t=setInterval(()=>{if(first&&Date.now()-began>12000){clearInterval(t);if(mode==='close')r.end();return}r.write(sound(260))},260)
  q.on('close',()=>clearInterval(t))
})
await new Promise(f=>srv.listen(0,'127.0.0.1',f))
const a=await lab(),b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--mute-audio']})
async function silence(mode){
  const ctx=await b.newContext({serviceWorkers:'block',bypassCSP:true})
  await ctx.addInitScript({content:`window.__net=window.fetch.bind(window);if(/^(\\/|\\/index.html|\\/kalendars\\/index.html)$/.test(location.pathname)){${fixture}}`})
  const p=await ctx.newPage();await p.goto(a.origin+'/index.html');await p.waitForTimeout(4500)
  await p.evaluate(()=>{if(document.body.classList.contains('radio-hidden')||document.body.classList.contains('radio-idle'))radioIdleClick()});await p.waitForTimeout(1500)
  return p.evaluate(async url=>{
    const mocked=window.fetch;window.fetch=(q,o)=>String(q)===url?__net(q,o):mocked(q,o)
    radioSession?.close();radioSession=RGStationEngine.session({title:'Test',group:'latvija',stream_128:url});openRadioStream(url,'Test',radioSession,true)
    let last=0,since=performance.now(),worst=0
    for(let i=0;i<240;i++){await new Promise(f=>setTimeout(f,100));const now=performance.now();if(audio.currentTime!==last){if(last)worst=Math.max(worst,now-since);last=audio.currentTime;since=now}}
    return Math.round(Math.max(worst,performance.now()-since))
  },`http://127.0.0.1:${srv.address().port}/${mode}.mp3`)
}
try{
  const [close,stall]=await Promise.all([silence('close'),silence('stall')])
  console.log({close,stall,connections})
  assert.deepEqual(connections,{close:2,stall:2})
  assert.ok(close<700,'the station hung up: '+close+' ms without sound');assert.ok(stall<2500,'the station went silent: '+stall+' ms without sound')
}finally{await b.close();await a.close();srv.close();srv.closeAllConnections()}
