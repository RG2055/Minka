import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../js/calendar.js', import.meta.url), 'utf8');
const slice = (a,b) => {
  const start = src.indexOf(a), end = src.indexOf(b,start);
  assert(start >= 0 && end > start);
  return src.slice(start,end);
};
const {monthHoursFor,buildSideScheduleIndex} = new Function('window', [
  slice('  const normShift =', '  function g_findDay('),
  slice('  function normalizeDateStr(', '  /* A day switch'),
  slice('  function knownCarryovers()', '  function formatRemainingHHMMSS('),
  slice('  const monthHours = new WeakMap()', '  const NIGHT_SPLIT_STORE_KEY'),
  slice('  function sideDateNumber(', '  /* What the cards'),
  'return {monthHoursFor,buildSideScheduleIndex}'
].join('\n'))({});

test('month results preserve rounding, roles, duplicate shifts and missing-month fallback', () => {
  const a = {jan:[null,{workers:[null,{name:' A ',shift:'7,5'},{name:'A',shift:'3.4'},{name:'B',shift:'A'}]}],feb:[{workers:[{name:'A',shift:'12h'}]}]};
  const b = {jan:[{workers:[{name:'A',shift:'24'}]}]};
  for (const [source,month,name,result] of [
    [a,'jan','A',11],[a,'jan',' B ',0],[b,'jan','A',24],[a,'feb','A',12],
    [a,'other',' A',23],[a,'jan','',0],[{...a,...b},'jan','A',24]
  ]) assert.equal(monthHoursFor(source,month,name),result);
});

test('next duty expires precisely at its start and responds to clock rewind, date and store changes', () => {
  const date='24.09.2026', tomorrow='25.09.2026';
  const w=(startTime,extra={})=>({name:'A',shift:'8',startTime,...extra});
  const store={sept:[{date,workers:[w('08:00'),w('10:00',{__minkaCarryover:true}),w('11:00',{shift:'N'}),w('12:00'),w('12:00')]},{date:tomorrow,workers:[w('08:00')]}]};
  const get=(h,source=store,ds=date)=>buildSideScheduleIndex(source,ds,new Date(2026,8,24,h));
  const first=get(9);
  assert.equal(first.get('A').next.worker.startTime,'12:00');
  assert.equal(get(11),first);
  assert.equal(get(12).get('A').next.date,tomorrow);
  assert.equal(get(7).get('A').next.worker.startTime,'08:00');
  assert.equal(get(9,store,tomorrow).get('A').next.date,tomorrow);
  assert.equal(get(9,{sept:[{date,workers:[w('14:00')]}]}).get('A').next.worker.startTime,'14:00');
});
