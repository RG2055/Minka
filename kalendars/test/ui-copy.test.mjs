import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('UI copy does not use a middle dot', () => {
  const root = new URL('../../', import.meta.url);
  const files = ['index.html', 'mobile.html', 'kalendars/index.html'];
  for (const dir of ['js/', 'kalendars/js/', 'kalendars/js/page/']) {
    for (const name of readdirSync(new URL(dir, root))) {
      if (name.endsWith('.js')) files.push(dir + name);
    }
  }
  const found = [];
  for (const file of files) {
    const lines = readFileSync(new URL(file, root), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
      if (/\u00b7|&(?:middot|#183|#x0*b7);|\\(?:u00b7|xb7)/i.test(line.replace('/^Pixel \\u00b7 /', ''))) {
        found.push(file + ':' + (i + 1));
      }
    });
  }
  assert.deepEqual(found, []);
});
