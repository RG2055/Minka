import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../../js/radio.js',import.meta.url),'utf8');
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
test('selecting no visualizer survives preferences and hides the display',()=>{
 const classes=new Set(),saved=[],frames=[];
 const c=vm.createContext({isTermViz:m=>m>=40&&m<=46,isModernViz:m=>m===13||(m>=20&&m<=30),vizFamily:'classic',analyser:null,MK_FLOW_VIZ:13,MK_NO_VIZ:12,MK_BUDDY_VIZ:11,MK_DEFAULT_VIZ:7,VIZ_MODES:[{idx:0},{idx:7},{idx:12}],vizStyle:7,__mkLastSpectrum:7,dGif:{style:{}},ctx:{clearRect(){}},cvs:{width:100,height:40},Event:class {},window:{dispatchEvent(){},__slowedWave:{stop(){saved.push('wave stopped');}}},document:{body:{classList:{toggle(k,v){v?classes.add(k):classes.delete(k);},remove(k){classes.delete(k);}}}},localStorage:{setItem:(k,v)=>saved.push(v)},updateVizLabel(){},updateVizPickerUI(){},mkUpdateVizToggle(){},scheduleDraw(){frames.push('frame');}});
 vm.runInContext(extract('function setVizStyle(idx){','// Shared by station names, search fields and appearance controls.')+extract('function applyVizMode() {','\nupdateVizLabel();\napplyVizMode();'),c);
 vm.runInContext('setVizStyle(12);',c);assert.equal(c.vizStyle,12);assert.ok(saved.includes('spectrum:12'));assert.ok(classes.has('radio-viz-off'));
 vm.runInContext('setVizStyle(7);',c);assert.equal(classes.has('radio-viz-off'),false);
 vm.runInContext('setVizStyle(99);',c);assert.equal(c.vizStyle,7);
});
test('all shipped background assets exist and the added photo collection stays below 400 KB',()=>{
 const names=['greek-columns','marble-face','marble-bust','marble-shadow','stone-arches','quiet-gallery','dune-shadows','mist-peaks','fog-city','aurora'];
 let total=0;for(const name of names)for(const suffix of ['', '-preview']){const data=fs.readFileSync(new URL('../data/radio-skins/'+name+suffix+'.webp',import.meta.url));assert.equal(data.toString('ascii',8,12),'WEBP');total+=data.length;}
 assert.ok(total<400000,`${total} bytes`);
});
test('favorite selection follows profile order and skips unavailable stations',()=>{
 const c=vm.createContext({stationsList:[{key:'record:default'},{key:'lv:second'},{key:'lv:first'}],radioStationKey:s=>s.key});
 vm.runInContext(extract('function favoriteStationIndex(favorites){','window.rgStations='),c);
 assert.equal(c.favoriteStationIndex(['lv:first','lv:second']),2);
 assert.equal(c.favoriteStationIndex(['missing','lv:second']),1);
 assert.equal(c.favoriteStationIndex([]),-1);
});
test('appearance menu stays in bounds after resizing from a small window to a tall monitor',()=>{
 const panel={style:{maxHeight:'600px'},scrollHeight:600,getBoundingClientRect(){return {height:Math.min(1800,parseFloat(this.style.maxHeight))};}};
 let zoom='1';
 const c=vm.createContext({panel,getComputedStyle:()=>({zoom}),window:{innerWidth:2560,innerHeight:1440},document:{getElementById:()=>({getBoundingClientRect:()=>({top:1200})})}});
 vm.runInContext(extract('  function positionPanel(){','  function openPanel(){'),c);c.positionPanel();
 assert.ok(parseFloat(panel.style.top)+panel.getBoundingClientRect().height<=1428);assert.equal(panel.style.maxHeight,'900px');
 c.window.innerWidth=900;c.window.innerHeight=600;c.positionPanel();assert.ok(parseFloat(panel.style.top)+panel.getBoundingClientRect().height<=588);
 // enlarged with the dock (--rg-dock): the same place and size on the screen, given in the panel's own px
 c.window.innerWidth=2560;c.window.innerHeight=1440;c.positionPanel();const one={...panel.style};zoom='1.25';c.positionPanel();
 for(const k of ['width','maxHeight','left'])assert.ok(Math.abs(parseFloat(panel.style[k])*1.25-parseFloat(one[k]))<.01,k);
});
test('Classic and new families map the selected mode and retain their own cycling',()=>{
 const selected=[];
 const c=vm.createContext({vizStyle:5,isModernViz:m=>m>=20,modernBaseMode:m=>m-20,setVizStyle:m=>selected.push(m)});
 vm.runInContext(extract('function switchVizFamily(','function mkSaveVizPref'),c);
 c.switchVizFamily('new');assert.equal(selected.pop(),25);c.vizStyle=25;c.switchVizFamily('classic');assert.equal(selected.pop(),5);
});
test('visualization choices use small static snapshots for every real renderer',()=>{
 const modes=[...Array(12).keys(),...Array.from({length:11},(_,i)=>i+20)];let total=0;
 for(const mode of modes){const data=fs.readFileSync(new URL('../data/radio-viz/'+mode+'.webp',import.meta.url));assert.equal(data.toString('ascii',8,12),'WEBP');total+=data.length;}
 assert.ok(total<160000,`${total} bytes`);
 const preview=extract('  function vizPreview(mode){','  function buildLookControls(){');
 assert.match(preview,/<img class="radio-viz-thumbnail"/);assert.doesNotMatch(preview,/<canvas|requestAnimationFrame|getContext/);
});
test('leaving DOLPHIN clears its layer immediately for every mode, including paused extras',()=>{
 const c=vm.createContext({vizStyle:5,MK_NO_VIZ:12,isTermViz:m=>m>=40&&m<=46,isModernViz:n=>n>=20,analyser:null,peaks:[50,80],__vizLastFrameTs:99,dGif:{style:{}},ctx:{clearRect(){}},cvs:{width:800,height:128},window:{dispatchEvent(){},__slowedWave:{stop(){}}},Event:class{},document:{body:{classList:{toggle(){},remove(){}}}},scheduleDraw(){},milkdropStop(){}});
 c.ensurePioneerPlayer=()=>Promise.resolve({sync(){}});
 vm.runInContext(extract('function applyVizMode() {','\nupdateVizLabel();\napplyVizMode();'),c);
 for(const mode of [...Array(13).keys(),20,24,30]){c.vizStyle=5;c.applyVizMode();assert.equal(c.dGif.style.display,'block');c.vizStyle=mode;c.applyVizMode();assert.equal(c.dGif.style.display,mode===5?'block':'none');}
});
test('changing a theme cannot force an inline spectrum window over the frame choice',()=>{
 const values=new Map([['background','rgba(0,0,0,.12)'],['border-color','#fff'],['box-shadow','0 0 8px #000']]);
 const monitor={style:{setProperty:(k,v)=>values.set(k,v),removeProperty:k=>values.delete(k)}};
 const rw={style:{setProperty(){}},classList:{toggle(){}},querySelector:()=>null,querySelectorAll:s=>s==='.monitor-frame'?[monitor]:[]};
 const c=vm.createContext({URL,__radioImageSkin:false,setVar(){},parseColorToRGBStr:()=> '30,215,96',document:{baseURI:'http://localhost/',getElementById:()=>rw}});
 vm.runInContext(extract('  function applyGlassIntensity(','  function parseColorToRGBStr('),c);
 for(const image of ['kalendars/data/radio-skins/marble-face.webp','']){
  c.applyGlassIntensity(24,{image,surfaceRGB:[10,14,12]});
  for(const property of ['background','border-color','box-shadow'])assert.equal(values.has(property),false);
  assert.ok(values.get('--radio-monitor-background'));
 }
});

test('modern preview mask uses the image URL, not a path relative to the CSS folder',()=>{
 const properties=new Map(),image={hidden:false,getAttribute:()=>'',parentElement:{classList:{toggle(){}},style:{setProperty:(k,v)=>properties.set(k,v)}}};
 const c=vm.createContext({URL,document:{baseURI:'http://localhost:8001/',getElementById:()=>image},vizStyle:27,MK_NO_VIZ:12,isModernViz:()=>true,appearance:{vizFrame:'off'},vizPreviewSource:()=> 'kalendars/data/radio-viz/27.webp?v=preview'});
 vm.runInContext(extract('  function renderLookPreviews(){','  function syncLayoutPreview(){'),c);c.renderLookPreviews();
 assert.equal(properties.get('--viz-preview-mask'),'url("http://localhost:8001/kalendars/data/radio-viz/27.webp?v=preview")');assert.equal(image.hidden,false);
});
