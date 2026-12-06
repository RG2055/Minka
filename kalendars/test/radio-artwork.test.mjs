import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const sw=fs.readFileSync(new URL('../../sw.js',import.meta.url),'utf8');
const radio=fs.readFileSync(new URL('../../js/radio.js',import.meta.url),'utf8');
const catalog=fs.readFileSync(new URL('../../js/radio-catalog.js',import.meta.url),'utf8');
const extract=(src,start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));

function worker(extra={}){
 const events={};
 vm.runInNewContext(sw,{URL,Request,Response,self:{registration:{scope:'https://app.example/'},location:{origin:'https://app.example'},addEventListener:(type,handler)=>events[type]=handler,clients:{claim:async()=>{},matchAll:async()=>[]}},fetch:async()=>new Response('x'),caches:{match:async()=>undefined,open:async()=>({put:async()=>{},match:async()=>undefined,keys:async()=>[]})},...extra});
 return events;
}
test('cross-origin images bypass the worker, so a failed logo is retried instead of cached for good',()=>{
 const events=worker();
 for(const url of ['https://brila.net/logo.png','https://is1-ssl.mzstatic.com/cover/600x600bb.jpg','https://www.radiorecord.ru/upload/iblock/74d/record_new.jpeg']){
  let responded=false;events.fetch({request:{method:'GET',url,destination:'image',cache:'default',mode:'no-cors'},respondWith:()=>{responded=true;},waitUntil(){}});
  assert.equal(responded,false,url);
 }
 let own=false;events.fetch({request:{method:'GET',url:'https://app.example/data/radio-logos/lr1.png',destination:'image',cache:'default',mode:'no-cors'},respondWith:()=>{own=true;},waitUntil(){}});
 assert.equal(own,true,'the app\'s own images stay cached for offline use');
});
test('an update drops opaque entries (possibly cached errors) and keeps the rest',async()=>{
 const put=[],gone=[];const old={keys:async()=>[{url:'https://flagcdn.com/w40/lv.png'},{url:'https://app.example/data/radio-logos/lr1.png'}],match:async req=>({type:req.url.includes('flagcdn')?'opaque':'basic'})};
 const events=worker({setTimeout:f=>f(),caches:{keys:async()=>['minka-4.7.1-old','minka-fx-v1','CURRENT'],match:async()=>undefined,open:async name=>name==='minka-4.7.1-old'?old:{put:async req=>put.push(req.url),match:async()=>undefined},delete:async name=>{gone.push(name);return true;}}});
 // (old caches are carried over in the background, from the first request the worker handles: not inside "activate")
 let done;events.fetch({request:{method:'GET',url:'https://app.example/data/x.png',destination:'image',cache:'default',mode:'no-cors'},respondWith(){},waitUntil:p=>{done=done||p;}});await done;
 assert.deepEqual(put.filter(u=>!u.endsWith('/x.png')),['https://app.example/data/radio-logos/lr1.png']);   // (x.png: the request that started it)
 assert.deepEqual(gone,['minka-4.7.1-old'],'only an earlier version of this cache goes: the effects store stays');
});
test('an update carries only the newest ?v= of each file, so old variants do not pile up',async()=>{
 const put=[];const old={keys:async()=>['bed.webp?v=1','bed.webp?v=2','emoji.json?v=7&w=40','emoji.json?v=8&w=40','emoji.json?v=8&w=80','plain.png'].map(p=>({url:'https://app.example/data/'+p})),match:async()=>({type:'basic'})};
 const events=worker({setTimeout:f=>f(),caches:{keys:async()=>['minka-4.7.1-old','minka-fx-v1','CURRENT'],match:async()=>undefined,open:async name=>name==='minka-4.7.1-old'?old:{put:async req=>put.push(req.url.slice(25)),match:async()=>undefined},delete:async()=>true}});
 let done;events.fetch({request:{method:'GET',url:'https://app.example/data/x.png',destination:'image',cache:'default',mode:'no-cors'},respondWith(){},waitUntil:p=>{done=done||p;}});await done;
 assert.deepEqual(put.filter(u=>u!=='x.png'),['bed.webp?v=2','emoji.json?v=8&w=40','emoji.json?v=8&w=80','plain.png']);
});
test('navigations use the preloaded response when there is one and enable preload on activate',async()=>{
 let fetched=0,enabled=0;const events={};worker({caches:{keys:async()=>[],match:async()=>undefined,open:async()=>({put:async()=>{},match:async()=>undefined,keys:async()=>[]})},fetch:async()=>{fetched++;return new Response('net');},self:{registration:{scope:'https://app.example/',navigationPreload:{enable:async()=>{enabled++;}}},location:{origin:'https://app.example'},addEventListener:(t,h)=>events[t]=h,clients:{claim:async()=>{},matchAll:async()=>[]}}});
 let done;events.activate({waitUntil:p=>done=p});await done;assert.equal(enabled,1);
 const nav=preloadResponse=>new Promise(res=>events.fetch({request:{method:'GET',url:'https://app.example/index.html',mode:'navigate',destination:'document',cache:'default'},preloadResponse,respondWith:p=>res(p),waitUntil(){}}));
 assert.equal(await (await nav(Promise.resolve(new Response('pre')))).text(),'pre');assert.equal(fetched,0);
 assert.equal(await (await nav(undefined)).text(),'net');assert.equal(fetched,1);
});
test('a station logo that failed once is not requested again; Latvian rows fall back to the bundled logo',()=>{
 const c=vm.createContext({});
 vm.runInContext(extract(radio,'const LACITIS_RADIO_LOGO_BASE','const LV_STATION_EXTRA_LOGOS')+extract(radio,'const LV_STATION_EXTRA_LOGOS','let stationPickerSource')+extract(radio,'function normalizeStationText(','function radioStationKey(')+extract(radio,'function escapeHtml(s){','function updateVizLabel(')+';this.failed=failedStationLogos;',c);
 const lv={group:'world',country:'LV',title:'Latvijas Radio 1',cover:'https://dead.example/lr1.png'};
 const world={group:'world',country:'DE',title:'Radio X',cover:'https://dead.example/x.png'};
 assert.match(c.stationLogoAttrs(lv),/src="https:\/\/dead\.example\/lr1\.png" data-fallback="data\/radio-logos\/lr1\.png" onerror="stationLogoFailed\(this\)"/);
 const img={attrs:{src:lv.cover,'data-fallback':'data/radio-logos/lr1.png'},getAttribute(k){return this.attrs[k]??null;},set src(v){this.attrs.src=v;},get src(){return this.attrs.src;}};
 c.stationLogoFailed(img);assert.equal(img.src,'data/radio-logos/lr1.png');
 assert.equal(c.stationLogoUrl(lv),'data/radio-logos/lr1.png','the next render skips the dead URL');
 const img2={attrs:{src:world.cover},getAttribute(k){return this.attrs[k]??null;},set src(v){this.attrs.src=v;},get src(){return this.attrs.src;}};
 c.stationLogoFailed(img2);assert.equal(img2.src,'data/radio-default.svg');assert.equal(c.stationLogoUrl(world),'data/radio-default.svg');
 const last={attrs:{src:'data/radio-default.svg'},onerror:()=>{},getAttribute(k){return this.attrs[k]??null;}};
 c.stationLogoFailed(last);assert.equal(last.onerror,null,'the generic logo failing cannot loop');
 assert.equal(c.stationLogoUrl({group:'world',country:'LV',title:'Unknown FM',cover:''}),'data/radio-default.svg');
});
test('http favicons are requested over https instead of being dropped; streams are never upgraded',async()=>{
 const window={};
 vm.runInNewContext(catalog,{window,URL,URLSearchParams,AbortController,Intl,Date,setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>[
  {stationuuid:'00000000-0000-4000-8000-000000000001',name:'A',url_resolved:'https://radio.example/a.mp3',lastcheckok:1,countrycode:'GB',favicon:'http://cdn.example/a.png'},
  {stationuuid:'00000000-0000-4000-8000-000000000002',name:'B',url_resolved:'http://radio.example/b.mp3',lastcheckok:1,countrycode:'GB',favicon:'https://cdn.example/b.png'}]})});
 const r=await window.rgRadioCatalog.search();
 assert.equal(r.items.length,1);assert.equal(r.items[0].cover,'https://cdn.example/a.png');
});
test('a site-relative now-playing cover (Record\'s placeholder) is not requested from this app',()=>{
 const body=extract(radio,'function setNowUI(','// Static pixel buddy');
 assert.match(body,/if \(!\/\^https\?:\\\/\\\/\/i\.test\(coverUrl\)\) coverUrl = "";/);
});
test('The Amp cover stops the hidden console visualizer, and leaving it wakes it',()=>{
 const c=vm.createContext({document:{getElementById:()=>c.rw},window:{}});
 c.rw={dataset:{radioLayout:'amp'},classList:{contains:()=>false}};
 vm.runInContext(extract(radio,"const radioWin = document.getElementById('radioWindow');",'function scheduleDraw('),c);
 assert.equal(c.window.__mkRadioConsoleCovered(),true);
 c.rw.dataset.radioLayout='classic';assert.equal(c.window.__mkRadioConsoleCovered(),false);
 c.rw.dataset.radioLayout='dither';assert.equal(c.window.__mkRadioConsoleCovered(),false);   // the Dither look is gone
 assert.match(extract(radio,'function draw(ts = 0) {','    if (isAdjustingVol) {'),/window\.__mkRadioConsoleCovered\?\.\(\)/);
 assert.match(extract(radio,'  function paintAppearance(){','  function lookSnapshot(){'),/previousLayout!==rw\.dataset\.radioLayout\)window\.__mkSyncRadioVisuals\?\.\(\)/);
});
