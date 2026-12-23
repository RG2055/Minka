import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
const section = (source, start, end) => {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `Missing section: ${start}`);
  return source.slice(a, b);
};
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
const tick = () => new Promise(resolve => setImmediate(resolve));

test('radio ignores old-station metadata and coalesces same-station polls', async () => {
  const source = read('js/radio.js'), requests = [], painted = [], waits = [];
  const c = vm.createContext({
    radioVisualsInactive: () => false, audio: { paused: false }, MK_LOW_SPEC: false,
    npTimer: null, npLastKey: '', npGeneration: 0, npInFlight: null, npMetadataController:null, npStationLogo:'', AbortController, window:{}, stationLogoUrl:()=> 'station-logo',
    deriveRRPrefix: s => s.prefix,
    setNowUI: (...args) => painted.push(args), setInterval: () => 1, clearInterval() {},
    npBlankTimer: 0, airTimer: 0, setTimeout: (fn, ms) => waits.push([fn, ms]), clearTimeout() {},
    fetchNowForStation: st => { const d = deferred(); requests.push({ st, ...d }); return d.promise; }
  });
  vm.runInContext(section(source, 'async function updateNowPlaying(', '\nfunction toggleMenu('), c);
  c.startNowPlaying({ prefix: 'old' });
  await c.updateNowPlaying({ prefix: 'old' });
  assert.equal(requests.length, 1);
  const shown = painted.length;
  assert.equal(c.startNowPlaying({ prefix: 'new' }), true);
  assert.equal(painted.length, shown, 'the last song stays while the new station is asked for its own');
  assert.equal(waits.at(-1)[1], 900);
  waits.at(-1)[0]();
  assert.deepEqual(painted.at(-1), ['', '', ''], 'with no answer in time the station stands alone');
  requests[1].resolve({ artist: 'New', title: 'Track' });
  await tick();
  requests[0].resolve({ artist: 'Old', title: 'Track' });
  await tick();
  assert.equal(painted.at(-1)[0], 'New');
  c.startNowPlaying({ prefix: 'another' });
  c.startNowPlaying({ prefix: '' });
  requests[2].resolve({ artist: 'Obsolete' });
  await tick();
  assert.equal(painted.at(-1)[0], '', 'unknown metadata leaves a blank line');
  c.startNowPlaying({ prefix: 'same' });
  requests[3].resolve({ artist: 'Same', title: 'Song', cover: 'cover' });
  await tick();
  const count = painted.length;
  const repeat = c.updateNowPlaying({ prefix: 'same' });
  requests[4].resolve({ artist: 'Same', title: 'Song', cover: 'cover' });
  await repeat;
  assert.equal(painted.length, count, 'unchanged metadata does not refit text or dispatch artwork events');
});

