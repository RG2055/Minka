import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = f => readFile(new URL('../../' + f, import.meta.url), 'utf8');

// The module build has the calendar in the shell's document. There a shell rule such as `[style*=x] g` makes every inline
// style change on a card restyle each g inside it, though the rule itself can match nothing in the calendar.
test('no shell rule reaches from an inline style down to its descendants', async () => {
  const css = [...(await read('index.html')).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = [...css.matchAll(/([^{}]+)\{/g)].flatMap(m => m[1].split(',')).map(s => s.trim()).filter(s => /\[style[^\]]*\][^\s>+~]*\s*[\s>+~]\s*[^\s]/.test(s));
  assert.deepEqual(bad, []);
});

// Layout containment on the calendar's host makes Chromium style everything inside a size container twice.
test('the calendar host is no layout root of its own', async () => {
  const host = (await read('scripts/calendar/build.mjs')).match(/#rgSchedule\{container:[^}]*\}/)[0];
  assert.match(host, /contain:paint;/);
  assert.doesNotMatch(host, /strict|layout|content/);
});
