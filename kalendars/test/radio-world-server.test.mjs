import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { worldPage, playable } from '../../cloudflare/radio-proxy/src/world.js';

const reply = (headers, ok = true) => ({ ok, headers: { get: k => headers[k] ?? null }, body: { cancel: async () => {} } });
const row = (id, url, extra = {}) => ({ stationuuid: id, name: id, url_resolved: url, lastcheckok: 1, ...extra });

test('the server keeps only stations a page on rgapp.page may read as audio', async () => {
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
  const cache = { match: async req => req.url.endsWith(encodeURIComponent('https://s/d')) ? { text: async () => '0' } : undefined,
    put: async (req, res) => { stored[decodeURIComponent(req.url.split('/world-verdict2/')[1])] = await res.text(); } };
  const pending = [];
  const page = await worldPage(new URLSearchParams('countrycode=LV&offset=0'), { fetcher, cache, waitUntil: p => pending.push(p) });
  await Promise.all(pending);
  assert.deepEqual(page.rows.map(r => r.stationuuid), ['a']);
  assert.equal(page.hasNext, false); assert.equal(page.complete, true);
  assert.deepEqual(asked.sort(), ['https://s/a', 'https://s/b', 'https://s/e']);   // http, a remembered verdict and a station the directory calls broken are not asked
  assert.deepEqual(stored, { 'https://s/a': '1', 'https://s/b': '0', 'https://s/e': '0' });
});

test('a station that does not answer, or answers another origin only, is not playable', async () => {
  assert.equal(await playable('https://s/x', async () => { throw new Error('timeout'); }), null);   // no answer is not a verdict
  assert.equal(await playable('https://s/x', async () => reply({ 'access-control-allow-origin': 'https://else.example', 'content-type': 'audio/aac' })), false);
  assert.equal(await playable('https://s/x', async () => reply({ 'access-control-allow-origin': 'https://rgapp.page', 'content-type': 'application/vnd.apple.mpegurl' })), true);
  assert.equal(await playable('https://s/x', async () => reply({ 'access-control-allow-origin': '*', 'content-type': 'audio/mpeg' }, false)), false);
});

test('at most six stations are tried at a time, and a slow one is left for later instead of being called dead', async () => {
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
  assert.equal(page.rows.length, 19); assert.equal(page.complete, false);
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
