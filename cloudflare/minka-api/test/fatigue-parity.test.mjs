// The precomputed fatigue (server path: kalendars/js/fatigue.js under RigaDate, any host zone) equals the
// page's own model (the same file in a browser-like context with the native Date in Europe/Riga), and the
// page, given the server's result, shows the same numbers without running the model.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
process.env.TZ = "Europe/Riga";
const { precomputeFatigue, planDates } = await import("../src/fatigue.js");
const { makeFixture } = await import("./fatigue-fixture.mjs");
const H = 3600000;
const read = (p) => fs.readFileSync(new URL("../../../kalendars/js/" + p, import.meta.url), "utf8");
const SCRIPTS = ["store-build.js", "night-plan-history.js", "sleep-model.js", "fatigue.js"].map((p) => [p, read(p)]);

// Riga-local wall time -> ms (this process runs in Europe/Riga)
const riga = (y, m, d, h = 0, mi = 0) => +new Date(y, m - 1, d, h, mi);
const CASES = {
  // the October DST night itself, before 08:00 (the roster day is still the 24th)
  autumn: { year: 2026, month: 10, now: riga(2026, 10, 25, 5, 30) },
  // March DST start in the middle of the roster, mid-afternoon
  spring: { year: 2027, month: 2, now: riga(2027, 3, 29, 15, 10) },
};

function serverInputs(c) {
  const fx = makeFixture(c);
  const keep = new Set(planDates(fx));
  fx.plans = Object.fromEntries(Object.entries(fx.plans).filter(([d]) => keep.has(d)));
  return fx;
}

// A browser-like page: native Date (Riga) pinned at `now`, localStorage in memory, the store built by the page code.
function page(fx, extra = {}) {
  const ls = new Map(Object.entries({ minkaNightSplitByDateV1: JSON.stringify(fx.plans), minkaNightStatsV1: JSON.stringify({ at: fx.now - H, data: { parts: fx.habit } }), ...extra }));
  const Fixed = class extends Date { constructor(...a) { super(...(a.length ? a : [fx.now])); } static now() { return fx.now; } };
  const noop = () => {};
  const c = vm.createContext({ Date: Fixed, console, setTimeout: () => 0, clearTimeout: noop, CustomEvent: class { constructor(t) { this.type = t; } },
    document: { readyState: "loading", hidden: false, addEventListener: noop, dispatchEvent: noop, getElementById: () => null, querySelector: () => null },
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) } });
  c.window = c; c.addEventListener = noop;
  for (const [name, src] of SCRIPTS) vm.runInContext(src, c, { filename: name });
  const { store, storeRad } = c.MinkaStoreBuild.buildStores(JSON.parse(JSON.stringify(fx.schedule)), fx.deptDays);
  c.__grafiksStore = store; c.__grafiksStoreRad = storeRad;
  return c;
}

const blobs = Object.fromEntries(Object.entries(CASES).map(([k, c]) => [k, precomputeFatigue(serverInputs(c))]));

test("server result does not depend on the host time zone", () => {
  const code = `import {precomputeFatigue,planDates} from ${JSON.stringify(new URL("../src/fatigue.js", import.meta.url).href)};
    import {makeFixture} from ${JSON.stringify(new URL("./fatigue-fixture.mjs", import.meta.url).href)};
    const out={};for(const [k,c] of Object.entries(${JSON.stringify(CASES)})){const fx=makeFixture(c);const keep=new Set(planDates(fx));
    fx.plans=Object.fromEntries(Object.entries(fx.plans).filter(([d])=>keep.has(d)));out[k]=precomputeFatigue(fx);}
    process.stdout.write(JSON.stringify(out));`;
  for (const TZ of ["UTC", "America/Los_Angeles"]) {
    const out = execFileSync(process.execPath, ["--input-type=module", "-e", code], { env: { ...process.env, TZ }, maxBuffer: 64 << 20 });
    assert.deepEqual(JSON.parse(out), JSON.parse(JSON.stringify(blobs)), TZ);
  }
});

