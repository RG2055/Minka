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

function feedWithClock(schedule, cancel = () => {}) {
  return vm.runInNewContext(radio.slice(radio.indexOf('async function feedRadioBuffer('),
    radio.indexOf('function openRadioStream(')) + '\nfeedRadioBuffer', {setTimeout:schedule, clearTimeout:cancel});
}
class StreamingBuffer extends EventTarget {
  writes = [];
  removed = [];
  constructor(end) {
    super();
    this.buffered = {length:1, start:() => 0, end:() => end};
  }
  finish() { queueMicrotask(() => this.dispatchEvent(new Event('updateend'))); }
  appendBuffer(chunk) { this.writes.push(chunk); this.finish(); }
  remove(start, end) { this.removed.push([start,end]); this.finish(); }
}
test('live input starts immediately and feeds the same bytes without copying or delaying a low reserve', async () => {
  const parts = [1,7,9,17000,3,5].map((n,i) => Buffer.alloc(n,i));
  const b = new StreamingBuffer(.2);
  let i = 0;
  await feedWithClock(() => assert.fail('low reserve'))(b, {async read() {
    assert.equal(b.writes.length,i);
    return i < parts.length ? {value:parts[i++]} : {done:true};
  }}, {currentTime:0, playbackRate:1}, new AbortController().signal);
  parts.forEach((v,j) => assert.equal(b.writes[j],v));
});
test('all live refills respect playback rate and audio reserve', async () => {
  for (const [rate,expected] of [[1,140],[.5,400],[2,0]]) {
    const b = new StreamingBuffer(.4);
    let waited = 0;
    const feed = feedWithClock((done,delay) => { waited += delay; queueMicrotask(done); });
    await feed(b, {async read() {
      if (!b.writes.length) return {value:Uint8Array.of(7)};
      assert.equal(waited,expected);
      return {done:true};
    }}, {currentTime:0,playbackRate:rate},new AbortController().signal);
    assert.equal(waited,expected);
  }
});
test('switch during refill cancels the timer and leaves the next packet unread', async () => {
  const b = new StreamingBuffer(.9), controller = new AbortController();
  let reads = 0, cleared = false;
  const feed = feedWithClock(() => { queueMicrotask(() => controller.abort()); return 17; },
    id => { if (id === 17) cleared = true; });
  await feed(b,{async read() {
    assert.equal(++reads,1);
    return {value:Uint8Array.of(5)};
  }}, {currentTime:0,playbackRate:1},controller.signal);
  assert.ok(cleared);
  assert.equal(b.writes.length,1);
});
test('live cleanup retains two seconds of played audio and applies backpressure even at slow speed', async () => {
  const b = new StreamingBuffer(27), media = {currentTime:11,playbackRate:.5};
  const delays = [];
  const feed = feedWithClock((done,delay) => {
    delays.push(delay);
    media.currentTime += 1;
    queueMicrotask(done);
  });
  await feed(b,{async read() { return b.writes.length ? {done:true} : {value:Uint8Array.of(1)}; }},
    media,new AbortController().signal);
  assert.deepEqual(b.removed,[[0,9]]);
  assert.deepEqual(delays,[500,400]);
});
test('the dancer can share a recent wave sample, but the wave still gets fresh data', () => {
  const html = read('index.html');
  const bins = vm.runInNewContext(html.slice(html.indexOf('window.__mkSpectrumBins ='),html.indexOf('window.__mkWavy =')),{window:{}});
  let n=0;
  const a={frequencyBinCount:128, getByteFrequencyData(v){v[0]=++n;}};
  assert.equal(bins(a,100)[0],1);
  assert.equal(bins(a,116,24)[0],1);
  assert.equal(bins(a,119)[0],2);
  assert.equal(bins(a,150,24)[0],3);
  a.frequencyBinCount=512;
  assert.equal(bins(a,152,24).length,512);
  assert.equal(n,4);
});

test('M3 reacts to a bass transient, stays inside its canvas and rests in silence',()=>{
  const html=read('index.html'),window={};
  vm.runInNewContext(html.slice(html.indexOf('window.__mkSpectrumBins ='),html.indexOf('\n};',html.indexOf('window.__mkWavy ='))+3),{window});
  const wave=window.__mkWavy({long:54,short:32,radio:true});
  let level=0,reads=0,time=0;
  const analyser={frequencyBinCount:512,fftSize:1024,context:{sampleRate:48000},getByteFrequencyData(v){reads++;v.fill(level?80:0);v.fill(level,1,6)}};
  function frame(v){
    level=v;time+=33;wave.read(analyser,time);
    let amp=0;
    wave.path({beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(x,y){assert.ok(Number.isFinite(y));amp=Math.max(amp,Math.abs(y)/2)}},3,797,0,9,1);
    assert.ok(amp<=9);return amp;
  }
  for(let i=0;i<20;i++) frame(100);
  const base=frame(100);
  assert.ok(frame(245)>base+1);
  for(let i=0;i<60;i++)frame(0);
  assert.ok(wave.flat());
  assert.equal(reads,82);
});
