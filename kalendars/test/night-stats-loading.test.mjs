import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../js/nightsplit.js', import.meta.url), 'utf8');
const start = source.indexOf('  var NS_STATS_API_PATH=');
const end = source.indexOf('  function bedCareNormalize', start);
assert.ok(start > 0 && end > start);
const stats = nights => ({ok:true, nights, parts:{ALPHA:[1,2,3,4], BETA:[4,3,2,1]}, beds:{}});
const slots = name => [{w:{name, fs:42}}];
const tick = () => new Promise(resolve => setImmediate(resolve));
function setup({age, hidden=false, auth=true}={}) {
  let now = 1800000000000;
  const storage = new Map();
  if(age !== undefined) storage.set('minkaNightStatsV1', JSON.stringify({at:now-age, data:stats(10)}));
  const box = {innerHTML:'Ielādē…'};
  const document = {hidden, getElementById:() => box};
  const requests = [], timers = new Map();
  let id = 0;
  class Clock extends Date { static now(){return now;} }
  const c = vm.createContext({
    document, Date:Clock, AbortController,
    localStorage:{getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)},
    setTimeout:(fn,ms)=>{timers.set(++id,{fn,at:now+ms});return id;},
    clearTimeout:id=>timers.delete(id),
    escHtml:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;'), roomEmoji:()=>'',
    window:{MinkaApi:{getToken:()=>auth?'fixture':null, apiFetch:(path,options)=>new Promise(resolve=>requests.push({path,options,resolve}))}}
  });
  vm.runInContext(source.slice(start,end),c);
  return {c, box, document, requests, storage, timers,
    async advance(ms){now+=ms;for(const [key,t] of [...timers])if(t.at<=now){timers.delete(key);t.fn();}await tick();},
    reply(i, data, ok=true){requests[i].resolve({ok,json:async()=>data});}
  };
}

test('expired history paints immediately while one shared refresh is delayed', async()=>{
  const h=setup({age:13*3600000});
  h.c.nsRenderStats(slots('ALPHA'));
  assert.match(h.box.innerHTML,/Vēsture: 10 naktis/);
  assert.match(h.box.innerHTML,/saglabāta/);
  h.c.nsWarmStats();
  await tick();
  assert.equal(h.requests.length,1);
  h.reply(0,stats(20));await tick();
  assert.match(h.box.innerHTML,/Vēsture: 20 naktis/);
  assert.doesNotMatch(h.box.innerHTML,/saglabāta|Ielādē/);
});

test('fresh cache does not make a network request', async()=>{
  const h=setup({age:1000});
  h.c.nsRenderStats(slots('ALPHA'));await tick();
  assert.match(h.box.innerHTML,/Vēsture: 10 naktis/);
  assert.equal(h.requests.length,0);
});

test('warm request can finish before panel opens', async()=>{
  const h=setup();h.document.getElementById=()=>null;
  h.c.nsWarmStats();await tick();
  assert.equal(h.requests.length,1);
  h.reply(0,stats(30));await tick();
  h.document.getElementById=()=>h.box;
  h.c.nsRenderStats(slots('ALPHA'));
  assert.match(h.box.innerHTML,/Vēsture: 30 naktis/);
  await tick();assert.equal(h.requests.length,1);
});

test('cold panel joins prefetch and paints only the latest selected people', async()=>{
  const h=setup();h.c.nsWarmStats();h.c.nsRenderStats(slots('ALPHA'));
  h.c.nsRenderStats(slots('BETA'));await tick();
  assert.equal(h.requests.length,1);
  assert.equal(h.box.innerHTML,'Ielādē…');
  h.reply(0,stats(20));await tick();
  assert.match(h.box.innerHTML,/BETA/);assert.doesNotMatch(h.box.innerHTML,/ALPHA/);
});

for(const mode of ['empty','detached']) test(`late response cannot repaint ${mode} panel`,async()=>{
  const h=setup();h.c.nsRenderStats(slots('ALPHA'));await tick();
  if(mode==='empty') h.c.nsRenderStats([]);
  else h.document.getElementById=()=>({innerHTML:''});
  const before=h.box.innerHTML;h.reply(0,stats(20));await tick();
  assert.equal(h.box.innerHTML,before);
});

