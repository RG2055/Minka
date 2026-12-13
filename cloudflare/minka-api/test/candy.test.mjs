// Konfektes 98's day table: only signed-in devices, today or yesterday, sane scores, the best kept.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const worker = (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)).default;
const rows = new Map(), players = new Map(), plays = new Map(), bests = new Map(), progress = new Map();
const DB = {
  prepare(sql) {
    const st = { sql: sql.replace(/\s+/g, " ").trim(), v: [] };
    st.bind = (...v) => { st.v = v; return st; };
    st.run = async () => {
      if (st.sql.startsWith("INSERT INTO candy_scores")) {
        const [day, voter, name, score, at] = st.v, k = day + voter, old = rows.get(k);
        rows.set(k, { day, voter, name, score: old ? Math.max(old.score, score) : score, created_at: at });
      }
      if (st.sql.startsWith("INSERT INTO candy_players") && !st.sql.includes("NOT EXISTS")) {
        const [name, level, add, at] = st.v, old = players.get(name);
        players.set(name, { name, level: old ? Math.max(old.level, level) : level, points: (old ? old.points : 0) + add, games: (old ? old.games : 0) + 1, updated_at: at });
      }
      if (st.sql.includes("NOT EXISTS (SELECT 1 FROM candy_plays")) {
        if (plays.has(st.v[0])) return { meta: { changes: 0 } };
        const [, name, level, score, at, stars] = st.v, k = name + "|" + level, old = bests.get(k);
        if (st.sql.startsWith("INSERT INTO candy_players")) {
          const p = players.get(name), gain = Math.max(0, score - (old?.best || 0));
          players.set(name, { name, level: p ? Math.max(p.level, level) : level, points: (p ? p.points : 0) + gain, games: (p ? p.games : 0) + 1, updated_at: at });
        } else bests.set(k, { best: Math.max(old?.best || 0, score), stars: Math.max(old?.stars || 0, stars) });
        return { meta: { changes: 1 } };
      }
      if (st.sql.startsWith("INSERT INTO candy_plays")) {
        if (plays.has(st.v[0])) return { meta: { changes: 0 } };
        plays.set(st.v[0], st.v); return { meta: { changes: 1 } };
      }
      if (st.sql.startsWith("INSERT INTO candy_progress")) progress.set(st.v[0], st.v[1]);
      return { meta: { changes: 1 } };
    };
    st.all = async () => st.sql.includes("GROUP BY name, day") ? ({ results: [...rows.values()].filter((r) => r.day >= st.v[0] && r.day <= st.v[1]) })
      : st.sql.includes("FROM candy_progress") ? ({ results: [...progress].filter(([, d]) => d.includes('"cw"')).map(([name, data]) => ({ name, data })) })
      : st.sql.includes("FROM candy_players") ? ({ results: [...players.values()].sort((a, b) => (st.sql.includes("ORDER BY points") ? b.points - a.points || b.level - a.level : b.level - a.level || b.points - a.points)) }) : ({ results: [...rows.values()].filter((r) => r.day === st.v[0]).sort((a, b) => b.score - a.score).slice(0, 10) });
    st.first = async () => st.sql.includes("FROM candy_level_best") ? (bests.get(st.v[0] + "|" + st.v[1]) || null)
      : st.sql.includes("FROM candy_progress") ? (progress.has(st.v[0]) ? { data: progress.get(st.v[0]) } : null) : null;
    return st;
  },
  batch: async (list) => { const out = []; for (const st of list) out.push(await st.run()); return out; }
};
const env = { APP_PASSWORD: "app-secret", DB };
const today = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
const call = (method, path, body, token = "app-secret") => worker.fetch(new Request("https://api.rgapp.page" + path, {
  method, headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined
}), env, { waitUntil() {} });

