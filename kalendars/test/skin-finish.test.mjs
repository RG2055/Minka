import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/page/minka-skins.js', import.meta.url), 'utf8');
const parts = ['EMO_RE','NAME_STYLE_RE','EZ_RE'].map(key =>
  source.split('\n').find(line => line.includes('var ' + key + ' = ')));
const scope = vm.createContext({window:{}});
vm.runInContext(parts.join('\n') + '\n' +
  source.slice(source.indexOf('  function hasAny('),source.indexOf('  function storeSkinLocal(')) +
  source.slice(source.indexOf('  function numStr('),source.indexOf('  function warnLocalOnly(')),scope);

test('finish and emoji style round trip independently of older appearance fields', () => {
  const legacy = 'emo:p0-1f98a;num:114,222,230;na:0.45;em:0;nf:E;bd:sea;sf:a;fa:-2,1234567';
  assert.equal(scope.packSkin(scope.unpackSkin(legacy)),legacy);
  for (const rim of '0gm') for (const name of '0ho') for (const soft of ['', 's']) {
    const code = rim + name + soft;
    const value = legacy + (code === '00' ? '' : ';u2:' + code);
    const skin = scope.unpackSkin(value);
    assert.equal(skin.u2 || '00',rim + name);
    assert.equal(!!skin.softEmoji,!!soft);
    assert.equal(scope.packSkin(skin),value);
  }
  assert.equal(scope.packSkin(scope.unpackSkin('u2:gh')),'u2:gh');
  assert.equal(scope.unpackSkin('u2:invalid'),null);
});

test('borderless can be selected and removed without changing other face options', async () => {
  await import('../js/card-face-model.js');
  const model = globalThis.MinkaCardFaceModel;
  const js = readFileSync(new URL('../js/card-faces.js', import.meta.url), 'utf8');
  const select = js.slice(js.indexOf('    var lastMetal ='), js.indexOf('    function syncMetal()'));
  const init = new Function('M','options','syncMetal',
    'var config = M.clean(options.get().face);' + select + '\nreturn selectMetal;');
  for (const id of model.faces) {
    const draft = {face:model.preset(id)};
    draft.face.metal = 4;
    draft.face.plates.month = 2;
    const before = model.pack(draft.face);
    const change = init(model, {get:()=>draft,change(face,kind,material){
      assert.equal(kind,'frame');
      draft.face = face;
      if (material) draft.u2 = material;
    }},()=>{});
    change(12);
    assert.equal(model.unpack(model.pack(draft.face)).metal,12);
    change(null,'go');
    assert.equal(draft.u2,'go');
    assert.equal(model.pack(draft.face),before);
  }
});

test('trying a set is independent of the last preview and preserves unrelated preferences', async () => {
  await import('../js/card-face-model.js');
  const model = globalThis.MinkaCardFaceModel;
  const galleryBase = {face:model.preset('stone'),sf:'a',fa:'-2,1234567',bed:'sea',bp:'2',bq:'0',ez:'1.2',es:'b'};
  const draft = {face:model.preset('classic'),tm:'d13'};
  draft.face.parts.month[3] = 0;
  draft.face.colors.month = '55ffee';
  const preset = {bg:{t:'img',id:'dither-lode'},face:model.preset('dither'),u2:'m0'};
  const build = vm.runInNewContext('('+source.slice(source.indexOf('    function bundleSkin('),source.indexOf('    // Each preset is a full clone'))+')',{galleryBase,draft});
  const skin=build(preset);
  assert.equal(skin.tm,undefined);
  assert.equal(skin.face.parts.month[3],galleryBase.face.parts.month[3]);
  assert.equal(skin.u2,'m0');
  for(const field of ['sf','fa','bed','bp','bq','ez','es'])assert.equal(skin[field],galleryBase[field]);
  skin.face.colors.month='ffddee';
  assert.notEqual(preset.face.colors.month,'ffddee');
  assert.notEqual(galleryBase.face.colors.month,'ffddee');
});

test('RG reads legacy centre emoji in the corner without rewriting saved skins', () => {
  const view = vm.createContext({window: {MINKA_APP:'rg'}});
  vm.runInContext(parts[0] + '\n' +
    source.slice(source.indexOf('  function emoFromCodes('), source.indexOf('  function emoPaint(')), view);
  const old = 'emo:b0-1f995;em:0.92';
  const skin = scope.unpackSkin(old);
  const legacy = view.centreEmoji(skin.id, null, false);
  assert.equal(legacy.layout, 'c');
  assert.equal(legacy.soft, true);
  assert.notEqual(legacy.key, view.centreEmoji('c0-1f995').key);
  assert.equal(view.emoSpec('p0-1f995').layout, 'p');
  assert.equal(scope.packSkin(skin), old);
  view.window.MINKA_APP = 'rad';
  assert.equal(view.centreEmoji(skin.id).layout, 'b');
});
