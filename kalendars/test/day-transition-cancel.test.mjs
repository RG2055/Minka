import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const calendar = await readFile(new URL('../js/calendar.js', import.meta.url), 'utf8');
const select = calendar.slice(calendar.indexOf('  function g_selectDayHeld('), calendar.indexOf('  function g_selectDay(date)'));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function page(prepare) {
  const updated = [], completed = [], classes = new Set();
  classes.contains = classes.has;
  const state = {
    document: { documentElement: { classList: classes }, getElementById() {}, querySelector() {},
      startViewTransition() { throw new Error('no page snapshot for a day switch'); } },
    g_dayToken: 0, g_dayKey: String, normalizeDateStr: String, DAY_HOLD_MS: 20,
    g_dayComplete: new Set(), g_dayPrepared: new Set(['02.01.2027']), setTimeout,
    g_prepareDay: prepare, g_selectDay: date => { state.g_dayToken++; updated.push(date); }, g_dayFxNow() {},
    g_prepareAround() {}, g_noteDayComplete: date => completed.push(date)
  };
  vm.runInNewContext(select, state);
  return { state, updated, completed };
}

test('only the last of two quick picks is shown, once its pictures are ready', async () => {
  const { state, updated, completed } = page(() => Promise.resolve());
  state.g_selectDayHeld('31.12.2026');
  state.g_selectDayHeld('01.01.2027');
  await wait(5);
  assert.deepEqual(updated, ['01.01.2027']);
  assert.deepEqual(completed, ['01.01.2027']);
});

test('a prepared day is shown at once and cancels a waiting one; a stuck picture waits no longer than the limit', async () => {
  const { state, updated } = page(() => new Promise(() => {}));
  state.g_selectDayHeld('31.12.2026');
  state.g_selectDayHeld('02.01.2027');
  assert.deepEqual(updated, ['02.01.2027']);
  await wait(40);
  assert.deepEqual(updated, ['02.01.2027']);
  state.g_selectDayHeld('31.12.2026');
  await wait(40);
  assert.deepEqual(updated, ['02.01.2027', '31.12.2026']);
});
