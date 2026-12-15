import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('night images release handlers, reuse recent URLs and retry failed loads', async () => {
  const src = await readFile(new URL('../js/nightsplit.js', import.meta.url), 'utf8');
  const fragment = src.slice(src.indexOf('var _bedImages='), src.indexOf('// Each linen zone'));
  const pending = [];
  class Image {
    set src(url) { pending.push(this); }
    decode() { return Promise.resolve(); }
  }
  const { bedImage, _bedImages } = vm.runInNewContext(fragment + ';({bedImage,_bedImages})', { Image });
  const first = bedImage('skin-0');
  assert.equal(first, bedImage('skin-0'));
  for (let i = 1; i < 64; i++) bedImage('skin-' + i);
  assert.equal(first, bedImage('skin-0'));
  const next = bedImage('skin-64');
  assert.equal(_bedImages.size, 64);
  assert.equal(_bedImages.has('skin-1'), false);
  assert.equal(first, bedImage('skin-0'));
  for (const im of pending) im.onload();
  assert.equal(await first, pending[0]);
  assert.equal(await next, pending[64]);
  assert.ok(pending.every(im => im.onload === null && im.onerror === null));
  const failed = bedImage('retry');
  pending.at(-1).onerror();
  await assert.rejects(failed, /image/);
  const retry = bedImage('retry');
  pending.at(-1).onload();
  assert.equal(await retry, pending.at(-1));
});
