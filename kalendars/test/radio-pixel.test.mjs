import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(new URL('../../js/radio-pixel.js',import.meta.url),'utf8'),sandbox);
const pixel=sandbox.window.rgPixel;
test('album color is available to the header without changing a fixed radio palette',()=>{
 const source=fs.readFileSync(new URL('../../js/radio.js',import.meta.url),'utf8');
 const start=source.indexOf('  function applyAlbumColor('),end=source.indexOf('  // The cover\'s own colours',start);
 const properties=new Map(),calls=[];
 let mode='custom';
 const context={albumColor:null,document:{body:{classList:{contains:()=>false}},getElementById:()=>({style:{setProperty:(k,v)=>properties.set(k,v)}})},getSaved:()=>({accentMode:mode}),appearance:{layout:'pixel'},applyAccent:color=>calls.push(color),applyAlbumSurface(){},paintAppearance(){}};
 vm.runInNewContext(source.slice(start,end),context);
 context.applyAlbumColor('#d74466');
 assert.equal(properties.get('--radio-album-color'),'#d74466');
 assert.equal(context.albumColor,'#d74466');
 assert.deepEqual(calls,[]);
 mode='album';context.applyAlbumColor('#3366dd');
 assert.equal(properties.get('--radio-album-color'),'#3366dd');
 assert.deepEqual(calls,['#3366dd']);
});
function frame(level,{dt=16.7,state={},reducedMotion=false,scale=1}={}){
 const curves=[];let stroke;
 const ctx={save(){},restore(){},beginPath(){},rect(){},clip(){},moveTo(){},quadraticCurveTo(...v){curves.push(v);},stroke(){stroke=this.lineWidth;}};
 pixel.drawWave(ctx,360*scale,24*scale,{level,dt,state,color:'#fff',reducedMotion,scale});
 return {curves,stroke,state};
}
test('a cover gives its own colours: a grey one stays grey, two colours are not mixed, a small logo counts',()=>{
 const source=fs.readFileSync(new URL('../../js/radio.js',import.meta.url),'utf8');
 const start=source.indexOf('  function albumHues('),end=source.indexOf('  // The page\'s backdrop under an album',start);
 const context={};vm.runInNewContext(source.slice(start,end)+';this.albumHues=albumHues;',context);
 const cover=(...parts)=>{const px=[];for(const [rgb,n] of parts)for(let i=0;i<n;i++)px.push(...rgb,255);const {accent,second}=context.albumHues(px);return {accent,second};};
 const hue=hex=>{const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)),max=Math.max(r,g,b),d=max-Math.min(r,g,b);return Math.round(60*(max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4));};
 assert.deepEqual({...cover([[240,240,240],900],[[120,120,120],124])},{accent:'#8c8c8c',second:''});
 assert.deepEqual({...cover([[20,20,22],1024])},{accent:'#d2d2d2',second:''});
 const two=cover([[30,90,220],600],[[230,120,20],424]);
 assert.ok(Math.abs(hue(two.accent)-221)<8,two.accent);assert.ok(Math.abs(hue(two.second)-29)<8,two.second);
 const logo=cover([[250,250,250],1000],[[0,190,210],24]);
 assert.ok(Math.abs(hue(logo.accent)-186)<8,logo.accent);assert.equal(logo.second,'');
 assert.equal(cover([[250,250,250],1023],[[0,190,210],1]).accent,'#8c8c8c','one stray pixel cannot take the accent');
 const tan=cover([[250,250,250],324],[[214,160,120],600],[[0,190,210],100]);
 assert.ok(Math.abs(hue(tan.accent)-186)<8,'skin gives way to the cover\'s other colour: '+tan.accent);assert.ok(Math.abs(hue(tan.second)-25)<10,tan.second);
 assert.ok(Math.abs(hue(cover([[240,120,10],600],[[0,190,210],100]).accent)-29)<8,'a vivid orange still leads');
});
test('Pixel uses the upstream Material quadratic half-waves and PixelPlayer dimensions',()=>{
 const {curves,stroke}=frame(1,{dt:0});
 assert.equal(stroke,5);
 assert.equal(curves[0][2]-curves[0][0],7.5);
 assert.equal(curves[1][2]-curves[0][2],15);
 assert.equal(curves[0][1],17);assert.equal(curves[1][1],7);
});
test('wave travels at PixelPlayer 20dp/s, with no drift from display density',()=>{
 const a=frame(1,{dt:500}),b=frame(1,{dt:500,scale:2});
 assert.equal(a.state.pixelPhase,10);assert.equal(b.state.pixelPhase,10);
 assert.equal(b.stroke,a.stroke*2);
 a.curves.forEach((curve,i)=>curve.forEach((v,j)=>assert.equal(b.curves[i][j],v*2)));
});
test('silence flattens the wave and reduced motion freezes horizontal travel',()=>{
 assert.ok(frame(0).curves.every(c=>c[1]===12&&c[3]===12));
 const state={pixelPhase:5};frame(.5,{state,reducedMotion:true});assert.equal(state.pixelPhase,5);
 const quiet=frame(.2,{dt:0}),loud=frame(.9,{dt:0});
 assert.ok(Math.abs(quiet.curves[0][1]-12)<Math.abs(loud.curves[0][1]-12));
});
test('Pixel palettes have readable text and mint transport; album accents recolor the body',()=>{
 assert.ok(pixel.palettes.length>=6);
 assert.equal(pixel.palettes[0].surface,'#514800');
 assert.equal(pixel.palettes[0].play,'#a7d0b5');
 const a=pixel.fromAccent('#dd5533'),b=pixel.fromAccent('#3355dd');
 assert.notEqual(a.surface,b.surface);assert.notEqual(a.text,b.text);
 const luminance=hex=>{const v=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
 for(const p of [...pixel.palettes,a,b])assert.ok((luminance(p.text)+.05)/(luminance(p.surface)+.05)>4.5,p.name||p.surface);
});

test('random Pixel opens keep album colors and the default wave, without pinning a palette',()=>{
 const source=fs.readFileSync(new URL('../../js/radio.js',import.meta.url),'utf8');
 const start=source.indexOf('  const GUEST_VIZ_BY_LAYOUT={'),end=source.indexOf('  (window.rgTheme = window.rgTheme || {}).randomGuest',start);
 let applied;
 const context={window:{},Math:Object.assign(Object.create(Math),{random:()=>.99}),lookSnapshot:()=>({layout:'classic',theme:'Old',viz:'24',accentMode:'custom'}),THEMES:[{name:'Photo',chip:'#abcdef'},{name:'Pixel · Olīva',chip:'#ddd17b',pixel:{}}],VIZ_MODES:[{idx:24},{idx:31}],MK_NO_VIZ:12,MK_BUDDY_VIZ:11,DITHER_VIS:['bayer'],closeProfileLook(){},applyLookSettings:value=>applied=value,syncLookControls(){}};
 vm.runInNewContext(source.slice(start,end),context);context.randomGuestLook();
 assert.equal(applied.layout,'pixel');assert.equal(applied.viz,'31');assert.equal(applied.accentMode,'album');
 context.window.__mkUnifiedMedia={getSession:()=>({name:'Saved profile'})};applied=null;context.randomGuestLook();assert.equal(applied,null);
});

test('non-Pixel random rotation exhausts every other visualizer before repeating, across reloads',()=>{
 const source=fs.readFileSync(new URL('../../js/radio.js',import.meta.url),'utf8');
 const start=source.indexOf('  const GUEST_VIZ_BY_LAYOUT={'),end=source.indexOf('  // The shell consumes this',start);
 assert.ok(start>=0,'random spectrum rotation exists');
 const data=new Map(),localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const modes=[...Array(13).keys(),...Array.from({length:12},(_,i)=>20+i)].map(idx=>({idx}));
 const boot=()=>{const c={localStorage,VIZ_MODES:modes,MK_NO_VIZ:12,MK_BUDDY_VIZ:11,Math};vm.runInNewContext(source.slice(start,end),c);return c;};
 const selected=[];let c=boot();
 for(let i=0;i<23;i++){if(i===10)c=boot();selected.push(c.nextGuestSpectrum(String(selected.at(-1)??31)));}
 assert.equal(new Set(selected).size,23);assert.ok(!selected.includes(31));assert.ok(!selected.includes(12));
 for(const mode of [8,9,10,11,20,30])assert.ok(selected.includes(mode),'includes mode '+mode);
 assert.notEqual(c.nextGuestSpectrum(String(selected.at(-1))),selected.at(-1));
 // Buddy (11) left the Classic guest rotation on 2026-11-16: six curated spectra, each once before a repeat.
 const classic=[];for(let i=0;i<6;i++)classic.push(c.nextGuestSpectrum(String(classic.at(-1)??''),'classic'));
 assert.deepEqual([...classic].sort((a,b)=>a-b),[0,3,4,7,9,10],'a layout cycles through its own curated spectra');
});