for (const [name, c] of Object.entries(CASES)) {
  test(`${name}: hourly scores and sleep equal the page's month curves for every person`, () => {
    const blob = blobs[name], fx = serverInputs(c), p = page(fx);
    assert.ok(Object.keys(blob.workers).length >= 40);
    assert.equal(p.__fatigue.inputsDigest(blob.day), blob.rev);
    assert.equal(p.__fatigue.preDay(), blob.day);
    let checked = 0;
    for (const [who, w] of Object.entries(blob.workers)) {
      for (let k = 0; k < 3; k++) {
        const y = c.year + Math.floor((c.month - 1 + k) / 12), m = (c.month - 1 + k) % 12 + 1;
        const series = p.__fatigue.monthSeries(who, y, m, 1);
        series.samples.forEach((v, i) => {
          const t = series.from + i * H, j = (t - blob.w0) / H, code = w.s.charCodeAt(j);
          if (!v) { assert.ok(t < w.t0 && code === 47, `${who} ${t}`); return; }
          let asleep = false; for (const z of w.z) if (z <= j) asleep = !asleep;
          assert.equal(code - 48, v.score, `${who} ${new Date(t).toString()}`);
          assert.equal(asleep, v.asleep, `${who} asleep ${new Date(t).toString()}`);
          checked++;
        });
      }
    }
    assert.ok(checked > 40 * 24 * 85, String(checked));
  });

  test(`${name}: the page given the server result shows the same card numbers without the model`, () => {
    const blob = blobs[name], fx = serverInputs(c);
    const local = page(fx), pre = page(fx, { minkaFatigueV1: JSON.stringify(blob) });
    // the model is not run for a precomputed person: count its timeline builds through MinkaSleepModel.timeline
    let builds = 0;
    const tl = pre.MinkaSleepModel.timeline;
    pre.MinkaSleepModel.timeline = (...a) => { builds++; return tl(...a); };
    const people = Object.keys(blob.workers).filter((_, i) => i % 5 === 0);
    let same = 0, live = 0;
    for (const who of people) {
      const dates = [...new Set(Object.values(local.__grafiksStore).flat().filter((d) => d.workers.some((w) => w.name === who)).map((d) => d.date))];
      for (const ds of dates) {
        const a = local.__fatigue.calculateFatigue(who, ds), b = pre.__fatigue.calculateFatigue(who, ds);
        if (!a) { assert.equal(b, null); continue; }
        assert.ok(b.sleepModel.precomputed || a.evaluatedAt < blob.workers[who].a, `${who} ${ds} not precomputed`);
        if (a.viewMode === "today") { assert.ok(Math.abs(a.score - b.score) <= 1, `${who} ${ds} live ${a.score} ${b.score}`); live++; }
        else { assert.equal(b.score, a.score, `${who} ${ds}`); assert.equal(b.level, a.level); same++; }
      }
      const m = c.month, y = c.year;
      const plain = (v) => JSON.parse(JSON.stringify(v));   // the two pages are different realms
      assert.deepEqual(plain(pre.__fatigue.monthSeries(who, y, m, 1)), plain(local.__fatigue.monthSeries(who, y, m, 1)));
    }
    assert.equal(builds, 0, "the page ran the model");
    assert.ok(same > 100, String(same));
    console.log(`${name}: ${same} card numbers equal, ${live} live within 1`);
  });
}

test("a plan saved here after the server's copy puts only that night's people on the local model", () => {
  const c = CASES.autumn, blob = blobs.autumn, fx = serverInputs(c);
  const date = Object.keys(fx.plans).sort((a, b) => a.split(".").reverse().join() < b.split(".").reverse().join() ? 1 : -1)[0];
  const plan = fx.plans[date];
  const mine = { ...plan, order: plan.order.slice().reverse(), revisions: [...plan.revisions, { order: plan.order.slice().reverse(), sh: plan.sh, ei: plan.ei, from: plan.savedAt + 60000 }], savedAt: plan.savedAt + 60000 };
  const p = page({ ...fx, plans: { ...fx.plans, [date]: mine } }, { minkaFatigueV1: JSON.stringify(blob) });
  let builds = 0;
  const tl = p.MinkaSleepModel.timeline;
  p.MinkaSleepModel.timeline = (...a) => { builds++; return tl(...a); };
  const team = plan.order, other = Object.keys(blob.workers).find((n) => !team.includes(n) && n.startsWith("RG"));
  p.__fatigue.calculateFatigue(other, date);
  assert.equal(builds, 0);
  assert.equal(p.__fatigue.calculateFatigue(team[0], date).sleepModel.precomputed, undefined);
  assert.ok(builds > 0);
});

test("old local plans the server no longer keeps are dropped; the previous roster day stands, a changed store only for a moment", () => {
  const c = CASES.autumn, blob = blobs.autumn, fx = serverInputs(c);
  const all = makeFixture(c).plans;   // includes nights older than the server keeps
  const p = page({ ...fx, plans: all }, { minkaFatigueV1: JSON.stringify(blob) });
  const who = Object.keys(blob.workers)[0];
  assert.ok(p.__fatigue.calculateFatigue(who, "01.11.2026").sleepModel.precomputed);
  const changed = JSON.parse(JSON.stringify(fx.schedule));
  Object.values(changed.radiographers)[1][3].workers[0].shift = "12";
  // a changed roster: the kept result stands in while the fitting one is fetched (4 s at most), then the local model
  const fq = { ...fx, schedule: changed }, q = page(fq, { minkaFatigueV1: JSON.stringify(blob) });
  assert.ok(q.__fatigue.calculateFatigue(who, "01.11.2026").sleepModel.precomputed);
  fq.now += 5000; q.__fatigue.clearCache();
  assert.equal(q.__fatigue.calculateFatigue(who, "01.11.2026").sleepModel.precomputed, undefined);
  // the next roster day (08:30): the previous day's result stands until the new one is in; never after 36 h
  const r = page({ ...fx, now: fx.now + 3 * H }, { minkaFatigueV1: JSON.stringify(blob) });
  assert.ok(r.__fatigue.calculateFatigue(who, "01.11.2026").sleepModel.precomputed);
  const t = page({ ...fx, now: fx.now + 40 * H }, { minkaFatigueV1: JSON.stringify(blob) });   // two roster days on, 40 h old
  assert.equal(t.__fatigue.calculateFatigue(who, "01.11.2026").sleepModel.precomputed, undefined);
});