for(const mode of ['http','invalid','timeout','body-timeout']) test(`cached history survives ${mode} and remains labelled as saved`,async()=>{
  const h=setup({age:13*3600000});h.c.nsRenderStats(slots('ALPHA'));await tick();
  if(mode==='http')h.reply(0,stats(20),false);
  if(mode==='invalid')h.reply(0,{ok:true,parts:[]});
  if(mode==='body-timeout'){h.requests[0].resolve({ok:true,json:()=>new Promise(()=>{})});await tick();}
  if(mode.includes('timeout'))await h.advance(15000);
  await tick();
  assert.match(h.box.innerHTML,/Vēsture: 10 naktis/);
  assert.match(h.box.innerHTML,/saglabāta/);
  assert.equal(JSON.parse(h.storage.get('minkaNightStatsV1')).data.nights,10);
  assert.equal(h.timers.size,0);
});

test('hung cold request times out, retries after cooldown, ignores late old response',async()=>{
  const h=setup();h.c.nsRenderStats(slots('ALPHA'));await tick();
  await h.advance(15000);
  assert.equal(h.requests[0].options.signal.aborted,true);
  assert.match(h.box.innerHTML,/neizdevās/);
  h.c.nsStatsFetch();await tick();assert.equal(h.requests.length,1);
  await h.advance(30000);h.c.nsRenderStats(slots('ALPHA'));await tick();
  assert.equal(h.requests.length,2);h.reply(1,stats(40));await tick();
  h.reply(0,stats(5));await tick();
  assert.match(h.box.innerHTML,/Vēsture: 40 naktis/);
  assert.equal(JSON.parse(h.storage.get('minkaNightStatsV1')).data.nights,40);
});

test('hidden page and missing authentication do not prefetch',async()=>{
  for(const options of [{hidden:true},{auth:false}]){
    const h=setup(options);h.c.nsWarmStats();await tick();assert.equal(h.requests.length,0);
  }
});

test('reopening an unchanged night plan retries history after a timeout',async()=>{
  const h=setup(), workers=[{name:'ALPHA',fs:42},{name:'BETA',fs:42}];
  let renders=0;
  Object.assign(h.c,{
    st:null, _nsLastRenderKey:'', _nsSortMode:'fatigue', _nsIdleRender:0,
    activeDateKey:()=> '08.09.2026', pullRoomState(){}, resetColours(){}, getW:()=>workers,
    fat:w=>w, applySavedDayState:w=>({sh:0,ei:0,workers:w}),
    calc:w=>w.map((worker,i)=>({w:worker,s:i*100,e:(i+1)*100})),
    refreshNightEnergy(){}, scheduleFitRoomBlocks(){}, bedCareFetch:async()=>({}), bedCareRenderPerch(){},
    refreshFlowLiveMarker(){}, nsTintNow(){}, publishPlan(){},
    render:()=>{renders++;h.c.nsRenderStats(h.c.st.sl);}
  });
  h.c.window.__nsOverlayOpen=true;
  h.box.querySelector=()=>true;
  const a=source.indexOf('  function update(){'), b=source.indexOf('  function init(){',a);
  vm.runInContext(source.slice(a,b),h.c);
  h.c.update();await tick();await h.advance(15000);
  assert.match(h.box.innerHTML,/neizdevās/);
  await h.advance(30000);
  h.c.update();await tick();
  assert.equal(renders,1,'reopening should reuse the built plan');
  assert.equal(h.requests.length,2,'reused plan still retries history');
  h.reply(1,stats(50));await tick();
  assert.match(h.box.innerHTML,/Vēsture: 50 naktis/);
});

test('reusing a warm panel skips the rewrite but still responds to content changes',async()=>{
  const h=setup({age:1000});
  let writes=0, emoji='';
  h.c.roomEmoji=()=>emoji;
  h.c.emojiMarkup=s=>s;
  Object.defineProperty(h.box,'innerHTML',{set(){writes++;}});
  h.c.nsRenderStats(slots('ALPHA'));await tick();
  h.c.nsRenderStats(slots('ALPHA'));await tick();
  assert.equal(writes,1);
  emoji='⭐'; h.c.nsRenderStats(slots('ALPHA'));
  h.c.nsRenderStats([{w:{name:'ALPHA',fs:73}}]);
  h.c.nsRenderStats(slots('BETA'));
  assert.equal(writes,4);
  await h.advance(12*3600000);
  h.c.nsRenderStats(slots('BETA'));await tick();
  assert.equal(writes,5,'expired status must appear');
  h.reply(0,stats(40));await tick();
  assert.equal(writes,6);
});

