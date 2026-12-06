import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const js = fs.readFileSync(new URL('../js/store-build.js', import.meta.url), 'utf8');
const at = js.indexOf('  function fixDayShiftEnd(w) {');
const fixDayShiftEnd = new Function(js.slice(at, js.indexOf('\n  }\n', at) + 4) + 'return fixDayShiftEnd;')();
const end = w => (fixDayShiftEnd(w), w.endTime);

test('a short day shift with the sheet placeholder end gets start + hours', () => {
  assert.equal(end({ shift: '8', startTime: '08:00', endTime: '20:00', type: 'DIENA' }), '16:00');
  assert.equal(end({ shift: '4', startTime: '08:00', endTime: '20:00' }), '12:00');
  assert.equal(end({ shift: '7,5', startTime: '08:00', endTime: '20:00' }), '15:30');
});

test('real ends, nights and split duties stay as written', () => {
  assert.equal(end({ shift: '12', startTime: '08:00', endTime: '20:00' }), '20:00');
  assert.equal(end({ shift: '8', startTime: '09:00', endTime: '17:00' }), '17:00');
  assert.equal(end({ shift: '12', startTime: '20:00', endTime: '08:00', type: 'NAKTS' }), '08:00');
  assert.equal(end({ shift: '8', startTime: '08:00', endTime: '20:00', __minkaDutyEndTime: '20:00' }), '20:00');
  assert.equal(end({ shift: '24', startTime: '08:00', endTime: '08:00', type: 'DIENNAKTS' }), '08:00');
});
