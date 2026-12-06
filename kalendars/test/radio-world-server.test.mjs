import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { worldPage, playable } from '../../cloudflare/radio-proxy/src/world.js';

const reply = (headers, ok = true) => ({ ok, headers: { get: k => headers[k] ?? null }, body: { cancel: async () => {} } });
const row = (id, url, extra = {}) => ({ stationuuid: id, name: id, url_resolved: url, lastcheckok: 1, ...extra });

test('the server answers at once: known dead stations are left out, unknown ones stay and are checked after the answer', async () => {
  const asked = [], stored = {};
  const rows = [row('a', 'https://s/a'), row('b', 'https://s/b'), row('c', 'http://s/c'), row('d', 'https://s/d'), row('e', 'https://s/e'), row('f', 'https://s/f', { lastcheckok: 0 })];
  const fetcher = async (url, init) => {
    if (url.includes('radio-browser.info')) return { ok: true, json: async () => rows };
    asked.push(url); assert.equal(init.headers.origin, 'https://rgapp.page');
    if (url.endsWith('/a')) return reply({ 'access-control-allow-origin': '*', 'content-type': 'audio/mpeg' });
    if (url.endsWith('/b')) return reply({ 'content-type': 'audio/mpeg' });                                   // no CORS: silent in the player
    if (url.endsWith('/e')) return reply({ 'access-control-allow-origin': '*', 'content-type': 'text/html' }); // a web page, not a stream
    throw new Error('unexpected ' + url);
  };
  const cache = { match: async req => { const k = decodeURIComponent(req.url.split('/world-verdict2/')[1]); return k === 'https://s/d' ? { text: async () => '0' } : stored[k] ? { text: async () => stored[k] } : undefined; },
    put: async (req, res) => { stored[decodeURIComponent(req.url.split('/world-verdict2/')[1])] = await res.text(); } };
  const pending = [];
  const first = await worldPage(new URLSearchParams('countrycode=LV&offset=0'), { fetcher, cache, waitUntil: p => pending.push(p) });
  assert.deepEqual(first.rows.map(r => r.stationuuid), ['a', 'b', 'e'], 'nobody waits: only d, already known dead, is left out');
  assert.deepEqual(stored, {}, 'the answer did not wait for any verdict'); assert.equal(first.complete, false);
  await Promise.all(pending);
  assert.deepEqual(asked.sort(), ['https://s/a', 'https://s/b', 'https://s/e']);   // http, a remembered verdict and a station the directory calls broken are not asked
  assert.deepEqual(stored, { 'https://s/a': '1', 'https://s/b': '0', 'https://s/e': '0' });
  const second = await worldPage(new URLSearchParams('countrycode=LV&offset=0'), { fetcher, cache, waitUntil: p => pending.push(p) });
  assert.deepEqual(second.rows.map(r => r.stationuuid), ['a'], 'the next reader gets the clean page');
  assert.equal(second.complete, true); assert.equal(asked.length, 3);
});

test('a region is read out of the directory: only its countries, a full page, and where the next page starts', async () => {
  // the directory: 4500 rows, every 10th from Latvia or Estonia, the rest from the USA
  const all = Array.from({ length: 4500 }, (_, i) => row('s' + i, 'https://s/' + i, { countrycode: i % 10 ? 'US' : i % 20 ? 'EE' : 'LV' }));
  const asked = [];
  const fetcher = async url => {
    const q = new URL(url).searchParams, at = Number(q.get('offset'));
    asked.push(at); assert.equal(q.get('limit'), '2000'); assert.equal(q.get('tag'), 'jazz'); assert.equal(q.get('countries'), null);
    return { ok: true, json: async () => all.slice(at, at + 2000) };
  };
  const cache = { match: async () => ({ text: async () => '1' }), put: async () => {} };
  const ask = offset => worldPage(new URLSearchParams('tag=jazz&countries=LV,EE&offset=' + offset), { fetcher, cache, waitUntil: () => {} });
  const first = await ask(0);
  assert.equal(first.rows.length, 60); assert.ok(first.rows.every(r => r.countrycode !== 'US'));
  assert.deepEqual(asked, [0], 'a common region fills from one read');
  assert.equal(first.next, 591); assert.equal(first.hasNext, true);
  const second = await ask(first.next);
  assert.equal(second.rows[0].stationuuid, 's600', 'the next page goes on where the first stopped');
  const last = await ask(4000);   // 50 of the region left: three more reads go out, the directory ends
  assert.equal(last.rows.length, 50); assert.equal(last.hasNext, false);
  const bad = await worldPage(new URLSearchParams('countries=LV;DROP&offset=0'), { fetcher: async url => { assert.equal(new URL(url).searchParams.get('limit'), '60'); return { ok: true, json: async () => [] }; }, cache, waitUntil: () => {} });
  assert.equal(bad.next, undefined, 'a malformed list is not a region');
});

