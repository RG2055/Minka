// MkFrame (js/mk-frame.js) with a stub browser: one run per frame, reads before fits before writes, and work queued
// after a run (by its own writes, or by an observer delivered after it) waits for the next frame instead of being
// observed in the same delivery (the browser's "ResizeObserver loop" error).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function browser(host = 'rgapp.page') {
  const observers = [], rafs = [], warns = [], records = [];
  const el = () => ({ style: {}, setAttribute() {}, appendChild(c) { c.parent = this; } });
  const win = {
    document: { createElement: el, body: el() },
    requestAnimationFrame: fn => rafs.push(fn),
    setTimeout: fn => fn(),
    location: { hostname: host, search: '' },
    console: { warn: m => warns.push(m) },
    MkFrame: undefined,
    MutationObserver: class { observe() {} takeRecords() { return records.splice(0); } },
    ResizeObserver: class { constructor(cb) { this.cb = cb; this.on = false; observers.push(this); } observe() { this.on = true; } disconnect() { this.on = false; } }
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(fs.readFileSync(new URL('../../js/mk-frame.js', import.meta.url), 'utf8'), win);
  // what mk-frame.js loads on a development host (a script tag in the page)
  if (host !== 'rgapp.page') vm.runInContext(fs.readFileSync(new URL('../../js/mk-frame-check.js', import.meta.url), 'utf8'), win);
  // a frame: rAF callbacks, then layout, then every observation (made before or during delivery) in creation order
  win.frame = () => {
    rafs.splice(0).forEach(fn => fn());
    for (let i = 0; i < observers.length; i++) if (observers[i].on) { observers[i].on = false; observers[i].cb([]); }
  };
  win.live = () => observers.filter(o => o.on).length;
  win.warns = warns; win.write = () => records.push({ type: 'attributes', attributeName: 'style', target: { nodeType: 1, nodeName: 'DIV', id: 'x', className: 'card' } });
  return win;
}

test('reads, then fits by rank, then writes, in one run', () => {
  const w = browser(), log = [];
  w.MkFrame.mutate(() => log.push('write'));
  w.MkFrame.fit(() => log.push('fit1'));
  w.MkFrame.fit(() => log.push('fit0'), 0);
  w.MkFrame.measure(() => { log.push('read'); w.MkFrame.measure(() => log.push('read2')); w.MkFrame.mutate(() => log.push('write2')); });
  assert.deepEqual(log, []);
  w.frame();
  assert.deepEqual(log, ['read', 'read2', 'fit0', 'fit1', 'write', 'write2']);
  assert.equal(w.live(), 0);
});

test('a write that queues a read: the next frame, never the same delivery', () => {
  const w = browser(), log = [];
  w.MkFrame.mutate(() => { log.push('write'); w.MkFrame.measure(() => log.push('read')); });
  w.frame();
  assert.deepEqual(log, ['write']);
  assert.equal(w.live(), 0);   // not observed during this frame's delivery
  w.frame();
  assert.deepEqual(log, ['write', 'read']);
});

test('queued from an earlier observer in the same frame: joins this frame', () => {
  const w = browser(), log = [];
  const mod = new w.ResizeObserver(() => w.MkFrame.measure(() => log.push('module read')));
  mod.observe();
  w.frame();
  assert.deepEqual(log, ['module read']);
});

test('a write that keeps queueing never loops within a frame', () => {
  const w = browser();
  let runs = 0;
  const again = () => { runs++; w.MkFrame.mutate(again); };
  w.MkFrame.mutate(again);
  for (let i = 0; i < 5; i++) w.frame();
  assert.equal(runs, 5);
});

test('idle: nothing observed, no frame callback', () => {
  const w = browser();
  w.MkFrame.measure(() => {});
  w.frame(); w.frame();
  assert.equal(w.live(), 0);
});

test('development: a measure that writes the page is named; fits and writes may write', () => {
  const w = browser('127.0.0.1');
  w.MkFrame.measure(() => w.write());
  w.MkFrame.fit(() => w.write());
  w.MkFrame.mutate(() => w.write());
  w.MkFrame.measure(() => {});
  w.frame();
  assert.equal(w.warns.length, 1);
  assert.match(w.warns[0], /measure wrote to the page \(1x, first: attributes style on div#x\.card\)/);
});

test('production: no detector', () => {
  const w = browser();
  w.MkFrame.measure(() => w.write());
  w.frame();
  assert.equal(w.warns.length, 0);
});
