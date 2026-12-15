import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const calendar = await readFile(new URL('../js/calendar.js', import.meta.url), 'utf8');
const select = calendar.slice(calendar.indexOf('  function g_selectDayHeld('), calendar.indexOf('  function g_selectDay(date)'));

test('a second click can skip the previous transition without an unhandled ready rejection', async () => {
  const updated = [], completed = [], classes = new Set();
  classes.remove = classes.delete;
  classes.contains = classes.has;
  const state = {
    document: {
      documentElement: { classList: classes },
      getElementById() {}, querySelector() {},
      startViewTransition(update) {
        update();
        let abort, finish;
        return {
          ready: new Promise((_, reject) => { abort = reject; }),
          finished: new Promise(resolve => { finish = resolve; }),
          skipTransition() { abort(new DOMException('Transition was skipped', 'AbortError')); finish(); }
        };
      }
    },
    g_dayVT: null, g_dayKey: String, normalizeDateStr: String, DAY_HOLD_MS: 100,
    g_dayComplete: new Set(), g_dayPrepared: new Set(), setTimeout, clearTimeout,
    g_selectDay: date => updated.push(date), g_dayReady() {}, g_prepareAround() {},
    g_noteDayComplete: date => completed.push(date)
  };
  vm.runInNewContext(select, state);
  state.g_selectDayHeld('31.12.2026');
  state.g_selectDayHeld('01.01.2027');
  state.g_dayVT.skipTransition();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(updated, ['31.12.2026','01.01.2027']);
  assert.deepEqual(completed, ['01.01.2027']);
  assert.equal(classes.size, 0);
  assert.equal(state.g_dayVT, null);
});