test('a station that does not answer, or answers another origin only, is not playable', async () => {
  assert.equal(await playable('https://s/x', async () => { throw new Error('timeout'); }), null);   // no answer is not a verdict
  assert.equal(await playable('https://s/x', async () => reply({ 'access-control-allow-origin': 'https://else.example', 'content-type': 'audio/aac' })), false);
  assert.equal(await playable('https://s/x', async () => reply({ 'access-control-allow-origin': 'https://rgapp.page', 'content-type': 'application/vnd.apple.mpegurl' })), true);
  assert.equal(await playable('https://s/x', async () => reply({ 'access-control-allow-origin': '*', 'content-type': 'audio/mpeg' }, false)), false);
});

test('at most six stations are tried at a time, and a slow one is not called dead', async () => {
  const rows = Array.from({ length: 20 }, (_, i) => row('s' + i, 'https://s/' + i));
  let open = 0, peak = 0; const stored = {};
  const fetcher = async url => {
    if (url.includes('radio-browser.info')) return { ok: true, json: async () => rows };
    open++; peak = Math.max(peak, open); await new Promise(r => setTimeout(r, 5)); open--;
    if (url.endsWith('/7')) throw new Error('aborted');
    return reply({ 'access-control-allow-origin': '*', 'content-type': 'audio/mpeg' });
  };
  const cache = { match: async () => undefined, put: async (req, res) => { stored[decodeURIComponent(req.url.split('/world-verdict2/')[1])] = [await res.text(), res.headers.get('cache-control')]; } };
  const pending = [];
  const page = await worldPage(new URLSearchParams('offset=0'), { fetcher, cache, waitUntil: p => pending.push(p) });
  await Promise.all(pending);
  assert.ok(peak <= 6, 'peak ' + peak);
  assert.equal(page.rows.length, 20);
  assert.deepEqual(stored['https://s/7'], ['?', 'public, max-age=3600']);
  assert.deepEqual(stored['https://s/1'], ['1', 'public, max-age=259200']);
});

test('the list asks RG\'s server for a page and nothing is tried in the browser; without that server the directory answers', async () => {
  const catalog = fs.readFileSync(new URL('../../js/radio-catalog.js', import.meta.url), 'utf8');
  const radio = fs.readFileSync(new URL('../../js/radio.js', import.meta.url), 'utf8');
  assert.doesNotMatch(radio, /checkWorldPage/);
  const one = { stationuuid: '00000000-0000-4000-8000-000000000001', name: 'A', url_resolved: 'https://radio.example/a.mp3', lastcheckok: 1, countrycode: 'GB' };
  const run = async serverUp => {
    const urls = [], window = {};
    vm.runInNewContext(catalog, { window, URL, URLSearchParams, AbortController, Intl, Date, setTimeout, clearTimeout, fetch: async url => {
      urls.push(String(url));
      if (String(url).startsWith('https://radio.rgapp.page/world/search')) return serverUp ? { ok: true, json: async () => ({ rows: [one], hasNext: true }) } : { ok: false, json: async () => ({}) };
      return { ok: true, json: async () => [one] };
    } });
    return { r: await window.rgRadioCatalog.search({ country: 'GB' }), urls };
  };
  const up = await run(true);
  assert.equal(up.r.items.length, 1); assert.equal(up.r.hasNext, true);
  assert.deepEqual(up.urls, ['https://radio.rgapp.page/world/search?offset=0&countrycode=GB']);
  const down = await run(false);
  assert.equal(down.r.items.length, 1); assert.equal(down.r.hasNext, false);
  assert.equal(down.urls.length, 2); assert.match(down.urls[1], /radio-browser\.info\/json\/stations\/search\?.*hidebroken=true/);
});

// ── the tops (cloudflare/radio-proxy/src/tops.js) ──
import { buildTops, refreshTops, nameKey, TOPS } from '../../cloudflare/radio-proxy/src/tops.js';
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const st = (n, name, extra = {}) => ({ stationuuid: uuid(n), name, url_resolved: 'https://s/' + n, lastcheckok: 1, countrycode: 'DE', tags: 'pop', clickcount: 1000 - n, votes: 500, bitrate: 192, ...extra });
const topsFetcher = (rowsFor, bad = new Set()) => async url => {
  if (url.includes('radio-browser.info')) return { ok: true, json: async () => rowsFor(new URL(url).searchParams) };
  return bad.has(url) ? reply({ 'content-type': 'audio/mpeg' }) : reply({ 'access-control-allow-origin': '*', 'content-type': 'audio/mpeg' });
};

