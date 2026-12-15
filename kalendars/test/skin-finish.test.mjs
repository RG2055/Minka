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
