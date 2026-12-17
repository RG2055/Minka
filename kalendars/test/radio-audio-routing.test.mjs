import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const radio = read('js/radio.js');
function graph() {
  const timers = [], nodes = [];
  const param = () => ({value: 1, cancelAndHoldAtTime() {}, linearRampToValueAtTime(value) { this.value = value; }});
  function node(kind) {
    const n = {
      kind, gain: param(), frequency: param(), delayTime: param(), links: new Set(),
      connect(to) { this.links.add(to); return to; },
      disconnect(to) { if (to) assert.ok(this.links.delete(to)); else this.links.clear(); },
      start() { this.playing = true; }, stop() { this.playing = false; }
    };
    nodes.push(n);
    return n;
  }
  const aCtx = {state:'running', currentTime:1, sampleRate:100,
    createBuffer(channels, n) { return {getChannelData: () => new Float32Array(n)}; }};
  for (const kind of ['Gain','BiquadFilter','ChannelSplitter','ChannelMerger','Delay','BufferSource','Convolver'])
    aCtx['create'+kind] = () => node(kind);
  const c = {aCtx, src:node('source'), masterGain:node('master'), radioBus:node('bus'), analyser:node('analyser'),
    setTimeout: fn => timers.push(fn), radioPath:null, spacePath:null, radioNoise:null, radioImpulse:null};
  vm.runInNewContext(radio.slice(radio.indexOf('function radioRamp('),radio.indexOf('function selectStation(index)')),c);
  return {c, nodes, finish() { aCtx.currentTime += .2; timers.splice(0).forEach(fn=>fn()); }};
}

test('Original creates no filters, reverb or noise, switching back retires all extra edges', () => {
  const {c,nodes,finish} = graph();
  const select = c.routeRadioEffects;
  select('none',0);
  assert.deepEqual(nodes.slice(4).map(n=>n.kind), ['Gain']);
  select('vinyl',0);
  const noise = nodes.find(n=>n.kind==='BufferSource');
  assert.ok(noise.playing);
  select('depth',0);
  assert.equal(c.radioBus.links.size,1);
  select('lofi',0);
  select('none',0);
  finish();
  assert.ok(!noise.playing);
  assert.ok(nodes.every(n=>n.kind!=='BufferSource'||!n.playing));
  assert.equal(c.radioBus.links.size,0);
  assert.deepEqual([...c.src.links],[c.radioPath.fade]);
  assert.deepEqual([...c.radioPath.fade.links],[c.masterGain]);
});

test('zero Slow reverb releases feedback, rapid changes preserve the new branch and reuse the impulse', () => {
  const {c,finish} = graph();
  c.routeRadioEffects('chilldeep',0);
  assert.equal(c.radioImpulse,null);
  c.routeRadioEffects('chilldeep',.4);
  const ir = c.radioImpulse, old = c.radioPath.reverb;
  c.routeRadioEffects('chilldeep',0);
  c.routeRadioEffects('chilldeep',.6);
  finish();
  assert.equal(old.feedback.links.size,0);
  assert.equal(c.radioPath.reverb.feedback.links.size,1);
  c.routeRadioEffects('chill',0);
  finish();
  assert.equal(c.radioImpulse,ir);
  assert.equal(c.src.links.size,1);
});

test('the same animation frame shares FFT bins only for the same analyser and size', () => {
  const page = read('index.html'), window = {};
  vm.runInNewContext(page.slice(page.indexOf('window.__mkSpectrumBins ='),page.indexOf('window.__mkWavy =')), {window});
  let reads = 0;
  const an = {frequencyBinCount:128, getByteFrequencyData(a) { a.fill(++reads); }};
  const bins = window.__mkSpectrumBins;
  const first = bins(an,10);
  assert.equal(bins(an,10),first);
  assert.equal(reads,1);
  assert.notEqual(bins({...an},10),first);
  assert.equal(bins(an,11),first);
  an.frequencyBinCount = 512;
  assert.equal(bins(an,11).length,512);
  assert.equal(reads,4);
});
