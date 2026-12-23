// Biljards' own physics and rules (js/page/mk-pool.js), without a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const window = {};
runInNewContext(readFileSync(new URL('../js/page/mk-pool.js', import.meta.url), 'utf8'), {window, navigator: {}});
const s = window.MinkaPool.sim, plain = (x) => JSON.parse(JSON.stringify(x));
const b = (id, x, y) => ({id, x, y});

test('hard breaks lose no ball, leave none overlapping and always come to rest', () => {
  let potted = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const r = s.rack(seed); r[0].y += (seed % 7 - 3) * 0.05;
    const w = s.run(r, {a: Math.atan2(r[1].y - r[0].y, r[1].x - r[0].x), p: 1}), left = s.after(w);
    assert.equal(left.length + w.pots.length, 10);
    assert.ok(w.t < 25 && w.b.every((x) => !x.mv || !x.on), 'at rest');
    for (const x of left) {
      assert.ok(x.x > 0 && x.y > 0 && x.x < s.L && x.y < s.W, 'on the cloth');
      for (const y of left) if (x.id < y.id) assert.ok(Math.hypot(x.x - y.x, x.y - y.y) > 2 * s.R - 1e-4);
    }
    potted += w.pots.length;
  }
  assert.ok(potted > 20 && potted < 120, 'a break pots about one ball: ' + potted);
});
test('the same shot always ends the same, and the day gives everyone the same rack', () => {
  const r = s.rack(5), shot = {a: 0.01, p: 0.9, sx: 0.2, sy: -0.3};
  assert.deepEqual(plain(s.after(s.run(r, shot))), plain(s.after(s.run(r, shot))));
  assert.deepEqual(plain(s.rack(s.seedOf('RG9 2026-12-22'))), plain(s.rack(s.seedOf('RG9 2026-12-22'))));
  assert.notDeepEqual(plain(s.rack(s.seedOf('RG9 2026-12-22'))), plain(s.rack(s.seedOf('RG9 2026-12-23'))));
  const ids = plain(r).map((x) => x.id); assert.equal(ids[1], 1); assert.equal(ids[5], 9); assert.deepEqual([...ids].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});
test('eight-ball: the first ball potted chooses, each to their own, the black one last', () => {
  s.rules({eight: 1}); const judge = (t, shot, brk) => plain(s.judge(t, s.run(t, shot), brk)), aim = (t, id) => ({a: s.shots(t, id)[0].a, p: 0.45});
  const t = [b(0, 1.2, 0.72), b(3, 0.4, 0.3), b(8, 0.5, 0.8), b(11, 1.7, 0.86)];
  let J = judge(t, aim(t, 11)); assert.equal(J.foul, ''); assert.deepEqual(J.mine.map((p) => p.id), [11]);   // open: any but the 8
  assert.deepEqual(plain(s.legal(t)), [3, 11]);
  s.rules({eight: 1, side: 1}); assert.deepEqual(plain(s.legal(t)), [3]); assert.equal(judge(t, aim(t, 11)).foul, 'wrong');   // full balls: a striped one first is a foul
  s.rules({eight: 1, side: 2}); J = judge(t, aim(t, 11)); assert.equal(J.foul, ''); assert.equal(J.mine.length, 1);
  const e = [b(0, 1.2, 0.72), b(3, 0.4, 0.3), b(8, 1.7, 0.86)];
  J = judge(e, aim(e, 8)); assert.equal(J.win, true); assert.equal(J.lose, false);   // stripes all gone: the 8 wins
  s.rules({eight: 1, side: 1}); J = judge(e, aim(e, 8)); assert.equal(J.lose, true); assert.equal(J.win, false);   // too early: lost
  const r = plain(s.rack8(4)), ids = r.map((x) => x.id); assert.equal(ids[5], 8); assert.notEqual(s.sideOf(ids[11]), s.sideOf(ids[15])); assert.equal(new Set(ids).size, 16);
  s.rules();
});
test('a rolling ball leaves a cushion slower, and side turns its way', () => {
  const off = (sx) => { const w = s.world([b(0, 0.12, 0.3)]); s.strike(w, 0.8, 0.4, sx, 0); while (s.step(w) && !w.b[0].rails); return w.b[0]; };
  const v = off(0); assert.ok(v.vy < 0 && v.vx > 0); assert.ok(off(-0.4).vx > v.vx * 1.3 && off(0.4).vx < v.vx, 'running side opens the angle, check side closes it');
});
test('the ball leaves along the one line shown, whatever the power', () => {
  const dir = (v) => Math.atan2(v.meet[3], v.meet[2]);
  let worst = 0, plainWorst = 0;
  for (const d of [0.3, 0.7, 1.2]) for (const cut of [-60, -45, -20, 0, 15, 30, 45, 60]) for (const spin of [0, 0.3]) {
    const t = [b(0, 0.4, 0.5), b(3, 0.4 + d, 0.5)], a = Math.asin(Math.sin(cut * Math.PI / 180) * 0.0572 / d), shown = s.firstMeet(t, a, 0.42, spin, 0); if (!shown.first) continue;
    for (const p of [0.25, 0.4, 0.6, 0.8, 1]) {
      const v = s.trueAim(t, a, p, spin, 0, [shown.meet[2], shown.meet[3]], 3), off = (x) => { const w = s.firstMeet(t, x, p, spin, 0); return w.first ? Math.abs(dir(w) - dir(shown)) * 180 / Math.PI : 0; };
      assert.ok(Math.abs(v - a) < 0.0151); worst = Math.max(worst, off(v)); plainWorst = Math.max(plainWorst, off(a));
    }
  }
  assert.ok(plainWorst > 1.5, 'without it the line would lie'); assert.ok(worst < 0.15, `off by ${worst}°`);
});
test('each of the forty levels can be done as its own advice says', () => {
  assert.equal(s.LEVELS.length, 40);
  s.LEVELS.forEach((l, i) => {
    assert.ok(l.n && s.goal(l), 'named'); if (l.boss) { assert.equal(i % 8, 7); return; } if (l.sec) { assert.equal(l.stars.length, 3); return; }
    s.rules({any: l.any, ice: s.WORLDS[l.w].ice});
    let st = {b: l.b.map((x) => b(...x)), got: []}, n;
    for (const [a, p, sy] of l.sol) { n = s.levelShot(l, st, s.run(st.b, {a, p, sx: 0, sy}, l.co, st.got)); assert.equal(n.foul, '', l.n); st = {b: n.b, got: n.got}; }
    assert.equal(n.done, true, l.n); assert.ok(l.sol.length === l.par && l.max > l.par, l.n);
  });
  s.rules();
});
test('spin does what the white ball says: up runs on, down comes back', () => {
  const t = [b(0, 0.8, 0.5), b(1, 1.1, 0.5)], x = (sy) => s.run(t, {a: 0, p: 0.4, sy}).b[0].x;
  assert.ok(x(0.45) > x(0) && x(0) > x(-0.45)); assert.ok(x(-0.45) < 0.95);
});
test('the judge: lowest first, a cushion after it, the white stays up, the nine wins', () => {
  const judge = (t, shot) => plain(s.judge(t, s.run(t, shot)));
  assert.equal(judge([b(0, 0.5, 0.5), b(2, 1, 0.5), b(1, 1, 0.2), b(9, 1.5, 0.8)], {a: 0, p: 0.4}).foul, 'wrong');
  assert.equal(judge([b(0, 0.5, 0.5), b(1, 1, 0.2), b(9, 1.5, 0.8)], {a: Math.PI, p: 0.1}).foul, 'none');
  assert.equal(judge([b(0, 0.5, 0.5), b(1, 0.62, 0.5), b(9, 1.5, 0.8)], {a: 0, p: 0.03}).foul, 'rail');
  assert.equal(judge([b(0, 0.2, 0.2), b(1, 1, 0.5), b(9, 1.5, 0.8)], {a: Math.PI * 1.25, p: 0.4}).foul, 'white');
  const nine = [b(0, 1.2, 0.72), b(9, 1.7, 0.86)], g = judge(nine, {a: s.shots(nine, 9)[0].a, p: 0.45});
  assert.equal(g.win, true); assert.equal(g.foul, '');
});
test('advice is a shot an unsteady hand can still make', () => {
  for (const t of [[b(0, 0.6, 0.5), b(3, 1.4, 0.3), b(9, 1, 0.8)], [b(0, 0.5, 0.3), b(5, 1.3, 0.7), b(7, 0.9, 0.2), b(9, 1.7, 0.4)]]) {
    const g = s.think(t, 2, false, true); let r; do r = g.next(); while (!r.done);
    for (const d of [-0.001, 0, 0.001]) { const J = s.judge(t, s.run(t, {...r.value, a: r.value.a + d})); assert.equal(J.foul, ''); assert.ok(J.pots.length, 'pots at ' + d); }
  }
});
test('the players: the bosses the strongest, none a machine, each cue earned by a deed that can be done', () => {
  const C = s.CPU, by = [0, 2, 8, 1].map((i) => C[i]), {CUES} = window.MinkaPool.art;
  assert.deepEqual(by.map((c) => c.name), ['Iesācējs', 'Strīmeris', 'Klubnieks', 'Dr. Kikss']);
  for (let i = 1; i < by.length; i++) assert.ok(by[i].aim < by[i - 1].aim && by[i].win > by[i - 1].win);
  assert.ok(C.every((c) => c.aim >= by[3].aim && CUES[c.cue]), 'nobody steadier than Dr. Kikss');
  assert.equal(CUES.length, 24); assert.equal(CUES.filter((c) => !c.by).length, 6);
  for (const c of CUES) if (c.by) assert.ok(c.ach && c.by[1] > 0 && ['lvl', 'wins', 'stars', 'beat', 'cups', 'run', 'best', 'pots', 'duo'].includes(c.by[0]) && (c.by[0] !== 'beat' || C[c.by[2]]), c.n);
  assert.equal(new Set(CUES.map((c) => c.n)).size, 24); assert.equal(new Set(CUES.map((c) => c.pat)).size, 24);
});
test('the players speak without swearing, and briefly', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../js/page/mk-pool.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /zalup/i);
  const cast = JSON.parse(src.match(/var CAST = (\[.*\]);/)[1]), words = cast.flatMap((c) => Object.values(c.lines).flat().map((l) => l.line));
  assert.equal(cast.length, 9); assert.ok(words.length > 100);
  for (const w of words) { assert.ok(w.length < 70, w); assert.doesNotMatch(w, /zalup|pašol|bļin|čiter|johaid|ēdriķ|velns|klizm|fuck|shit|bitch|#@%/i); }
});
test('a cut puts side on the white by itself, and that side turns it off the next cushion', () => {
  // the white goes along +x with no side at all; y grows to the shooter's right, so a ball cut to the right goes to +y. wz > 0 is left side (strike: sx right gives wz < 0)
  const play = (cut, wipe, y = 0.24) => {
    const at = cut < 0 ? s.W - y : y, w = s.world([b(0, 0.4, at), b(3, 0.8, at + cut * s.R)]); s.strike(w, 0, 0.6, 0, 0); let side = null, off = null;
    for (let n = 0; n < 6000 && off === null; n++) { const h = w.hits, r = w.b[0].rails; s.step(w); const c = w.b[0]; if (!h && w.hits) { side = c.wz * s.R; if (wipe) c.wz = 0; } if (c.rails > r) off = Math.atan2(Math.abs(c.vx), Math.abs(c.vy)) * 180 / Math.PI; }
    return {side, off};
  };
  const right = play(0.5, false), left = play(-0.5, false), bare = play(0.5, true);
  assert.ok(right.side > 0.05, 'cut to the right: left side'); assert.ok(left.side < -0.05, 'and the other way round');
  assert.ok(Math.abs(right.side + left.side) < 1e-6); assert.ok(Math.abs(right.off - bare.off) > 1, 'seen off the cushion');
});
