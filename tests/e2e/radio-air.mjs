// "Tagad ēterā": the three feeds in one list, a new song changes only its row, no cover falls back to the station's
// logo, and a refused Record list is asked for again. Nothing on the screen is drawn again, the player shows the
// same song as the list, and without the home server the rest goes on.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {lab,fixture} from './engine-lab.mjs'
const a=await lab(),b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1470,height:840},serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript({content:`if(/^(\\/|\\/index.html|\\/kalendars\\/index.html)$/.test(location.pathname)){${fixture}}`})
 await p.route('https://rg.test/a.png',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64')}))
 await p.goto(a.origin+'/index.html');await p.waitForFunction(()=>typeof radioIdleClick==='function');await p.waitForTimeout(2000)
 await p.evaluate(()=>{if(document.body.classList.contains('radio-hidden')||document.body.classList.contains('radio-idle'))radioIdleClick()});await p.waitForFunction(()=>typeof toggleMenu==='function'&&stationsList.some(s=>s?.title==='SWH LV'));await p.waitForTimeout(1500)
 const r=await p.evaluate(async()=>{
  const wait=async f=>{for(let i=0;i<60&&!f();i++)await new Promise(r=>setTimeout(r,50));return !!f()}
  rrPrefixToId=null;await ensureRRPrefixMap({result:[]});await new Promise(r=>setTimeout(r));const ids=await ensureRRPrefixMap({result:{stations:[{id:1,prefix:'record'}]}})
  const m=window.fetch,js=x=>Promise.resolve(new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}}));let song='Pirmā',down=false,art='',extra={};const PIC='https://rg.test/a.png'
  window.fetch=(q,o)=>{const u=String(q?.url||q)
   if(u.endsWith('/stations/now/'))return js({result:[{id:1,track:{artist:'R',song:'Record dziesma',image200:'/none.png'}}]})
   if(u.includes('now_playing_all'))return js({EHR:[{artist:'E',name:'EHR dziesma',image_thumb_url:'https://x.invalid/fallback.png'}]})
   if(u.includes('music.rgapp.page')&&down)return Promise.reject(new TypeError('Failed to fetch'))
   if(u.includes('/now?s='))return js({songs:{'SWH LV':['A','No servera',PIC]}})
   if(u.includes('/art?'))return js({cover:''})
   if(u.endsWith('music.rgapp.page/now'))return js({busy:false,songs:{...extra,'SWH LV':['A',song,art],'MIX FM':['<b>B</b>','Otrā','']}})
   return m(q,o)}
  toggleMenu(true);document.querySelector('[data-station-source=air]').click();const L=document.getElementById('stationPickerList'),rows=()=>[...L.querySelectorAll('.station-entry')]
  const loaded=await wait(()=>rows().length===4&&rows()[0].innerText),groups=[...L.querySelectorAll('.station-group')].map(g=>g.querySelector('strong').textContent)
  const kept=rows()[0],text=rows().map(x=>x.innerText.replace(/\s+/g,' ')),logo=rows()[1].querySelector('.station-logo').getAttribute('src')
  song='Jaunā';refreshAir();const fresh=await wait(()=>L.textContent.includes('Jaunā')),same=kept.isConnected
  // a new song with a cover: the same row, the same picture until the new one has loaded; a new station: one more row
  const nodes=rows(),swaps=[];const seen=new MutationObserver(l=>l.forEach(x=>[...x.addedNodes,...x.removedNodes].forEach(n=>n.nodeType===1&&swaps.push(n.className))));seen.observe(L,{childList:true,subtree:true})
  song='Trešā';art=PIC;extra={'SWH GOLD':['G','Zelts','']};refreshAir();await wait(()=>L.textContent.includes('Trešā')&&rows().length===5&&rows().some(x=>x.querySelector('.station-logo').getAttribute('src')===PIC));seen.disconnect()
  const still=nodes.every(n=>n.isConnected),picture=rows().some(x=>x.querySelector('.station-logo').getAttribute('src')===PIC)
  const st=stationsList.find(s=>s?.title==='SWH LV'),direct=window.rgRadioMetadata.fetch;window.rgRadioMetadata.fetch=async()=>({artist:'S',title:'No straumes',cover:''})
  const sig=new AbortController().signal,fromServer=await fetchNowForStation(st,sig);down=true;const fromStream=await fetchNowForStation(st,sig)
  refreshAir();await new Promise(r=>setTimeout(r,300));const kept1=rows().length,D=Date.now;Date.now=()=>D()+130000;refreshAir();await wait(()=>rows().length===2);const left=[...L.querySelectorAll('.station-group strong:first-child')].map(x=>x.textContent).filter(x=>['Latvija','EHR','Radio Record'].includes(x));Date.now=D;window.rgRadioMetadata.fetch=direct
  document.querySelector('[data-station-source=latvija]').click();await new Promise(r=>setTimeout(r,100));refreshAir()
  return {swaps,still,picture,fromServer,fromStream,kept1,left,ids,loaded,groups,text,logo,fresh,same,html:L.innerHTML.includes('<b>B</b>'),stopped:airTimer===0}})
 console.log(JSON.stringify(r))
 assert.equal(r.ids.record,'1');assert.ok(r.loaded);assert.deepEqual(r.groups,['Latvija','EHR','Radio Record'])
 assert.match(r.text[0],/Otrā.*MIX FM/);assert.match(r.logo,/data\/radio-logos\/swhlv\.webp/);assert.ok(r.fresh);assert.ok(r.same);assert.ok(r.still);assert.ok(r.picture);assert.equal(r.swaps.filter(c=>/station-entry|station-group/.test(c)).length,1);assert.equal(r.fromServer.title,'No servera');assert.equal(r.fromStream.title,'No straumes');assert.equal(r.kept1,5);assert.deepEqual(r.left,['EHR','Radio Record']);assert.ok(!r.html);assert.ok(r.stopped);assert.deepEqual(errors,[])
}finally{await b.close();await a.close()}
