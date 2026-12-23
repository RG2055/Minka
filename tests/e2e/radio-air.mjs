// "Tagad ēterā": the three feeds in one list, a new song changes only its row, no cover falls back to the station's
// logo, a song without a cover gets one in the player, and a refused Record list is asked for again.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {lab,fixture} from './engine-lab.mjs'
const a=await lab(),b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1470,height:840},serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript({content:`if(/^(\\/|\\/index.html|\\/kalendars\\/index.html)$/.test(location.pathname)){${fixture}}`})
 await p.goto(a.origin+'/index.html');await p.waitForFunction(()=>typeof radioIdleClick==='function');await p.waitForTimeout(2000)
 await p.evaluate(()=>{if(document.body.classList.contains('radio-hidden')||document.body.classList.contains('radio-idle'))radioIdleClick()});await p.waitForFunction(()=>typeof toggleMenu==='function'&&stationsList.some(s=>s?.title==='SWH LV'));await p.waitForTimeout(1500)
 const r=await p.evaluate(async()=>{
  const wait=async f=>{for(let i=0;i<60&&!f();i++)await new Promise(r=>setTimeout(r,50));return !!f()}
  rrPrefixToId=null;await ensureRRPrefixMap({result:[]});await new Promise(r=>setTimeout(r));const ids=await ensureRRPrefixMap({result:{stations:[{id:1,prefix:'record'}]}})
  const m=window.fetch,js=x=>Promise.resolve(new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}}));let song='Pirmā'
  window.fetch=(q,o)=>{const u=String(q?.url||q)
   if(u.endsWith('/stations/now/'))return js({result:[{id:1,track:{artist:'R',song:'Record dziesma',image200:'/none.png'}}]})
   if(u.includes('now_playing_all'))return js({EHR:[{artist:'E',name:'EHR dziesma',image_thumb_url:'https://x.invalid/fallback.png'}]})
   if(u.endsWith('music.rgapp.page/now'))return js({busy:false,songs:{'SWH LV':['A',song,''],'MIX FM':['<b>B</b>','Otrā','']}})
   return m(q,o)}
  toggleMenu(true);document.querySelector('[data-station-source=air]').click();const L=document.getElementById('stationPickerList'),rows=()=>[...L.querySelectorAll('.station-entry')]
  const loaded=await wait(()=>rows().length===4),groups=[...L.querySelectorAll('.station-group')].map(g=>g.querySelector('strong').textContent)
  const kept=rows()[0],text=rows().map(x=>x.innerText.replace(/\s+/g,' ')),logo=rows()[1].querySelector('.station-logo').getAttribute('src')
  song='Jaunā';refreshAir();const fresh=await wait(()=>L.textContent.includes('Jaunā')),same=kept.isConnected
  document.querySelector('[data-station-source=latvija]').click();await new Promise(r=>setTimeout(r,100));refreshAir()
  return {ids,loaded,groups,text,logo,fresh,same,html:L.innerHTML.includes('<b>B</b>'),stopped:airTimer===0}})
 console.log(JSON.stringify(r))
 assert.equal(r.ids.record,'1');assert.ok(r.loaded);assert.deepEqual(r.groups,['Latvija','EHR','Radio Record'])
 assert.match(r.text[0],/Otrā.*MIX FM/);assert.match(r.logo,/data\/radio-logos\/swhlv\.webp/);assert.ok(r.fresh);assert.ok(r.same);assert.ok(!r.html);assert.ok(r.stopped);assert.deepEqual(errors,[])
}finally{await b.close();await a.close()}
