import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { collectNews, parseRss, parseWp } from '../../cloudflare/minka-api/src/news.js';

const rss = url => `<rss><item><title>Veselības ziņas</title><link>https://www.lsm.lv/raksts/a</link><enclosure url="${url}"/></item></rss>`;
const full = 'https://static.lsm.lv/media/2026/12/large/1/abc.jpg';
const thumb = full.replace('/large/', '/thumbnail/');

test('RSS keeps only LSM thumbnails, missing photos and failed sources do not drop articles', async () => {
  assert.equal(parseRss(rss(full))[0].image, thumb);
  assert.equal(parseRss(rss(full.replace('.lv/', '.lv.example/')))[0].image, '');
  const result = await collectNews(async url => {
    if (url.includes('aslimnica.lv')) throw Error('offline');
    return new Response(rss(''));
  });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].title, 'Veselības ziņas');
  assert.match(result.status.aslimnica, /offline/);
});

test('hospital thumbnails require a small published rendition on the correct host', () => {
  const img = 'https://aslimnica.lv/wp-content/uploads/2026/12/photo-150x150.webp';
  const picture = (source_url, width) => parseWp([{
    _embedded: { 'wp:featuredmedia': [{media_details:{sizes:{thumbnail:{source_url,width,height:150}}}}] }
  }])[0].image;
  assert.equal(picture(img, 150), img);
  assert.equal(picture(img, 1000), '');
  assert.equal(picture(img.replace('aslimnica.lv', 'example.com'), 150), '');
});

const script = readFileSync(new URL('../js/page/assistant-feed.js', import.meta.url), 'utf8');
const items = [{text:'Ziņas: Pirmā ziņa'}, {text:'Veselība: Otrā ziņa'}];
function browser(age = 10000) {
  const timers = new Map(), window = new EventTarget(), document = new EventTarget();
  let time = 0, writes = 0, html;
  const classes = new Set();
  const track = Object.assign(new EventTarget(), {
    querySelector:()=>null, classList:{add:key=>classes.add(key), remove:key=>classes.delete(key)}
  });
  Object.defineProperty(track, 'innerHTML', {set(v){ html = v; writes++; }});
  document.getElementById = id => id === 'mkTickerTrack' ? track : null;
  document.documentElement = {classList:{contains:key=>key==='mk-hx'}};
  document.readyState = 'loading';
  const saved = JSON.stringify({savedAt:Date.now()-age,items});
  vm.runInNewContext(script, {
    document, window, URL,
    localStorage:{getItem:key=>key==='minka_lsm_news_v2' ? saved : null},
    performance:{now:()=>time},
    setInterval(fn, ms){ timers.set(fn, ms); return fn; },
    setTimeout(fn, ms){ timers.set(fn, ms); return fn; },
    clearTimeout(fn){ timers.delete(fn); },
    MutationObserver:class {observe(){}}
  });
  window.dispatchEvent(new Event('load'));
  const delay = () => [...timers].find(([fn])=>fn.name==='refreshNews')?.[1];
  return {window, track, timers, delay, classes, writes:()=>writes, html:()=>html, advance:ms=>time+=ms,
    hide(hidden){ document.hidden = hidden; document.dispatchEvent(new Event('visibilitychange')); }};
}

test('fresh feeds wait for expiry, stale and future timestamps refresh promptly', () => {
  const fresh = browser();
  assert.ok(fresh.delay() > 585000 && fresh.delay() <= 590000);
  fresh.hide(true);
  assert.equal(fresh.delay(), undefined);
  fresh.hide(false);
  assert.ok(fresh.delay() > 585000);
  assert.equal(browser(610000).delay(), 600);
  assert.equal(browser(-60000).delay(), 600);
});

test('pausing retains time, duplicate feed updates leave markup and rotation intact', () => {
  const b = browser();
  const scheduled = ms => [...b.timers].find(([,delay]) => delay === ms)?.[0];
  assert.ok(scheduled(18000));
  b.advance(5000);
  b.track.dispatchEvent(new Event('mouseenter'));
  assert.equal(scheduled(18000), undefined);
  b.hide(true);
  b.track.dispatchEvent(new Event('mouseleave'));
  assert.equal(scheduled(13000), undefined);
  b.hide(false);
  const rotate = scheduled(13000);
  assert.ok(rotate);
  b.window.mkTickerFeed(items);
  assert.equal(b.writes(), 1);
  assert.equal(scheduled(13000), rotate);
  assert.match(b.html(), /Pirmā ziņa/);
  b.timers.delete(rotate);
  rotate();
  assert.ok(b.classes.has('is-changing'));
  const fade = scheduled(320);
  b.timers.delete(fade);
  fade();
  assert.ok(!b.classes.has('is-changing'));
  assert.match(b.html(), /Otrā ziņa/);
  assert.doesNotMatch(b.html(), /<img/);
  assert.ok(scheduled(18000));
});

test('hiding the page mid-fade leaves the current headline visible and cancels rotation', () => {
  const b = browser();
  const scheduled = ms => [...b.timers].find(([,delay]) => delay === ms)?.[0];
  const rotate = scheduled(18000);
  b.timers.delete(rotate);
  rotate();
  b.hide(true);
  assert.equal(scheduled(320), undefined);
  assert.equal(scheduled(18000), undefined);
  assert.ok(!b.classes.has('is-changing'));
  assert.match(b.html(), /Pirmā ziņa/);
  b.hide(false);
  assert.ok(scheduled(18000));
});

test('only the current approved thumbnail is loaded and data saving disables images', () => {
  const b = browser();
  const show = image => b.window.mkTickerFeed([{...items[0], image}]);
  show(thumb);
  assert.match(b.html(), /mk-story-image/);
  assert.match(b.html(), /no-referrer/);
  show(full);
  assert.doesNotMatch(b.html(), /<img/);
  b.window.navigator = {connection:{saveData:true}};
  show(thumb);
  assert.doesNotMatch(b.html(), /<img/);
});
