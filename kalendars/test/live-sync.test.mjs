import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
import { readCalendarPage } from './calendar-page-source.mjs';

const html = readCalendarPage();
const faceModel = await readFile(new URL('../js/card-face-model.js', import.meta.url), 'utf8');
const materials = await readFile(new URL('../js/card-materials.js', import.meta.url), 'utf8');
const calendar = await readFile(new URL('../js/calendar.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const clone = value => JSON.parse(JSON.stringify(value));
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
function environment() {
  const timers = new Map();
  let sequence = 0;
  const listeners = {};
  const document = {
    hidden: false, readyState: 'complete',
    addEventListener(name, fn) { (listeners[name] ||= []).push(fn); },
    dispatchEvent(event) { (listeners[event.type] || []).forEach(fn => fn(event)); },
    querySelectorAll() { return []; }
  };
  const context = vm.createContext({
    document, console, URL,
    setTimeout(fn, delay) { const id = ++sequence; timers.set(id, { fn, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    setInterval() {},
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options?.detail; } }
  });
  context.window = context;
  context.addEventListener = document.addEventListener;
  return {
    context, document, timers,
    runTimer(delay) {
      const entry = [...timers].find(([, task]) => task.delay === delay);
      assert.ok(entry, `Expected a ${delay}ms timer`);
      timers.delete(entry[0]);
      entry[1].fn();
    }
  };
}

function coffeeClient() {
  const env = environment();
  const c = env.context;
  let day = '06.09.2026';
  let counts = {}, details = {}, calls = 0, paints = 0;
  let reply = { ok: true, date: day, counts: {}, details: {} };
  c.getCoffeeDayKey = () => day;
  c.getCoffeePersonKey = name => name.trim().toLowerCase();
  c.getCoffeeStore = () => counts;
  c.saveCoffeeStore = value => { counts = value; };
  c.getCoffeeDetailStore = () => details;
  c.saveCoffeeDetailStore = value => { details = value; };
  c.normalizeCoffeeDetail = value => value;
  c.cleanCoffeeSource = value => value;
  c.updateCoffeeRow = () => {};
  c.coffeeApiFetch = () => { calls++; return Promise.resolve({ ok: true, json: () => clone(reply) }); };
  c.__activeDateStr = day;
  c.moodStatsCache = {};
  c.paintMoodCoffee = force => { assert.equal(force, true); paints++; };
  vm.runInContext(calendar.slice(calendar.indexOf('    function applyCoffeeCounts('), calendar.indexOf('    function formatCoffeeEuro(')), c);
  const start = html.indexOf('  var moodCoffeeWatch = 0;');
  vm.runInContext(html.slice(start, html.indexOf('  mount();\n  paintCounts();', start)), c);
  return Object.assign(env, {
    reply(value) { reply = value; },
    select(value) { day = value; c.__activeDateStr = value; },
    snapshot() { return { counts: clone(counts), details: clone(details), calls, paints }; }
  });
}

test('coffee polling and new roster renders share caches and one storage listener', async () => {
  const env = environment();
  const c = env.context;
  const store = new Map();
  let reads = 0, storageListeners = 0;
  c.localStorage = {
    getItem(key) { reads++; return store.get(key) || null; },
    setItem(key, value) { store.set(key, value); }
  };
  c.addEventListener = (name, fn) => {
    if (name === 'storage') storageListeners++;
    env.document.addEventListener(name, fn);
  };
  c.activeDateStr = '06.09.2026';
  c.fetch = () => Promise.resolve({ ok: true, json: () => ({
    ok: true, date: c.activeDateStr, counts: { ANNA: 2 },
    details: { ANNA: { sources: { philips: 2 } } }
  }) });
  const sharedStart = calendar.indexOf('  let coffeeStoreCache = null;');
  vm.runInContext(calendar.slice(sharedStart, calendar.indexOf('  function g_updateList()', sharedStart)), c);
  const core = calendar.slice(calendar.indexOf("    const coffeeStoreKey ="), calendar.indexOf('    function formatCoffeeEuro('));
  const readerStart = calendar.indexOf('    window.__minkaGetCoffeeDetailsForNames =');
  const reader = calendar.slice(readerStart, calendar.indexOf('    window.__minkaGetCoffeeTotalForNames =', readerStart));
  vm.runInContext('function renderCoffee() {' + core + reader +
    '; return { pollCoffeeDay, getCoffeeStore, getCoffeeDetailStore }; }', c);
  const firstRender = c.renderCoffee();
  firstRender.getCoffeeStore();
  firstRender.getCoffeeDetailStore();
  for (let i = 0; i < 10; i++) {
    c.renderCoffee();
    assert.equal(c.__minkaGetCoffeeDetailsForNames(['ANNA']).anna.count, 0);
  }
  const initialReads = reads;
  assert.equal(storageListeners, 1, 'day switches must not accumulate storage listeners');
  firstRender.pollCoffeeDay();
  await tick();
  assert.equal(c.__minkaGetCoffeeDetailsForNames(['ANNA']).anna.count, 2,
    'the latest mood reader must see the original polling callback’s update');
  assert.equal(c.__minkaGetCoffeeDetailsForNames(['ANNA']).anna.sources[0].count, 2);
  assert.equal(reads, initialReads, 'sharing updates must not reparse local history');
  store.set('minkaCoffeeCountsV1', JSON.stringify({ [c.activeDateStr]: { anna: 3 } }));
  env.document.dispatchEvent({ type: 'storage', key: 'minkaCoffeeCountsV1' });
  env.runTimer(0);
  assert.equal(c.__minkaGetCoffeeDetailsForNames(['ANNA']).anna.count, 3);
});

test('remote coffee snapshots notify mood without any visible worker-card mutation', async () => {
  const client = coffeeClient();
  client.reply({ ok: true, date: '06.09.2026', counts: { ANNA: 1 }, details: { ANNA: { sources: { philips: 1 } } } });
  client.context.pollCoffeeDay();
  await tick();
  client.runTimer(120);
  assert.equal(client.snapshot().counts['06.09.2026'].anna, 1);
  assert.equal(client.snapshot().paints, 1);
  // Identical totals, changed source: the orbit still needs fresh data.
  client.reply({ ok: true, date: '06.09.2026', counts: { ANNA: 1 }, details: { ANNA: { sources: { narvesen: 1 } } } });
  client.context.pollCoffeeDay();
  await tick();
  client.runTimer(120);
  assert.equal(client.snapshot().paints, 2);
  client.context.pollCoffeeDay();
  await tick();
  assert.equal(client.timers.size, 0, 'unchanged server data must not repaint mood');
});

test('coffee refreshes coalesce and wait while the document is hidden', async () => {
  const client = coffeeClient();
  for (let i = 0; i < 5; i++) client.context.notifyCoffeeChanged();
  assert.equal(client.timers.size, 1);
  client.runTimer(120);
  client.document.hidden = true;
  client.context.pollCoffeeDay();
  client.context.notifyCoffeeChanged();
  assert.equal(client.snapshot().calls, 0);
  assert.equal(client.timers.size, 0);
  client.document.hidden = false;
  client.document.dispatchEvent({ type: 'visibilitychange' });
  client.runTimer(120);
  assert.equal(client.snapshot().paints, 2);
});

test('coffee cannot overlap fetches or paint a response for an inactive day', async () => {
  const client = coffeeClient();
  const pending = deferred();
  let calls = 0;
  client.context.coffeeApiFetch = () => { calls++; return pending.promise; };
  client.context.pollCoffeeDay();
  client.context.pollCoffeeDay();
  assert.equal(calls, 1);
  client.select('07.09.2026');
  pending.resolve({ ok: true, json: () => ({ ok: true, date: '06.09.2026', counts: { ANNA: 2 } }) });
  await tick();
  assert.equal(client.timers.size, 0);
  assert.equal(client.snapshot().counts['06.09.2026'].anna, 2);
});

test('late coffee save acknowledgements stay on the day that was edited', async () => {
  const client = coffeeClient();
  const pending = deferred();
  client.context.coffeeApiFetch = () => pending.promise;
  client.context.postCoffeeDelta('ANNA', 1, null, { source: 'philips' });
  client.select('07.09.2026');
  pending.resolve({ ok: true, json: () => ({ ok: true, date: '06.09.2026', worker: 'ANNA', count: 3 }) });
  await tick();
  assert.equal(client.snapshot().counts['06.09.2026'].anna, 3);
  assert.equal(client.snapshot().counts['07.09.2026'], undefined);
  assert.equal(client.timers.size, 0);
});

function skinClient(initialSkins) {
  const env = environment();
  const c = env.context;
  const store = new Map();
  if (initialSkins) store.set('mkWorkerSkinsV1', JSON.stringify(initialSkins));
  let writes = 0, calls = 0, addonWrites = 0, addons = {};
  const painted = [];
  let reply = {};
  c.localStorage = {
    getItem: key => store.get(key) || null,
    setItem(key, value) { writes++; store.set(key, value); }
  };
  c.MinkaCardAddons = {
    get: name => addons[name] || null,
    getAll: () => addons,
    replaceFromCloud(value) { addonWrites++; addons = clone(value); }
  };
  c.MinkaApi = {
    getToken: () => true,
    apiFetch(path, options) {
      calls++;
      if (options?.method === 'POST') return Promise.resolve({ ok: true });
      // Freshness comes from the API's own no-store reply; a request-side
      // no-store would make Chrome repeat the CORS preflight on every poll.
      assert.equal(options?.cache, undefined);
      return Promise.resolve({ ok: true, json: () => clone(reply) });
    }
  };
  vm.runInContext(faceModel,c);
  vm.runInContext(materials,c);
  const start = html.indexOf('(function MinkaSkins() {');
  const end = html.indexOf('\n})();', start);
  vm.runInContext(html.slice(start, end) + '\nwindow.skinTest = { cloudPull, setSkin, storeSkinLocal, loadAll };\n})();', c);
  c.mkApplySkinToEl = (card, skin) => painted.push({ name: card.getAttribute('data-worker'), skin: skin ? clone(skin) : null });
  env.document.querySelectorAll = () => ['ANNA', 'BERTA'].map(name => ({ getAttribute: () => name }));
  return Object.assign(env, {
    reply(value) { reply = value; },
    snapshot() { return { writes, calls, addonWrites, painted: clone(painted), skins: clone(c.skinTest.loadAll()) }; }
  });
}

test('patching or clearing a skin paints each matching card and bed once and coalesces the redraw', () => {
  const client = skinClient();
  const c = client.context;
  let redraws = 0;
  c.mkRedrawDay = () => { redraws++; };
  const card = name => ({ getAttribute: () => name, closest: () => true });
  const roster = [card('ANNA'), card('BERTA')], bed = card('ANNA');
  client.document.querySelectorAll = selector => selector.includes('#nsPanel') ? [...roster, bed] : roster;
  const seen = [];
  c.mkApplySkinToEl = (el, skin) => seen.push([el, skin?.txt ?? null]);
  c.mkPatchWorkerSkin('ANNA', { txt: '200,220,240' });
  c.mkPatchWorkerSkin('ANNA', { txt: null });
  assert.deepEqual(seen, [
    [roster[0], '200,220,240'], [bed, '200,220,240'],
    [roster[0], null], [bed, null]
  ]);
  client.runTimer(200);
  assert.equal(redraws, 1);
  assert.ok(![...client.timers.values()].some(t => t.delay === 200));
});

test('saved skins are available before the first cached roster, without a network request', () => {
  const start = html.indexOf('(function MinkaSkins() {');
  const end = html.indexOf('\n})();', start);
  const calendarScript = html.indexOf('<script src="js/calendar.js?');
  assert.ok(start >= 0 && end < calendarScript, 'skin initialization must precede the first calendar render');
  const client = skinClient({ ANNA: { t: 'img', id: '23' } });
  assert.deepEqual(clone(client.context.mkGetWorkerSkin('anna')), { t: 'img', id: '23' });
  assert.equal(client.snapshot().calls, 0, 'cached appearance must not wait for the API');
  assert.equal(client.snapshot().writes, 0, 'reading cached appearance must not rewrite storage');
});

test('skin polling updates changed people and clears deleted skins; unchanged polls do no DOM/storage work', async () => {
  const client = skinClient();
  client.reply({ ANNA: 'img:1;av:1', BERTA: 'img:2;av:1' });
  await client.context.skinTest.cloudPull(0);
  assert.equal(client.snapshot().painted.length, 2);
  const first = client.snapshot();
  await client.context.skinTest.cloudPull(0);
  assert.equal(client.snapshot().writes, first.writes);
  assert.equal(client.snapshot().painted.length, first.painted.length);
  assert.equal(client.snapshot().addonWrites, 0);
  client.reply({ ANNA: 'img:3;av:1', BERTA: 'av:1' });
  await client.context.skinTest.cloudPull(0);
  assert.deepEqual(client.snapshot().painted.slice(2), [
    { name: 'ANNA', skin: { t: 'img', id: '3' } }, { name: 'BERTA', skin: null }
  ]);
  assert.equal([...client.timers.values()].filter(t => t.delay === 30000).length, 1);
});

test('skin polling stops while hidden and resumes once on visibility, without overlapping requests', async () => {
  const client = skinClient();
  client.document.hidden = true;
  client.document.dispatchEvent({ type: 'visibilitychange' });
  await client.context.skinTest.cloudPull(0);
  assert.equal(client.snapshot().calls, 0);
  assert.equal(client.timers.size, 0);
  client.document.hidden = false;
  const pending = deferred();
  let calls = 0;
  client.context.MinkaApi.apiFetch = () => { calls++; return pending.promise; };
  client.document.dispatchEvent({ type: 'visibilitychange' });
  client.runTimer(100);
  client.context.skinTest.cloudPull(0);
  assert.equal(calls, 1);
  pending.resolve({ ok: true, json: () => ({}) });
  await tick();
  assert.equal([...client.timers.values()].filter(t => t.delay === 30000).length, 1);
});

test('a stale skin GET cannot overwrite a newer local edit, including clearing a skin', async () => {
  for (const next of [{ t: 'img', id: 'new' }, null]) {
    const client = skinClient();
    client.context.skinTest.storeSkinLocal('ANNA', { t: 'img', id: 'old' });
    const pending = deferred();
    client.context.MinkaApi.apiFetch = () => pending.promise;
    const pull = client.context.skinTest.cloudPull(0);
    client.context.skinTest.storeSkinLocal('ANNA', next);
    pending.resolve({ ok: true, json: () => ({ ANNA: 'img:old;av:1' }) });
    await pull;
    assert.deepEqual(client.snapshot().skins.ANNA || null, next);
  }
});

test('queued and in-flight local skin writes pause reads', async () => {
  const client = skinClient();
  client.context.skinTest.setSkin('ANNA', { t: 'img', id: 'new' }, true);
  await client.context.skinTest.cloudPull(0);
  assert.equal(client.snapshot().calls, 0);
  const pending = deferred();
  let calls = 0;
  client.context.MinkaApi.apiFetch = () => { calls++; return pending.promise; };
  client.runTimer(300);
  await client.context.skinTest.cloudPull(0);
  assert.equal(calls, 1, 'only the pending POST should exist');
  pending.resolve({ ok: true });
  await tick();
});

test('live appearance autosaves stay quiet while failures remain visible', async () => {
  const client=skinClient(),notices=[];
  client.context._mkToast=(message,type)=>notices.push({message,type});
  for(const rgb of ['10,20,30','20,30,40','30,40,50']){
    client.context.skinTest.setSkin('ANNA',{t:'hue',rgb},true);
    client.runTimer(300);await tick();
  }
  assert.equal(client.snapshot().calls,3);
  assert.equal(notices.length,0);
  client.context.MinkaApi.apiFetch=()=>Promise.resolve({ok:false});
  client.context.skinTest.setSkin('ANNA',{t:'hue',rgb:'40,50,60'},true);
  client.runTimer(300);await tick();
  assert.equal(notices.length,1);assert.equal(notices[0].type,'error');
});

test('only the latest explicit appearance save reports success', async () => {
  const client=skinClient(),notices=[],first=deferred(),last=deferred();
  client.context._mkToast=(message,type)=>notices.push({message,type});
  let count=0;client.context.MinkaApi.apiFetch=()=>count++?last.promise:first.promise;
  client.context.skinTest.setSkin('ANNA',{t:'img',id:'23'});
  client.context.skinTest.setSkin('ANNA',{t:'img',id:'28'});
  last.resolve({ok:true});await tick();
  first.resolve({ok:true});await tick();
  assert.equal(notices.length,1);assert.equal(notices[0].type,'ok');
});

test('a save also rewrites the same person kept under another spelling, so a removed decoration cannot come back', async () => {
  const client=skinClient(),posts=[];
  client.reply({ ANNA: 'img:1;av:1', anna: 'img:1;av:1' });
  await client.context.skinTest.cloudPull(0);
  client.context.MinkaApi.apiFetch=(path,options)=>{posts.push(options.json);return Promise.resolve({ok:true});};
  client.context.skinTest.setSkin('ANNA',{t:'img',id:'2'});
  await tick();await tick();
  assert.deepEqual(posts.map(p=>p.worker),['ANNA','anna']);
  assert.equal(posts[0].skin,posts[1].skin);
});

test('initial coffee load joins an active cross-device refresh for the same day', async () => {
  const client = coffeeClient();
  const pending = deferred();
  let calls = 0;
  client.context.coffeeApiFetch = () => { calls++; return pending.promise; };
  client.context.pollCoffeeDay();
  client.context.syncCoffeeDay();
  assert.equal(calls, 1);
  pending.resolve({ ok: false });
  await tick();
  client.context.syncCoffeeDay();
  assert.equal(calls, 2);
});

test('visible intervals stop hidden and resume exactly once', () => {
  const {context,document} = environment();
  const active = new Set();
  context.setInterval = fn => { active.add(fn); return fn; };
  context.clearInterval = id => active.delete(id);
  vm.runInContext(calendar.slice(calendar.indexOf('  function visibleInterval('), calendar.indexOf('  let pollVisibleCoffee;')), context);
  let calls = 0;
  context.visibleInterval(() => calls++,12000);
  for (let i=0;i<100;i++) {
    document.hidden = true;
    document.dispatchEvent({type:'visibilitychange'});
    assert.equal(active.size,0);
    document.hidden = false;
    document.dispatchEvent({type:'visibilitychange'});
    document.dispatchEvent({type:'visibilitychange'});
    assert.equal(active.size,1);
  }
  assert.equal(calls,101);
});

test('skin readers share one snapshot and invalidate only for relevant external changes', () => {
  const client = skinClient(), c = client.context;
  let reads = 0, raw = '{}';
  c.localStorage.getItem = key => { if (key === 'mkWorkerSkinsV1') { reads++; return raw; } return null; };
  const emit = key => client.document.dispatchEvent({type:'storage', key});
  emit(null);
  for (let i=0;i<100;i++) c.mkGetWorkerSkin('ANNA');
  emit('other'); c.mkGetWorkerSkin('ANNA');
  assert.equal(reads,1);
  raw = JSON.stringify({ANNA:{txt:'10,20,30'}});
  emit('mkWorkerSkinsV1');
  assert.equal(c.mkGetWorkerSkin('ANNA').txt,'10,20,30');
  assert.equal(reads,2);
  raw = '{}'; emit(null);
  assert.equal(c.mkGetWorkerSkin('ANNA'),null);
});

test('skin validation skips unchanged JSON and invalidates after local edits', async () => {
  const client = skinClient(), c = client.context, paths = [];
  c.MinkaApi.apiFetch = async path => {
    paths.push(path);
    if (paths.length === 2) return { ok:true, status:204, json(){ assert.fail('unexpected body'); } };
    return { ok:true, headers:{ get:()=>'v1' }, json:()=>({ANNA:'img:1;av:1'}) };
  };
  await c.skinTest.cloudPull(0);
  await c.skinTest.cloudPull(0);
  c.skinTest.storeSkinLocal('ANNA',null);
  await c.skinTest.cloudPull(0);
  assert.deepEqual(paths,['/api/skins?rev=','/api/skins?rev=v1','/api/skins?rev=']);
  assert.ok(client.snapshot().skins.ANNA);
});

test('coffee timestamps survive storage failure, unchanged revision, new render and undo', async () => {
  const env = environment(), c = env.context, store = new Map();
  let stampReads = 0, rev = 'one', drink = 1;
  c.activeDateStr = '15.12.2026';
  const at = Date.now() - 98 * 60000;
  c.localStorage = {
    getItem(key) { if (key === 'minkaCoffeeTimesV1') stampReads++; return store.get(key) || null; },
    setItem(key, value) {
      if (key === 'minkaCoffeeTimesV1') throw new Error('quota');
      store.set(key,value);
    }
  };
  c.fetch = async url => new URL(url).searchParams.get('rev') === rev ? {ok:true,status:204} :
    {ok:true,status:200,json:async()=>({ok:true,date:c.activeDateStr,rev,counts:{TEST:drink},
      details:{TEST:{sources:{narvesen:drink}}},times:{TEST:drink ? [['narvesen',at]] : []}})};
  const shared = calendar.indexOf('  let coffeeStoreCache = null;');
  vm.runInContext(calendar.slice(shared,calendar.indexOf('  function g_updateList()',shared)),c);
  const core = calendar.slice(calendar.indexOf('    const coffeeStoreKey ='), calendar.indexOf('    function formatCoffeeEuro('));
  const now = calendar.slice(calendar.indexOf('    function caffeineNowOf('),calendar.indexOf('    window.__minkaCaffeineNow ='));
  vm.runInContext('function renderCoffee(){' + core + now +
    ';return {pollCoffeeDay,read:()=>caffeineNowOf(coffeeTimedDrinks("TEST").drinks,' + (at+98*60000) + ')}}',c);
  const first = c.renderCoffee();
  first.pollCoffeeDay(); await tick();
  assert.equal(first.read()?.mg,66);
  const next = c.renderCoffee();
  next.pollCoffeeDay(); await tick();
  assert.equal(next.read()?.src,'narvesen');
  assert.equal(stampReads,1);
  rev = 'two'; drink = 0;
  next.pollCoffeeDay(); await tick();
  assert.equal(first.read(),null);
  store.set('minkaCoffeeTimesV1',JSON.stringify({[c.activeDateStr]:{test:[['narvesen',at]]}}));
  env.document.dispatchEvent({type:'storage',key:'minkaCoffeeTimesV1'});
  env.runTimer(0);
  assert.equal(next.read(),null);
  assert.equal(stampReads,2);
});
