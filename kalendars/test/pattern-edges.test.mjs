import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const core = await readFile(new URL('../../js/dither-core.js', import.meta.url), 'utf8');
const source = core.slice(core.indexOf('  function mix('), core.indexOf('  function cmykArt('));

test('partial tiles paint the bottom-right pixel at editor and card scales', () => {
  const ctx = {
    beginPath() {}, stroke() {}, fill() {}, ellipse() {}, arc() {},
    fillRect(x, y, w, h) {
      if (x <= canvas.width - 1 && x + w >= canvas.width &&
          y <= canvas.height - 1 && y + h >= canvas.height) last = this.fillStyle;
    }
  };
  const canvas = { getContext: () => ctx };
  let last;
  const render = vm.runInNewContext(source + '\npatternArt', { doc: { createElement: () => canvas } });
  for (const mode of ['pointillism', 'bricks', 'pixelate']) {
    for (const scale of [1, 1.5, 3]) {
      last = null;
      render(new Uint8ClampedArray(139 * 137 * 4).fill(210), 139, 137, { mode, scale });
      assert.match(last, /^rgb\(/, mode + ' at ' + scale);
    }
  }
});
