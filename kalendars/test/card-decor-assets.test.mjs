import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';

const root = new URL('../data/card-addons/', import.meta.url);
const js = name => readFile(new URL('../js/' + name + '.js', import.meta.url), 'utf8');
const [catalogue, emoji] = await Promise.all([js('card-addons'), js('emoji3d')]);
const retained = `charm-blue-moon charm-coffee charm-masked-night-skull charm-paw charm-prism-star
charm-white-bone coffee-monster-a coffee-philips-a e3d-n37 e3d-r22
e3d-r34 e3d-r37 e3d-r44 label-rec light-leak-warm
light-shine object-astronaut object-david object-david-vapor object-holo-helmet
object-owl object-radiology-cat object-skeleton-peace object-strawberry topper-cosmic-moon
topper-flower-white-cat topper-medic-tuxedo-cat topper-music-orange-cat topper-neon-black-cat topper-night-nurse-cat
toy-heart toy-ladybug toy-sheep`.split(/\s+/);
const studio = `life-iced-latte life-iced-matcha life-croissant life-headphones
life-monstera life-camera nature-eucalyptus nature-sakura
nature-jellyfish nature-silk-bow nature-glass-moon nature-butterfly
topper-sleeping-cat topper-sleeping-shiba topper-cloud-moon vibe-battery-12
vibe-night-dnd vibe-vacation-plane`.split(/\s+/);
const base = id => id.replace(/^(coffee-\w+)-[nta]$/, '$1');

function client(saved = {}) {
  const original = JSON.stringify(saved);
  const context = vm.createContext({
    window: {addEventListener() {}}, document: {
      readyState: 'loading', baseURI: 'https://example.test/kalendars/',
      addEventListener() {}, documentElement: {classList: {contains() {return false;}}}
    }, URL, ResizeObserver: class {observe() {} unobserve() {}},
    MutationObserver: class {observe() {}}, setTimeout() {}, clearTimeout() {},
    localStorage: {getItem() {return original;}, setItem() {context.writes++;}}, writes: 0
  });
  vm.runInContext(emoji, context);
  vm.runInContext(catalogue, context);
  return context;
}

test('the picker offers all saved decorations and the 18 Studio additions exactly once', () => {
  const {items} = client().window.MinkaCardAddons;
  const actual = Array.from(items.filter(i => !i.hidden), i => i.id);
  assert.equal(studio.length, 18);
  assert.equal(retained.length, 33);
  assert.deepEqual(actual.sort(), [...retained.map(base), ...studio].sort());
  assert.equal(new Set(items.map(i => i.id)).size, items.length);
  for (const id of retained) assert.ok(items.some(i => i.id === id), id);
  for (const id of studio) assert.ok(items.some(i => i.id === id && i.group === id.split('-')[0]), id);
});

test('one and three slot records keep placement, count mode, effects and ordering without writes', () => {
  const config = id => ({id, scale: 1.2, side: 'left', x: 12, y: -7, fx: 'none', tune: '63', color: 'abcdef'});
  const saved = {LEGACY: config('object-david')};
  const ids = [...retained, ...studio];
  for (let i=0; i<ids.length; i+=3) saved['TEST '+i] = ids.slice(i, i+3).map(config);
  const context = client(saved);
  const addons = context.window.MinkaCardAddons;
  for (const [person, value] of Object.entries(saved)) {
    const expected = [].concat(value);
    assert.deepEqual(JSON.parse(JSON.stringify(addons.getList(person))), expected);
    assert.equal(addons.get(person).id, expected[0].id);
  }
  assert.equal(context.writes, 0);
});

test('each file is used, WebPs have alpha, accurate topper geometry and bounded transfer size', async () => {
  const addons = client().window.MinkaCardAddons;
  const files = addons.items.filter(i => !i.dynamic);
  const manifest = JSON.parse(await readFile(new URL('realistic-v1/manifest.json', root), 'utf8'));
  let total=0;
  for (const folder of ['realistic-v1','focus-v1','studio-v2']) {
    const dir = new URL(folder+'/', root);
    const entries = files.filter(i => i.src.includes('/'+folder+'/'));
    const disk = (await readdir(dir)).filter(f => /\.(svg|webp)$/.test(f)).sort();
    assert.deepEqual(disk, Array.from(entries, i => i.src.split('/').pop()).sort());
    let bytes=0;
    for (const item of entries) {
      const file = item.src.split('/').pop();
      assert.equal(new URL(addons.src(item.id)).pathname, '/kalendars/'+item.src);
      const data = await readFile(new URL(file, dir));
      bytes += data.length;
      if (file.endsWith('.svg')) continue;
      assert.equal(data.toString('ascii', 0, 4), 'RIFF', file);
      // The blue dither bust is lossless WebP (VP8L has a packed size/alpha field).
      const format = data.toString('ascii', 8, 16);
      const lossless = format === 'WEBPVP8L';
      const bits = data.readUInt32LE(21);
      if (lossless) assert.equal(data[20], 0x2f, file);
      else assert.equal(format, 'WEBPVP8X', file);
      assert.ok(lossless ? bits & (1<<28) : data[20]&0x10, file+' must retain alpha');
      const width = 1 + (lossless ? bits & 16383 : data.readUIntLE(24,3));
      const height = 1 + (lossless ? (bits >>> 14) & 16383 : data.readUIntLE(27,3));
      assert.ok(width>16 && width<=512 && height>16 && height<=512, file);
      assert.ok(data.length<100000, file);
      if (item.group==='topper') assert.equal(item.aspect, width+' / '+height);
      if (folder==='realistic-v1') {
        const entry = manifest.items.find(o => o.id===item.id);
        assert.deepEqual([entry.width,entry.height,entry.bytes],[width,height,data.length]);
      }
    }
    if (folder==='studio-v2') assert.ok(bytes<512*1024, 'Studio should stay below 512 KiB');
    if (folder==='realistic-v1') assert.equal(bytes, manifest.bytes);
    total+=bytes;
  }
  assert.ok(total<2*1024*1024);
});