// Bolus is one module for desktop and phone (js/bolus.js).
for (const path of ['js/bolus.js']) {
  test(`${path}: unchanged bolus polls share a request and perform no writes or repaint`, async () => {
    const source = read(path), reply = deferred();
    let calls = 0, saves = 0, paints = 0;
    const c = vm.createContext({
      window: {}, Date, AbortController, setTimeout, clearTimeout, ROOMS: [{ id: 'ge' }],
      _state: { ge: { changedAt: 123 } }, _history: { ge: [{ ts: 123, name: 'Worker' }] },
      _lastLocalWriteAt: {}, _lastLocalHistWriteAt: {},
      _remoteOverwriteAllowed: () => true, _remoteHistOverwriteAllowed: () => true,
      _syncMediaFromHistory: () => false, _save: () => saves++, _saveHistory: () => saves++,
      _mkToast() {}, fetch: () => { calls++; return reply.promise; }
    });
    vm.runInContext("var BOLUS_API='https://local.test';function _bolusHeaders(){return {authorization:'Bearer t'};}function _bolusPost(b){return fetch(BOLUS_API,{method:'POST',headers:_bolusHeaders(true),body:JSON.stringify(b)});}", c);
    vm.runInContext(section(source, 'var _pullPromise = null;', 'function _scheduleSync('), c);
    const first = c._kvPull(() => paints++), second = c._kvPull(() => paints++);
    reply.resolve({ ok: true, json: async () => ({ ge: { history: [{ ts: 123, name: 'Worker' }] } }) });
    await Promise.all([first, second]);
    // The first read after a page load repaints once so the history leaves its
    // loading state; it must still not write unchanged data back to storage.
    const firstPullRepaints = source.includes('var _everPulled');
    assert.deepEqual({ calls, saves, paints }, { calls: 1, saves: 0, paints: firstPullRepaints ? 2 : 0 });
    const paintsAfterFirst = paints, again = deferred();
    c.fetch = () => { calls++; return again.promise; };
    const unchanged = c._kvPull(() => paints++);
    again.resolve({ ok: true, json: async () => ({ ge: { history: [{ ts: 123, name: 'Worker' }] } }) });
    await unchanged;
    assert.deepEqual({ saves, paints }, { saves: 0, paints: paintsAfterFirst }, 'a later unchanged poll neither writes nor repaints');
    const pending = deferred();
    c.fetch = () => pending.promise;
    const oldRead = c._kvPull(() => paints++);
    c._invalidateBolus();
    c._state.ge.changedAt = 456;
    pending.resolve({ ok: true, json: async () => ({ ge: { history: [{ ts: 999 }] } }) });
    await oldRead;
    assert.equal(c._state.ge.changedAt, 456);
    assert.equal(saves, 0);
    c.fetch = async () => ({ ok: true, json: async () => ({ ge: { history: [] } }) });
    await c._kvPull(() => paints++);
    assert.equal(c._state.ge.changedAt, null, 'remote deletion can move the clock backward');
    assert.equal(c._history.ge.length, 0);
    assert.equal(paints, paintsAfterFirst + 1);
  });

  test(`${path}: bolus save reports rejected responses as errors`, async () => {
    const source = read(path), messages = [];
    const c = vm.createContext({
      _state: { ge: { changedAt: 123 } }, _names: { ge: 'Worker' },
      _history: { ge: [] }, _bcSync() {}, _pendingThanks: null,
      _prettyFirst: () => '', _mkToast: (text, kind) => messages.push(kind),
      fetch: async () => ({ ok: true, json: async () => ({ ok: false }) })
    });
    vm.runInContext("var BOLUS_API='https://local.test';function _bolusHeaders(){return {authorization:'Bearer t'};}function _bolusPost(b){return fetch(BOLUS_API,{method:'POST',headers:_bolusHeaders(true),body:JSON.stringify(b)});}", c);
    vm.runInContext(section(source, 'function _kvPush(', '// Edit/delete'), c);
    c._kvPush('ge');
    await tick();
    assert.deepEqual(messages, ['error']);
  });
}

test('bolus default never synthesizes a future time from an older day', () => {
  const now = new Date(2026, 8, 8, 9, 0).getTime();
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const c = vm.createContext({ Date: Clock, _pick: { ge: null }, _state: { ge: { changedAt: new Date(2026, 8, 6, 17).getTime() } } });
  vm.runInContext(section(read('js/bolus.js'), 'function _shiftStart()', 'function _save()'), c);
  const selected = new Date(c._pickTs('ge'));
  assert.equal(selected.getDate(), 7);
  assert.equal(selected.getHours(), 17);
  assert.ok(selected.getTime() <= now);
});

test('calendar scheduled sizing uses container width instead of the rAF timestamp', () => {
  const callbacks = [], observers = [];
  const cards = Array.from({ length: 10 }, () => ({ style: {}, querySelector: () => null }));
  const grid = { dataset: {}, style: {}, clientHeight: 0, querySelectorAll: () => cards, querySelector: () => null };
  // the roster written by RG Engine announces itself with rg:patched
  const container = { clientWidth: 600, clientHeight: 0, classList: { contains: () => true }, querySelectorAll: () => [grid], addEventListener: (type, fn) => { if (type === 'rg:patched') observers.push(fn); } };
  const c = vm.createContext({
    window: {}, document: { getElementById: () => container },
    requestAnimationFrame: fn => callbacks.push(fn), applyStaffAccents() {},
    ResizeObserver: class { observe() {} },
    MutationObserver: class { constructor(fn) { observers.push(fn); } observe() {} }
  });
  vm.runInContext(section(read('kalendars/js/calendar_extras_v4.js'), '  function autoSizeCards(', '  /* ── 4.'), c);
  c.startCardObserver();
  delete grid.dataset.mkSizeSignature;
  observers[0]();
  callbacks[0](1000000);
  assert.equal(grid.style.gridTemplateColumns, 'repeat(4, minmax(0, 1fr))');
});

test('birthday reads recover after a failed request and cache successful results', async () => {
  let calls = 0, paints = 0;
  const c = vm.createContext({
    AbortController, setTimeout, clearTimeout, window: { MinkaApi: { apiFetch: async () => {
      calls++;
      return calls === 1 ? { ok: false } : { ok: true, json: async () => ({ birthdays: [{ d: '09.09', name: 'Test Worker' }] }) };
    } } }, BIRTHDAYS: [], _bdayLoadPromise: null, _bdayLoaded: false,
    setBirthdays(list) { c.BIRTHDAYS = list; c._bdayLoaded = true; }, refreshBirthdaysUi: () => paints++
  });
  vm.runInContext(section(read('kalendars/js/monthcal.js'), '  function loadBirthdays()', '  function birthdayMap()'), c);
  await c.loadBirthdays(); assert.equal(c._bdayLoaded, false);
  await c.loadBirthdays(); assert.equal(c.BIRTHDAYS.length, 1);
  await c.loadBirthdays(); assert.equal(calls, 2); assert.equal(paints, 1);
});