test('a late response cannot replace newer history from another tab',async()=>{
  const h=setup();
  h.c.nsRenderStats(slots('ALPHA'));await tick();
  h.storage.set('minkaNightStatsV1',JSON.stringify({at:h.c.Date.now(),data:stats(99)}));
  h.c.nsForgetStats();
  h.reply(0,stats(2));await tick();
  assert.equal(h.c.window.MinkaNightStats.read().nights,99);
  assert.equal(JSON.parse(h.storage.get('minkaNightStatsV1')).data.nights,99);
  assert.match(h.box.innerHTML,/Vēsture: 99 naktis/);
});

test('a fresh malformed or future-dated entry cannot suppress the request',async()=>{
  for (const raw of ['{',JSON.stringify({at:1800000000001,data:stats(5)}),JSON.stringify({at:1800000000000,data:{ok:true,parts:[]}})]){
    const h=setup();
    h.storage.set('minkaNightStatsV1',raw);
    h.c.nsWarmStats();await tick();
    assert.equal(h.requests.length,1);
    h.reply(0,stats(22));await tick();
    assert.equal(h.c.window.MinkaNightStats.read().nights,22);
  }
});

test('the demo cannot overwrite live history, roster, or other fixture-backed storage',()=>{
  const server=fs.readFileSync(new URL('../../scripts/local-audit-server.mjs',import.meta.url),'utf8');
  const code=server.slice(server.indexOf(' const fixtureKeys='),server.indexOf(' // ?visible='));
  class Storage {
    values=new Map();
    getItem(k){return this.values.get(k);}
    setItem(k,v){this.values.set(k,v);}
    removeItem(k){this.values.delete(k);}
  }
  const sessionStorage=new Storage(),store=new Storage();
  sessionStorage.setItem('minka_api_token_v1','example');
  const keys=['minkaNightStatsV1','minka_schedule_cache_v3','minkaFatigueV1','mkWorkerSkinsV1','minkaNightSplitByDateV1'];
  for(const key of keys)store.setItem(key,'original');
  let storage;
  vm.runInNewContext(code,{Storage,sessionStorage,window:{addEventListener(type,fn){if(type==='storage')storage=fn;}}});
  const vote={key:'minka:audit:minkaShiftPulseV2'};
  storage(vote);
  assert.equal(vote.key,'minkaShiftPulseV2');
  let stopped=false;
  storage({key:'minkaNightStatsV1',stopImmediatePropagation(){stopped=true;}});
  assert.equal(stopped,true);
  const preference={key:'mkRadioViz'};
  storage(preference);
  assert.equal(preference.key,'mkRadioViz');
  assert.equal(sessionStorage.values.get('minka_api_token_v1'),'example');
  assert.equal(sessionStorage.getItem('minka_api_token_v1'),'local-fixture-only');
  for(const key of keys){
    assert.equal(store.getItem(key),undefined);
    store.setItem(key,'demo');
    assert.equal(store.getItem(key),'demo');
    store.removeItem(key);
    assert.equal(store.values.get(key),'original');
  }
});

test('validated history reuses the loaded model, never a restored storage entry', async()=>{
  const h=setup();
  const refresh=async(i,status)=>{
    const job=h.c.nsStatsFetch(true);
    await tick();
    h.requests[i].resolve({ok:true,status,headers:{get:()=>'h1-7'},json:async()=>stats(12)});
    return job;
  };
  const initial=await refresh(0,200);
  assert.equal(await refresh(1,204),initial);
  assert.match(h.requests[1].path,/rev=h1-7/);
  h.c.nsForgetStats();
  await refresh(2,200);
  assert.doesNotMatch(h.requests[2].path,/rev=/);
});

test('other dates invalidate shared history without requesting the active plan twice', async()=>{
  const h=setup({age:100});
  h.c.activeDateKey=()=>'15.12.2026';
  const hint=detail=>h.c.nsHistoryHint({detail});
  hint('order:15.12.2026');
  hint('rooms:15.12.2026');
  hint('coffee:14.12.2026');
  await tick();
  assert.equal(h.requests.length,0);
  hint('rooms:14.12.2026');
  await tick();
  assert.equal(h.requests.length,1);
  h.reply(0,stats(11));await tick();
  assert.equal(h.c.nsCachedStats().nights,11);
  h.document.hidden=true;
  hint('order:14.12.2026');
  await tick();
  assert.equal(h.requests.length,1);
  h.document.hidden=false;
  hint('resume');
  await tick();
  assert.equal(h.requests.length,2);
  h.reply(1,stats(12));await tick();
  assert.equal(h.c.nsCachedStats().nights,12);
});
