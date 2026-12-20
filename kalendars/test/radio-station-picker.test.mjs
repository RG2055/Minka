import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../../js/radio.js',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function harness() {
  let writes=0, buttons=[];
  const list={scrollTop:128,dataset:{},
    get innerHTML(){return this.markup},
    set innerHTML(html){this.markup=html;writes++; buttons=[...html.matchAll(/data-station-index="(\d+)"[^>]+aria-current="(true|false)"/g)].map(m=>{
      const b={index:+m[1],selected:m[2]==='true',mark:{innerHTML:''},setAttribute(){},querySelector:()=>b.mark};
      b.classList={toggle:(name,on)=>b.selected=on}; return b;
    });},
    querySelector(selector){return selector==='.is-current'?buttons.find(b=>b.selected):buttons.find(b=>b.index===Number(selector.match(/"(\d+)"/)[1]));}
  };
  const count={textContent:''};
  const overlay={style:{display:'grid'},querySelector:s=>s==='#stationPickerList'?list:count};
  const c=vm.createContext({window:{},document:{addEventListener(){},querySelectorAll(){return [];},querySelector(){return null;},getElementById:id=>id==='stationOverlay'?overlay:id==='stationPickerList'?list:null},
    stationsList:[{title:'Record',group:'record'},{title:'Latviešu hiti',group:'latvija'},{title:'Rock',group:'record'}],
    currentIndex:0,LACITIS_RADIO_FALLBACK:'fallback.svg',LV_STATION_LOGO_RULES:[],LV_STATION_EXTRA_LOGOS:{}});
  vm.runInContext(section("function escapeHtml(s){", "function updateVizLabel()")+section("let stationPickerSource =",'// Pull stations from'),c);
  vm.runInContext("stationPickerSource='record'",c);   // the picker opens on Populārākās; these tests use a catalogue
  return {c,list,overlay,get writes(){return writes;},get buttons(){return buttons;}};
}
test('reopening and selecting keep station buttons, images and scroll position',()=>{
  const h=harness();h.c.renderStationOverlay();assert.equal(h.writes,1);
  const first=h.buttons[0],next=h.buttons[1];
  h.c.currentIndex=2;h.c.renderStationOverlay();
  assert.equal(h.writes,1);assert.equal(h.buttons[0],first);assert.equal(h.buttons[1],next);
  assert.equal(first.selected,false);assert.equal(next.selected,true);assert.equal(h.list.scrollTop,128);
  h.c.renderStationOverlay();assert.equal(h.writes,1);
});
test('hidden picker defers catalogue rendering until reopened',()=>{
  const h=harness();h.overlay.style.display='none';h.c.renderStationOverlay();assert.equal(h.writes,0);
  h.c.stationsList=[{title:'Fresh',group:'record'}];h.overlay.style.display='grid';h.c.renderStationOverlay();
  assert.equal(h.writes,1);assert.equal(h.c.stationPickerItems()[0].station.title,'Fresh');
});
test('search index is reused and replaced when the catalogue changes',()=>{
  const h=harness(),index=h.c.stationPickerIndex();assert.equal(h.c.stationPickerIndex(),index);
  vm.runInContext("stationPickerSource='latvija';stationPickerQuery='latviesu'",h.c);
  assert.equal(h.c.stationPickerItems()[0].index,1);
  h.c.stationsList=[{title:'Latviešu jaunumi',group:'latvija'}];
  assert.notEqual(h.c.stationPickerIndex(),index);assert.equal(h.c.stationPickerItems()[0].station.title,'Latviešu jaunumi');
});
test('starting playback leaves the open station picker open',()=>{
  const overlay={style:{display:'grid'}},fields={};let starts=0;
  const c=vm.createContext({window:{},setupAudio(){},aCtx:null,hls:null,
    audio:{pause(){},load(){},canPlayType(){return false;},play(){starts++;return Promise.resolve();}},
    document:{getElementById:id=>id==='stationOverlay'?overlay:(fields[id]||={style:{},setAttribute(){}})},
    toggleMenu(){throw new Error('Playback must not dismiss the picker');}});
  vm.runInContext(section('let radioPlayAttempt =', 'function describeStationStream('),c);
  c.play('local.mp3','Test station');assert.equal(starts,1);assert.equal(overlay.style.display,'grid');
  assert.equal(fields.curStation.textContent,'Test station');
});
test('Escape and outside clicks close; station rows and trigger do not',()=>{
  const events={},closed=[],overlay={style:{display:'grid'},contains:()=>false};
  const c=vm.createContext({document:{addEventListener:(name,fn)=>events[name]=fn,getElementById:()=>overlay},toggleMenu:open=>closed.push(open)});
  vm.runInContext(section("document.addEventListener('keydown', (event) => {",'// Spectrum modes, including the original Pioneer dolphin.'),c);
  events.pointerdown({composedPath:()=>[overlay]});
  events.pointerdown({composedPath:()=>[{classList:{contains:name=>name==='station-btn'}}]});
  assert.equal(closed.length,0);
  events.pointerdown({composedPath:()=>[]});events.keydown({key:'Escape'});
  assert.deepEqual(closed,[false,false]);
});
test('picker stays within narrow and short windows when resized',()=>{
  const el={style:{}}, c=vm.createContext({window:{innerWidth:320,innerHeight:480},document:{documentElement:{classList:{contains:()=>false}},getElementById:id=>id==='radioWindow'?{getBoundingClientRect:()=>({width:320,top:300})}:null}});
  vm.runInContext(section('function stationPickerFull(',"window.addEventListener('resize', () => {"),c);
  for(const [width,height] of [[320,480],[877,754],[1280,720],[320,180]]){
    c.window.innerWidth=width;c.window.innerHeight=height;c.positionStationPicker(el);
    assert.ok(parseFloat(el.style.left)>=12);assert.ok(parseFloat(el.style.left)+parseFloat(el.style.width)<=width-12);
    assert.ok(parseFloat(el.style.top)>=12);assert.ok(parseFloat(el.style.top)+parseFloat(el.style.height)<=height-12);
  }
});
test('Latvian logos are local existing assets and override stale feed covers',()=>{
  const c=vm.createContext({window:{},document:{addEventListener(){}}});
  vm.runInContext(section('const LACITIS_RADIO_LOGO_BASE', 'function stationPickerItems()'),c);
  const files=vm.runInContext('[...LV_STATION_LOGO_RULES.map(x=>x[1]),...Object.values(LV_STATION_EXTRA_LOGOS)]',c);
  for(const file of files) assert.ok(fs.existsSync(new URL('../../data/radio-logos/'+file,import.meta.url)),file);
  for(const name of ['SWH','SKONTO','EHR DANCE','LATVIJAS RADIO 1','NABA','DIVU KRASTU RADIO','ABC LOUNGE','CHILLTRAX']){
    const path=c.stationLogoUrl({group:'latvija',title:name,cover:'https://broken.example/old.png'});
    assert.match(path,/^data\/radio-logos\//);assert.ok(fs.existsSync(new URL('../../'+path,import.meta.url)));
  }
  assert.notEqual(c.stationLogoUrl({group:'latvija',title:'SWH'}),c.stationLogoUrl({group:'latvija',title:'SWH GOLD'}));
  assert.notEqual(c.stationLogoUrl({group:'latvija',title:'EHR'}),c.stationLogoUrl({group:'latvija',title:'EHR DANCE'}));
});
test('opening always defaults to Populārākās and clears stale searches',()=>{
  let favorites=['record:rock'],session={};
  const search={value:'old search'};
  const tabs=['popular','favorites','record','latvija'].map(source=>({dataset:{stationSource:source},classList:{toggle(){}},setAttribute(name,value){this[name]=value;}}));
  const overlay={style:{display:'none'},setAttribute(){},querySelector:()=>search,querySelectorAll:()=>tabs};
  const c=vm.createContext({window:{__mkUnifiedMedia:{getSession:()=>session,getRadio:()=>({favorites})}},
    document:{documentElement:{classList:{toggle(){}}},getElementById:id=>id==='stationOverlay'?overlay:null,querySelectorAll:()=>[]},
    positionStationPicker(){},renderStationOverlay(){},loadFeaturedStations(){},clearTimeout(){},requestAnimationFrame(){},
    stationPickerSource:'latvija',stationPickerQuery:'old search',stationPickerSearchTimer:0});
  vm.runInContext(section('function toggleMenu(', 'function positionStationPicker('),c);
  c.toggleMenu(true);
  assert.equal(c.stationPickerSource,'popular');assert.equal(c.stationPickerQuery,'');assert.equal(search.value,'');
  assert.equal(tabs[0]['aria-selected'],'true');assert.equal(tabs[1]['aria-selected'],'false');
  c.stationPickerSource='latvija';c.toggleMenu(true);
  assert.equal(c.stationPickerSource,'latvija','already open picker keeps manual tab selection');
  // closed and opened again: Populārākās again, with or without favourites, for a guest too
  c.toggleMenu(false);c.toggleMenu(true);assert.equal(c.stationPickerSource,'popular');
  favorites=[];session=null;c.toggleMenu(false);c.toggleMenu(true);
  assert.equal(c.stationPickerSource,'popular');assert.equal(tabs[0]['aria-selected'],'true');
});

test('a pending audio unlock does not prevent preparing the favorite stream',async()=>{
  const fields={};let starts=0;
  const c=vm.createContext({window:{},setupAudio(){},hls:null,
    aCtx:{state:'suspended',resume:()=>new Promise(()=>{})},
    audio:{paused:true,pause(){},load(){},play(){starts++;return Promise.reject({name:'NotAllowedError'});}},
    document:{getElementById:id=>fields[id]||=( {style:{},setAttribute(){}} )}});
  vm.runInContext(section('let radioPlayAttempt =','function describeStationStream('),c);
  c.play('favorite.mp3','Favorite');await new Promise(resolve=>setImmediate(resolve));
  assert.equal(starts,1);assert.equal(c.audio.src,'favorite.mp3');
  assert.match(fields.playBtn.innerHTML,/fa-play/);assert.match(fields.playBtn.title,/Nospied/);
  c.aCtx.resume=()=>{c.aCtx.state='running';return Promise.resolve();};
  c.audio.play=()=>{starts++;c.audio.paused=false;return Promise.resolve();};
  await c.requestRadioPlayback();
  assert.equal(starts,2);assert.equal(c.audio.src,'favorite.mp3');assert.match(fields.playBtn.innerHTML,/fa-pause/);
});

test('a stream that fails once is asked again before the station is called unreachable',()=>{
  const fields={},marks=[],timers=[];let onError,starts=0;
  const c=vm.createContext({window:{},setupAudio(){},hls:null,aCtx:null,console:{warn(){}},
    radioHealth:{mark:(url,ok)=>marks.push([url,ok])},setTimeout:fn=>(timers.push(fn),timers.length),clearTimeout(){},
    audio:{paused:true,pause(){},load(){},play(){starts++;return Promise.resolve();},addEventListener:(type,fn)=>{if(type==='error')onError=fn;},removeEventListener(){}},
    document:{getElementById:id=>fields[id]||=( {style:{},setAttribute(){}} )}});
  vm.runInContext(section('let radioPlayAttempt =','function describeStationStream('),c);
  c.play('https://s/flaky.mp3','Flaky');assert.equal(starts,1);
  onError();assert.deepEqual(marks,[],'one bad answer is not a verdict');assert.equal(timers.length,1);
  timers[0]();assert.equal(starts,2,'the same stream is opened once more');assert.equal(c.audio.src,'https://s/flaky.mp3');
  onError();assert.deepEqual(marks,[['https://s/flaky.mp3',false]]);assert.equal(timers.length,1,'and only once more');
  assert.match(fields.npTitle.textContent,/nav sasniedzama/);
});

test('a rejected older play request cannot overwrite a newer successful start',async()=>{
  let reject;const button={setAttribute(){}};
  const c=vm.createContext({window:{},aCtx:null,audio:{paused:false,play:()=>new Promise((_,r)=>reject=r)},document:{getElementById:()=>button}});
  vm.runInContext(section('let radioPlayAttempt =','function play(url, name)'),c);
  const old=c.requestRadioPlayback();c.audio.play=()=>Promise.resolve();await c.requestRadioPlayback();
  reject({name:'NotAllowedError'});await old;assert.match(button.innerHTML,/fa-pause/);
});

test('shared station text helper remains available without the removed renderer',()=>{
  const h=harness();
  assert.equal(h.c.escapeHtml(`A&B <Radio> "live" 'mix'`), 'A&amp;B &lt;Radio&gt; &quot;live&quot; &#39;mix&#39;');
  h.c.stationsList=[{title:'A&B <Radio>',group:'record'}];h.c.renderStationOverlay();assert.equal(h.writes,1);
});
test('a world page leaves out stations known not to play here, but never the one on air',()=>{
  assert.match(source,/stationPickerSource === 'world' \? worldPageKeys\.has\(radioStationKey\(station\)\) && \(station === stationsList\[currentIndex\] \|\| radioHealth\.status\(stationStreamUrl\(station\)\) !== 'fail'\)/);
});

test('favourite refresh skips identical rows and invalidates on edits or rebuilds',()=>{
  const {c,list}=harness(), favorites=['record:rock'];
  let walks=0;
  c.window.__mkUnifiedMedia={getRadio:()=>({favorites})};
  c.document.querySelectorAll=s=>{if(s==='#stationPickerList .station-entry') walks++;return [];};
  c.renderStationOverlay();
  c.renderStationOverlay();
  assert.equal(walks,1);
  favorites.push('record:record');
  c.renderStationOverlay();
  assert.equal(walks,2);
  list.firstElementChild={};
  c.renderStationOverlay();
  assert.equal(walks,3);
  c.renderStationOverlay();
  assert.equal(walks,3);
});

test('reopening cached EHR rows restarts just one stopped now-playing timer',()=>{
  const {c,list}=harness();
  let starts=0;
  Object.assign(c,{clearTimeout(){},setTimeout(){return ++starts;}});
  c.document.hidden=true;
  list.__catalogue=c.stationsList;
  list.__filter='ehr|';
  vm.runInContext("stationPickerSource='ehr';ehrNowTimer=0",c);
  c.renderStationPickerList();
  c.renderStationPickerList();
  assert.equal(starts,1);
});

test('pause releases native live audio, then reconnects to the correct station',()=>{
  const audio=Object.assign(new EventTarget(),{
    NETWORK_LOADING:2,networkState:2,paused:true,src:'',
    removeAttribute(k){if(k==='src') this.src='';},load(){},pause(){this.paused=true;this.dispatchEvent(new Event('pause'));},
    play(){this.paused=false;return Promise.resolve();}
  });
  const session={station:{title:'test'},clear(){},resume(){},watch(){},playing(){}};
  const c=vm.createContext({window:{RGStationEngine:{isHls:()=>false}},setupAudio(){},aCtx:null,hls:null,
    audio,npStation:null,clearTimeout,describeStationStream:()=>({codec:'AAC'}),document:{getElementById:()=>({setAttribute(){}})}});
  vm.runInContext(section('let radioPlayAttempt =','function describeStationStream('),c);
  const a='https://station.invalid/a',b='https://station.invalid/b';
  c.openRadioStream(a,'A',session);
  audio.pause();
  assert.equal(audio.src,'');
  c.requestRadioPlayback();
  assert.equal(audio.src,a);
  audio.pause();
  c.openRadioStream(b,'B',session);
  assert.equal(audio.src,b);
});

test('station search ranks a full match, then prefix, then substring across catalogues',()=>{
  const h=harness();
  h.c.stationsList=['Radio Skonto','Skonto Plus','Skonto'].map(title=>({title,group:'latvija'}));
  vm.runInContext("stationPickerQuery='skonto'",h.c);
  assert.deepEqual(Array.from(h.c.stationPickerItems(),i=>i.index), [2,1,0]);
});

test('Latvia ranks measured stations, keeps the rest alphabetical and retains playback indices',()=>{
  const h=harness();
  const names=['Zen','Latvijas Radio 1','Ābele','Skonto','Latvijas Radio 2','SWH','EHR'];
  h.c.stationsList=names.map((title,i)=>({title,group:'latvija',ehr:i===6}));
  vm.runInContext("stationPickerSource='latvija'",h.c);
  const items=h.c.stationPickerItems();
  assert.deepEqual(Array.from(items,i=>i.index),[3,4,1,5,2,0]);
  assert.deepEqual(h.c.stationsList.map(i=>i.title), names);
  h.c.renderStationOverlay();
  assert.doesNotMatch(h.list.innerHTML,/station-period|Klausītākās Latvijā|Pārējās stacijas/);
  assert.deepEqual(h.buttons.map(b=>b.index),[3,4,1,5,2,0]);
});
