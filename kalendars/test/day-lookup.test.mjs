import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import '../js/store-build.js';

const source = readFileSync(new URL('../js/calendar.js', import.meta.url), 'utf8');
const read = (a,b) => source.slice(source.indexOf(a), source.indexOf(b,source.indexOf(a)));
const calendar = {};
const lookup = new Function('window', 'parseMonthYearKey', [
  'let activeMonth;',
  read('  const normShift =', '  // The roster store pipeline'),
  read('  function normalizeDateStr(', '  /* A day switch'),
  read('  function knownCarryovers()', '  function formatRemainingHHMMSS('),
  read('  const monthHours = new WeakMap()', '  const NIGHT_SPLIT_STORE_KEY'),
  read('  function formatRemainingHHMMSS(', '  // The workshop needs'),
  'return (store,date,month) => { activeMonth=month; return getWorkersForDateWithDate(store,date); };'
].join('\n'))(calendar,globalThis.MinkaStoreBuild.parseMonthYearKey);

test('the owning month wins, and callers cannot mutate the next result', () => {
  const date='01.01.2027';
  const day=name=>({date,workers:[{name,shift:'12'}]});
  const old={'DECEMBRIS 2026':[day('old')]};
  const store={...old,'JANVĀRIS 2027':[day('new'),day('duplicate')]};
  lookup(store,date)[0].name='changed';
  const names=s=>lookup(s,date).map(w=>w.name);
  assert.deepEqual(names(store),['new']);
  assert.deepEqual(names(old),['old']);
  assert.deepEqual(names({...store,'JANVĀRIS 2027':[]}),['old']);
  assert.deepEqual(names({...store,'JANVĀRIS 2027':[{date,workers:[]}]}),[]);
});

test('continuation-only dates still use the active sheet first after revisiting', () => {
  const date='01.01.2027';
  const day=startTime=>({date,workers:[{name:'A',shift:'8',startTime}]});
  const store={one:[day('08:00')],two:[day('09:00')]};
  for (const month of ['two','one','two']) {
    assert.equal(lookup(store,date,month)[0].startTime,month==='one'?'08:00':'09:00');
  }
});

test('the month grid reads its own sheet, including repeated and empty dates, for either role', () => {
  const date = '01.01.2027';
  const day = name => ({ date, workers: [{ name }] });
  for (const role of ['rg', 'rd']) {
    const source = { old: [day(role)], current: [day('first'), day('second')], empty: [{date, workers: []}] };
    for (const month of ['current', 'old', 'empty', 'absent']) {
      assert.deepEqual(calendar.minkaSheetWorkers(month, date, source),
        source[month]?.find(d => d.date === date)?.workers || []);
    }
    assert.equal(calendar.minkaSheetWorkers('old', date, { old: [day('changed')] })[0].name, 'changed');
  }
});