test("needs a login", async () => {
  assert.equal((await call("GET", "/api/candy?day=" + today, null, "nope")).status, 401);
});
test("keeps the best score and shows it as mine", async () => {
  assert.equal((await call("POST", "/api/candy", { day: today, score: 1200, name: "Anonīmais gulbis" })).status, 200);
  assert.equal((await call("POST", "/api/candy", { day: today, score: 800, name: "Anonīmais gulbis" })).status, 200);
  const d = await (await call("GET", "/api/candy?day=" + today + "&name=" + encodeURIComponent("Anonīmais gulbis"))).json();
  assert.equal(d.top.length, 1); assert.equal(d.top[0].score, 1200); assert.equal(d.top[0].me, true);
  assert.equal(d.top[0].name, "Anonīmais gulbis");
});
test("refuses an old day, a silly score and strips markup from the name", async () => {
  assert.equal((await call("POST", "/api/candy", { day: "2020-01-01", score: 5 })).status, 400);
  assert.equal((await call("POST", "/api/candy", { day: today, score: 9e9 })).status, 400);
  await call("POST", "/api/candy", { day: today, score: 5000, name: "<b>x</b>" });
  const d = await (await call("GET", "/api/candy?day=" + today)).json();
  assert.ok(!/[<>]/.test(d.top[0].name));
});
test("records: two names on one computer are two rows of the day", async () => {
  await call("POST", "/api/candy", { day: today, score: 300, name: "Alfa Tests" });
  await call("POST", "/api/candy", { day: today, score: 400, name: "Beta Tests" });
  const d = await (await call("GET", "/api/candy?day=" + today + "&name=" + encodeURIComponent("Beta Tests"))).json();
  const mine = d.top.filter((e) => e.me);
  assert.equal(mine.length, 1); assert.equal(mine[0].name, "Beta Tests");
});
test("records: the level kept at its highest, the points added up, ranked by points", async () => {
  assert.equal((await call("POST", "/api/candy/players", { name: "Alfa Tests", level: 3, add: 1500 })).status, 200);
  assert.equal((await call("POST", "/api/candy/players", { name: "Alfa Tests", level: 2, add: 500 })).status, 200);
  assert.equal((await call("POST", "/api/candy/players", { name: "Anonīmā lapsa", level: 5, add: 100 })).status, 200);
  const d = await (await call("GET", "/api/candy/players")).json();
  assert.deepEqual(d.players.map((p) => [p.name, p.level, p.points, p.games]), [["Alfa Tests", 3, 2000, 2], ["Anonīmā lapsa", 5, 100, 1]]);
});
test("records: refuse no name, a silly level or points, and no login", async () => {
  assert.equal((await call("POST", "/api/candy/players", { name: "", level: 2, add: 1 })).status, 400);
  assert.equal((await call("POST", "/api/candy/players", { name: "X", level: 0, add: 1 })).status, 400);
  assert.equal((await call("POST", "/api/candy/players", { name: "X", level: 2, add: 9e9 })).status, 400);
  assert.equal((await call("GET", "/api/candy/players", null, "nope")).status, 401);
});
test("v2 records: a retried play counts once, a replayed level adds only what beats its best", async () => {
  const play = { name: "Gamma Tests", level: 4, score: 3000, stars: 2, playId: "play-aaaa-0001" };
  assert.equal((await (await call("POST", "/api/candy/players", play)).json()).counted, true);
  assert.equal((await (await call("POST", "/api/candy/players", play)).json()).counted, false);
  await call("POST", "/api/candy/players", { ...play, score: 2000, playId: "play-aaaa-0002" });
  assert.equal((await (await call("POST", "/api/candy/players", { ...play, score: 3500, stars: 3, playId: "play-aaaa-0003" })).json()).counted, true);
  const d = await (await call("GET", "/api/candy/players")).json();
  const g = d.players.find((p) => p.name === "Gamma Tests");
  assert.deepEqual([g.level, g.points, g.games], [4, 3500, 3]);
  assert.equal((await call("POST", "/api/candy/players", { ...play, playId: "x" })).status, 400);
});
test("progress merges: stars keep the highest, collection only grows, junk dropped", async () => {
  await call("POST", "/api/candy/progress", { name: "Gamma Tests", data: { lv: 7, st: { 1: 3, 2: 1 }, col: ["n1"], evil: "<x>" } });
  const r = await (await call("POST", "/api/candy/progress", { name: "Gamma Tests", data: { lv: 5, st: { 2: 2, 1: 1, 2000: 3 }, col: ["n2", "<b>"] } })).json();
  assert.deepEqual(r.data, { lv: 7, st: { 1: 3, 2: 2 }, col: ["n1", "n2"], badge: [] });
  const g = await (await call("GET", "/api/candy/progress?name=" + encodeURIComponent("Gamma Tests"))).json();
  assert.deepEqual(g.data.st, { 1: 3, 2: 2 });
  assert.equal((await call("GET", "/api/candy/progress")).status, 400);
});
test("Kafijas pasaule progress is kept at its highest and listed for the records", async () => {
  await call("POST", "/api/candy/progress", { name: "Delta Tests", data: { lv: 1, st: {}, cw: { unlocked: 9, beans: 40, cups: 2, stars: { 1: 3, 500: 3 } } } });
  const r = await (await call("POST", "/api/candy/progress", { name: "Delta Tests", data: { lv: 1, st: {}, cw: { unlocked: 4, beans: 55, cups: 1, bestScore: 900 } } })).json();
  assert.deepEqual(r.data.cw, { unlocked: 9, beans: 55, cups: 2, bestScore: 900, stars: { 1: 3 } });
  const d = await (await call("GET", "/api/candy/progress?coffee=1")).json();
  assert.deepEqual(d.players.map((p) => [p.name, p.cw.beans]), [["Delta Tests", 55]]);
});
test("week cup: three best days per name", async () => {
  const d = await (await call("GET", "/api/candy/week")).json();
  assert.ok(d.ok && /^\d{4}-\d{2}-\d{2}$/.test(d.from));
  const a = d.cup.find((c) => c.name === "Anonīmais gulbis");
  assert.equal(a.points, 1200);
});