test('month overview preserves fractional shift hours', () => {
  const c = vm.createContext({});
  vm.runInContext(section(read('kalendars/js/monthcal.js'), '  function hoursOf(', '  const dayWorkers ='), c);
  assert.equal(c.hoursOf({ shift: '7,5h' }), 7.5);
  assert.equal(c.hoursOf({ shift: '12.5h' }), 12.5);
});

test('month resize cancels both queued animation stages', () => {
  const frames = new Map(); let id = 0, fits = 0;
  const c = vm.createContext({
    _fitRaf: 0, fitAll: () => fits++, isOpen: () => true,
    requestAnimationFrame: fn => { frames.set(++id, fn); return id; },
    cancelAnimationFrame: key => frames.delete(key)
  });
  vm.runInContext(section(read('kalendars/js/monthcal.js'), '  function scheduleFit()', '  function render('), c);
  const step = () => { const [key, fn] = frames.entries().next().value; frames.delete(key); fn(); };
  c.scheduleFit(); step(); c.scheduleFit();
  assert.equal(frames.size, 1);
  step(); step(); assert.equal(fits, 1); assert.equal(frames.size, 0);
});

test('emoji polling sleeps when hidden, coalesces reads, and preserves newer local edits', async () => {
  const source = read('kalendars/js/emoji.js');
  let calls = 0, paints = 0, writes = 0;
  let reply = deferred();
  const c = vm.createContext({
    document: { hidden: true }, _data: { Worker: '🐱' }, GIST_ID: '', LOCAL_KEY: 'emoji',
    hasApiAuth: () => true, sanitizeEmojiMap: x => x,
    refreshAllCards: () => paints++, localStorage: { setItem: () => writes++, removeItem() {} },
    AbortController, clearTimeout() {}, setTimeout() {}, window: { MinkaApi: { apiFetch: () => { calls++; return reply.promise; } } }
  });
  vm.runInContext(section(source, '  var emojiReadPending', '  function loadLocal()'), c);
  await c.loadFromGist(); assert.equal(calls, 0);
  c.document.hidden = false;
  const pending = c.loadFromGist(); await c.loadFromGist(); assert.equal(calls, 1);
  reply.resolve({ ok: true, json: async () => ({ Worker: '🐱' }) }); await pending;
  assert.deepEqual({ writes, paints }, { writes: 0, paints: 0 });
  reply = deferred(); const stale = c.loadFromGist();
  c._data.Worker = '🦊';
  const save = c.saveToGist('Worker');
  reply.resolve({ ok: true, json: async () => ({ Worker: '🐱' }) });
  await Promise.all([stale, save]);
  assert.equal(c._data.Worker, '🦊');
});

test('Apps Script returns both Date cells and text cells in bolus history', () => {
  const when = new Date(2026, 8, 7, 12, 30);
  const sheet = { getLastRow: () => 3, getLastColumn: () => 8,
    getDataRange: () => ({ getValues: () => [[], ['GE kabinets', when, 'One'], ['PHILIPS kabinets', '07.09.2026 12:30', 'Two']] }) };
  const c = vm.createContext({ Date,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ setMimeType: () => JSON.parse(text) }) }
  });
  vm.runInContext(read('google_apps_script/minka_cloud.gs'), c);
  const result = c.doGet({ parameter: {} });
  assert.equal(result.ge.changedAt, when.getTime());
  assert.equal(result.philips.changedAt, when.getTime());
});

for (const path of ['cloudflare/minka-api/src/index.js', 'cloudflare/coffee-api/src/index.js']) {
  test(`${path}: oversized streaming JSON is cancelled before reading its remaining body`, async () => {
    const c = vm.createContext({ TextDecoder });
    const source = read(path), start = source.indexOf('async function readJson(');
    vm.runInContext(source.slice(start, source.indexOf('\n}', start) + 2), c);
    let reads = 0, cancelled = false, released = false;
    const request = { headers: new Headers(), body: { getReader: () => ({
      read: async () => { reads++; return { done: false, value: new Uint8Array(6) }; },
      cancel: async () => { cancelled = true; }, releaseLock: () => { released = true; }
    }) } };
    assert.equal(await c.readJson(request, 10), null);
    assert.equal(reads, 2); assert.ok(cancelled); assert.ok(released);
    const encoded = new TextEncoder().encode('{"name":"ā"}');
    let offset = 0;
    request.body.getReader = () => ({ read: async () => offset < encoded.length
      ? { done: false, value: encoded.slice(offset, ++offset) } : { done: true }, releaseLock() {} });
    assert.equal((await c.readJson(request)).name, 'ā');
  });
}

