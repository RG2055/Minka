import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function setup(saved){
 const store=new Map(saved?[['minka:eq:v1',JSON.stringify(saved)]]:[]),window={};
 const source=new URL('../../js/radio-equalizer.js',import.meta.url);
 if(fs.existsSync(source))vm.runInNewContext(fs.readFileSync(source,'utf8'),{window,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
 assert.ok(window.MinkaEqualizer,'shared equalizer engine exists');
 const nodes=[];const param=()=>({value:0,setTargetAtTime(v){this.value=v;}});
 const context={currentTime:0,createGain(){const n={gain:param(),to:[],connect(t){this.to.push(t);},disconnect(){this.to=[];}};nodes.push(n);return n;},createBiquadFilter(){const n={gain:param(),frequency:param(),Q:param(),to:[],connect(t){this.to.push(t);},disconnect(){this.to=[];}};nodes.push(n);return n;}};
 return {engine:window.MinkaEqualizer.create(),context,nodes,store};
}
test('boosts reserve headroom and bypass restores unity without losing the curve',()=>{
 const h=setup(),eq=h.engine;eq.setBand(0,9);eq.connect(h.context,{connect(){}},[{connect(){}}]);
 assert.equal(h.nodes.filter(n=>n.frequency).length,1);
 assert.equal(h.nodes.find(n=>n.frequency?.value===31).gain.value,9);
 assert.ok(h.nodes[0].gain.value<0.36);
 eq.setEnabled(false);assert.equal(h.nodes[0].gain.value,1);
 assert.ok(h.nodes.filter(n=>n.frequency).every(n=>n.gain.value===0));
 eq.setEnabled(true);assert.equal(h.nodes.find(n=>n.frequency?.value===31).gain.value,9);
});
test('saved curves apply on the first connection, including paused setup',()=>{
 const h=setup({enabled:true,gains:[3,2,1,0,-1,-2,-3,0,1,2]});
 h.engine.connect(h.context,{connect(){}},[{connect(){}}]);
 assert.deepEqual(h.nodes.filter(n=>n.frequency).map(n=>n.gain.value),[3,2,1,-1,-2,-3,1,2]);
});
test('invalid storage and invalid gains cannot reach audio parameters',()=>{
 const h=setup({enabled:true,gains:[99,'bad',null]});
 h.engine.setBand(2,Infinity);h.engine.setBand(-1,4);h.engine.setBand(0,99);
 h.engine.connect(h.context,{connect(){}},[{connect(){}}]);
 assert.equal(h.nodes.find(n=>n.frequency?.value===31).gain.value,12);
 assert.ok(h.nodes.filter(n=>n.frequency).every(n=>Number.isFinite(n.gain.value)));
 h.engine.preset('flat');assert.ok(h.engine.snapshot().gains.every(v=>v===0));
 assert.ok(JSON.parse(h.store.get('minka:eq:v1')).gains.every(v=>v===0));
});
test('a flat or switched-off curve takes the ten filters out of the path, a real curve puts them back',()=>{
 const h=setup(),eq=h.engine,out={connect(){}};eq.connect(h.context,{connect(){}},[out]);
 const preamp=h.nodes[0];assert.equal(h.nodes.length,1);
 assert.deepEqual(preamp.to,[out]);
 eq.setBand(0,4);const first=h.nodes.find(n=>n.frequency?.value===31);assert.deepEqual(preamp.to,[first]);
 eq.setEnabled(false);assert.deepEqual(preamp.to,[out]);
 eq.setEnabled(true);assert.deepEqual(preamp.to,[first]);
 eq.preset('flat');assert.deepEqual(preamp.to,[out]);
});

test('a repeated slider value skips persistence and unchanged headroom skips automation',()=>{
 const h=setup(), eq=h.engine;
 eq.connect(h.context,{connect(){}},[{connect(){}}]);
 eq.setBand(1,6);
 h.store.clear();
 eq.setBand(1,6);
 assert.equal(h.store.size,0);
 const first = eq.snapshot().headroom;
 eq.setBand(2,3);
 assert.ok(eq.snapshot().headroom > first, 'overlapping boosts need extra reserve');
 h.nodes[0].gain.setTargetAtTime=()=>assert.fail('distant cut should leave the preamp unchanged');
 eq.setBand(9,-1);
 assert.equal(h.store.size,1);
});

test('BASS+ covers the combined peak measured at 63 Hz and flat is unity',()=>{
 for (const sampleRate of [44100,48000,96000]) {
  const {engine,context,nodes}=setup();
  context.sampleRate=sampleRate;
  engine.preset('bassplus');
  engine.connect(context,{connect(){}},[{}]);
  const reserve=engine.snapshot().headroom;
  assert.ok(reserve>=6.7 && reserve<=6.9);
  assert.ok(Math.abs(nodes[0].gain.value - 10**(-reserve/20))<1e-6);
  engine.setEnabled(false);
  assert.equal(engine.snapshot().headroom,0);
  engine.preset('flat');
  assert.equal(nodes[0].gain.value,1);
 }
});
test('existing slider settings survive opening and connection without a preset migration',()=>{
 const gains=[5,7,6,3,1,0,0,0,0,0];
 const {engine,context,store}=setup({enabled:true,gains});
 engine.connect(context,{connect(){}},[{}]);
 assert.deepEqual([...engine.snapshot().gains],gains);
 assert.ok(engine.snapshot().headroom>=9.5);
 assert.deepEqual(JSON.parse(store.get('minka:eq:v1')),{enabled:true,gains});
});