test('a top is the directory\'s order, without repeats of a name, a broadcaster\'s many channels, talk, or what cannot play', async () => {
  const rows = [st(1, 'Radio One'), st(2, 'Radio One (128k)'), st(3, 'News 24', { tags: 'news,talk' }), st(4, 'Silent FM'), st(5, 'REY - a'), st(6, 'REY - b'), st(7, 'REY - c'), st(8, 'Jazz Two'), st(9, 'Plain http', { url_resolved: 'http://s/9' })];
  const out = await buildTops({ fetcher: topsFetcher(() => rows, new Set(['https://s/4'])), verdicts: {}, now: 1e12 });
  const names = id => out.tops.find(t => t.id === id).items.map(i => out.stations[i][1]);
  assert.deepEqual(names('hot'), ['Radio One', 'REY - a', 'REY - b', 'Jazz Two']);
  assert.deepEqual(names('rising'), ['REY - c'], 'what is rising is not what is at the top already, by name');
  assert.ok(names('c:DE').includes('News 24'), 'a country\'s own top keeps its talk radio');
  assert.equal(out.stations.length, 6, 'a station is stored once, however many tops hold it');
  assert.equal(out.v, 1); assert.equal(out.complete, true);
  assert.deepEqual(out.stations[0].slice(0, 4), [uuid(1), 'Radio One', 'DE', 'https://s/1']);
});

test('names that differ only by bitrate or codec are one station', () => {
  assert.equal(nameKey('Radio X (128k)'), nameKey('Radio X')); assert.equal(nameKey('Radio X - AAC+'), nameKey('radio x'));
  assert.notEqual(nameKey('Radio X'), nameKey('Radio Y'));
});

test('the cron does nothing while the tops are fresh, asks no station twice, and keeps the last good tops', async () => {
  const kv = new Map(), env = { RADIO: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
  let streams = 0, directory = 0;
  const fetcher = async url => { if (url.includes('radio-browser.info')) { directory++; return { ok: true, json: async () => [st(1, 'Radio One'), st(2, 'Radio Two')] }; } streams++; return reply({ 'access-control-allow-origin': '*', 'content-type': 'audio/mpeg' }); };
  const first = await refreshTops(env, fetcher, 1e12);
  assert.equal(streams, 2); assert.equal(directory, TOPS.length); assert.ok(first.tops.length);
  await refreshTops(env, fetcher, 1e12 + 3600e3);
  assert.equal(directory, TOPS.length, 'an hour later the tops are fresh: nothing is asked');
  await refreshTops(env, fetcher, 1e12 + 13 * 3600e3);
  assert.equal(directory, 2 * TOPS.length); assert.equal(streams, 2, 'verdicts are remembered');
  const down = await refreshTops(env, async () => { throw new Error('down'); }, 1e12 + 40 * 3600e3);
  assert.deepEqual(down.tops, JSON.parse(kv.get('tops')).tops); assert.ok(down.tops.length, 'the directory away: the last good tops stay');
});

test('the page unpacks the tops, keeps the last copy, and "Mums varētu patikt" comes from what RG plays', async () => {
  const catalog = fs.readFileSync(new URL('../../js/radio-catalog.js', import.meta.url), 'utf8');
  const data = { v: 1, at: 5, stations: [[uuid(1), 'Radio One', 'DE', 'https://s/1', '', 'pop,dance', 192, 'MP3', 0], [uuid(2), 'Jazz Two', 'FR', 'https://s/2', '', 'jazz', 128, 'AAC', 0], [uuid(3), 'Pop Three', 'GB', 'https://s/3', '', 'pop', 128, 'MP3', 0], [uuid(4), 'Dance Four', 'NL', 'https://s/4', '', 'dance', 128, 'MP3', 0], [uuid(5), 'Pop Five', 'SE', 'https://s/5', '', 'pop', 128, 'MP3', 0], [uuid(6), 'Pop Six', 'FI', 'https://s/6', '', 'pop', 128, 'MP3', 0]], tops: [{ id: 'hot', items: [0, 1, 2, 3, 4, 5, 9] }, { id: 'empty', items: [] }] };
  const kept = {}, window = {};
  vm.runInNewContext(catalog, { window, URL, URLSearchParams, AbortController, Intl, Date, setTimeout, clearTimeout, localStorage: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, fetch: async () => ({ ok: true, json: async () => data }) });
  assert.equal(window.rgRadioCatalog.cachedTops(), null);
  const tops = await window.rgRadioCatalog.tops();
  assert.equal(tops.tops.length, 1); assert.equal(tops.tops[0].items.length, 6); assert.equal(tops.tops[0].items[0].catalogKey, 'rb:' + uuid(1)); assert.equal(tops.tops[0].items[0].tags, 'pop,dance');
  assert.equal(window.rgRadioCatalog.cachedTops().tops[0].items.length, 6, 'the copy for the next visit');
  const radio = fs.readFileSync(new URL('../../js/radio.js', import.meta.url), 'utf8');
  const fn = radio.slice(radio.indexOf('function topsForUs() {'), radio.indexOf('function worldTopsHTML(items) {'));
  const c = vm.createContext({ worldTops: tops, popularNames: ['radio one'], normalizeStationText: v => String(v).toLowerCase() });
  vm.runInContext(fn, c);
  const us = c.topsForUs();
  assert.deepEqual([...us.why], ['pop', 'dance']);
  assert.deepEqual([...us.items].map(s => s.title), ['Pop Three', 'Dance Four', 'Pop Five', 'Pop Six'], 'the genres of what RG plays, less what RG already plays');
  c.popularNames = []; assert.equal(c.topsForUs(), null);
});