const api = (await import(new URL('cloudflare/minka-api/src/index.js', root))).default;
// A minimal D1 stand-in for the emoji_store statements the worker runs.
function emojiD1(rows = new Map()) {
  const queries = [];
  return { rows, queries, prepare(sql) {
    queries.push(sql.replace(/\s+/g, ' ').trim());
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async all() { return { results: [...rows].map(([worker, emoji]) => ({ worker, emoji })) }; },
      async first() { return rows.has(args[0]) ? { emoji: rows.get(args[0]) } : null; },
      async run() { if (/^DELETE/.test(sql.trim())) rows.delete(args[0]); else rows.set(args[0], args[1]); return {}; }
    };
  } };
}
test('emoji API reads every emoji with one D1 query and never lists KV', async () => {
  const db = emojiD1(new Map([['Worker One', '🐱'], ['Worker Two', '🦊'], ['bad<name', '🐱']]));
  const kv = { async list() { throw new Error('KV list must not run'); }, async get() { throw new Error('KV get must not run'); } };
  const response = await api.fetch(new Request('https://local.test/api/emoji', { headers: { authorization: 'Bearer test' } }), { APP_PASSWORD: 'test', DB: db, MINKA_EMOJI: kv }, {});
  assert.deepEqual(await response.json(), { 'Worker One': '🐱', 'Worker Two': '🦊' });
  assert.deepEqual(db.queries, ['SELECT worker, emoji FROM emoji_store']);
});

test('login fails closed when the password binding is absent or empty', async () => {
  for (const [env, body] of [[{}, {}], [{ APP_PASSWORD: '' }, { password: '' }]]) {
    const result = await api.fetch(new Request('https://local.test/api/login', { method: 'POST', body: JSON.stringify(body) }), env, {});
    assert.equal(result.status, 401);
  }
});

test('coffee totals accept names colliding with Object.prototype', async () => {
  const coffee = (await import(new URL('cloudflare/coffee-api/src/index.js', root))).default;
  const env = { COFFEE_DB: { prepare(sql) { return {
    bind() { return this; }, async all() { return { results: sql.includes('coffee_counts')
      ? [{ worker: '__proto__', total: 2 }, { worker: 'constructor', total: 1 }]
      : [{ worker: '__proto__', source: 'philips', total: 2, spend_cents: 100 }, { worker: 'constructor', source: 'philips', total: 1, spend_cents: 50 }] }; }
  }; } } };
  const result = await coffee.fetch(new Request('https://local.test/api/coffee?totals=1'), env);
  const body = await result.json();
  assert.equal(body.totals.__proto__, 2);
  assert.equal(body.details.constructor.sources.philips, 1);
});

test('radio metadata timer stops when covered or paused, restarts once and excludes recordings', () => {
  let hidden = false;
  const timers = new Map(), c = vm.createContext({
    radioVisualsInactive: () => hidden, audio: {paused:false}, MK_LOW_SPEC:false,
    npTimer:null, npLastKey:'', npGeneration:0, npInFlight:null, npMetadataController:null, npStationLogo:'',
    AbortController, window:{}, stationLogoUrl:()=>'', deriveRRPrefix:s=>s.prefix, setNowUI(){}, npBlankTimer:0, airTimer:0, setTimeout:()=>0, clearTimeout(){},
    setInterval(fn,ms){timers.set(fn,ms);return fn;}, clearInterval(fn){timers.delete(fn);},fetchNowForStation:async()=>null
  });
  vm.runInContext(section(read('js/radio.js'), 'async function updateNowPlaying(', '\nfunction toggleMenu('), c);
  c.startNowPlaying({prefix:'record'});
  for(let i=0;i<100;i++){
    hidden=true; c.syncMetadataPolling(); assert.equal(timers.size,0);
    hidden=false; c.syncMetadataPolling(); c.syncMetadataPolling();
    assert.deepEqual([...timers.values()],[8000]);
  }
  c.audio.paused=true; c.syncMetadataPolling(); assert.equal(timers.size,0);
  c.audio.paused=false; c.startNowPlaying({gta:true}); assert.equal(timers.size,0);
});
