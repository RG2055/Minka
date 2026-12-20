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
          const main = level > 2000 ? level - 1000 : level > 1000 ? 1 : level;
          const p = players.get(name), gain = Math.max(0, score - (old?.best || 0));
          players.set(name, { name, level: p ? Math.max(p.level, main) : main, points: (p ? p.points : 0) + gain, games: (p ? p.games : 0) + 1, updated_at: at });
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
    st.all = async () => st.sql.includes("json_extract(data, '$.st')") ? ({results:[...progress].map(([name,data])=>({name,stars:JSON.stringify(JSON.parse(data).st)}))})
      : st.sql.includes("FROM candy_level_best WHERE level > 1000") ? ({results:[...bests].map(([key,b])=>({name:key.slice(0,key.lastIndexOf("|")),level:Number(key.split("|").pop()),...b}))})
      : st.sql.includes("FROM candy_level_best") ? ({ results: [...bests].filter(([key]) => key.startsWith(st.v[0] + "|")).map(([key,b]) => ({ level: Number(key.split("|").pop()), ...b })) })
      : st.sql.includes("GROUP BY name, day") ? ({ results: [...rows.values()].filter((r) => r.day >= st.v[0] && r.day <= st.v[1]) })
      : st.sql.includes("FROM candy_progress") ? ({ results: [...progress].filter(([, d]) => d.includes('"cw"')).map(([name, data]) => ({ name, data })) })
      : st.sql.includes("FROM candy_players") ? ({ results: [...players.values()].sort((a, b) => (st.sql.includes("ORDER BY points") ? b.points - a.points || b.level - a.level : b.level - a.level || b.points - a.points)) }) : ({ results: [...rows.values()].filter((r) => r.day === st.v[0]).sort((a, b) => b.score - a.score).slice(0, st.sql.includes("LIMIT 10") ? 10 : undefined) });
    st.first = async () => st.sql.includes("FROM candy_level_best") ? (bests.get(st.v[0] + "|" + st.v[1]) || null)
      : st.sql.includes("FROM candy_progress") ? (progress.has(st.v[0]) ? { data: progress.get(st.v[0]) } : null) : null;
    return st;
  },
  batch: async (list) => { const out = []; for (const st of list) out.push(await st.run()); return out; }
};
const env = { APP_PASSWORD: "app-secret", DB };
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Riga", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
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
  await call("POST", "/api/candy/progress", { name: "Delta Tests", data: { lv: 1, st: {}, cw: { unlocked: 1001, scores: { 1: 720, 1000: 210, 1001: 600, 0: 999 }, beans: 40, cups: 2, stars: { 1: 3, 500: 3, 1000: 2, 1001: 3 } } } });
  const r = await (await call("POST", "/api/candy/progress", { name: "Delta Tests", data: { lv: 1, st: {}, cw: { unlocked: 4, scores: { 1: 250, 2: 900 }, beans: 55, cups: 1, bestScore: 900 } } })).json();
  assert.deepEqual(r.data.cw, { unlocked: 1000, scores: { 1: 720, 2: 900, 1000: 210 }, beans: 55, cups: 2, bestScore: 900, stars: { 1: 3, 500: 3, 1000: 2 } });
  const d = await (await call("GET", "/api/candy/progress?coffee=1")).json();
  assert.deepEqual(d.players.map((p) => [p.name, p.cw.beans]), [["Delta Tests", 55]]);
});
test("week cup: three best days per name", async () => {
  const d = await (await call("GET", "/api/candy/week")).json();
  assert.ok(d.ok && /^\d{4}-\d{2}-\d{2}$/.test(d.from));
  const a = d.cup.find((c) => c.name === "Anonīmais gulbis");
  assert.equal(a.points, 1200);
});

test("island scores have separate bests, never unlock main levels, and follow the player", async () => {
  const name = "Sala Tests";
  const post = (level, score, stars, id) => call("POST", "/api/candy/players", { name, level, score, stars, playId: "isle-test-" + id });
  await post(1001, 1500, 1, 1);
  const mine = async () => (await (await call("GET", "/api/candy/players")).json()).players.find(p => p.name === name);
  assert.equal((await mine()).level, 1);
  await post(23, 1000, 1, 2);
  await post(1001, 1250, 1, 3);
  await post(1001, 4400, 3, 4);
  await post(1180, 3200, 2, 5);
  await post(1180, 3200, 2, 5);
  assert.deepEqual(await mine(), {name, level:23, points:8600, games:5});
  await post(1181, 1000, 1, 6);
  await post(1210, 1500, 3, 7);
  await post(1210, 1500, 3, 7);
  assert.deepEqual(await mine(), {name, level:23, points:11100, games:7});
  await post(1211, 800, 2, 8);
  assert.deepEqual(await mine(), {name, level:23, points:11900, games:8});
  await post(1240, 900, 3, 9);
  assert.deepEqual(await mine(), {name, level:23, points:12800, games:9});
  assert.equal((await post(1241, 1000, 1, 10)).status, 200);
  assert.equal((await post(1270, 1200, 2, 11)).status, 200);
  assert.deepEqual(await mine(), {name, level:23, points:15000, games:11});
  assert.equal((await post(1271, 10, 1, 12)).status, 400);
  assert.equal((await call("POST", "/api/candy/players", { name, level:1001, add:200 })).status, 400);
  await call("POST", "/api/candy/progress", {name, data:{lv:24, st:{1001:2,1030:3,1181:2,1241:3}}});
  const {data, bests} = await (await call("GET", "/api/candy/progress?name=Sala%20Tests")).json();
  assert.equal(data.lv, 24);
  assert.deepEqual(data.st, {1001:3,1030:3,1180:2,1181:2,1210:3,1211:2,1240:3,1241:3,1270:2});
  assert.equal(bests[1001], 4400);
});

test("challenge records merge progress and confirmed wins without counting replays or ordinary levels", async () => {
  const name = "Salas Tests";
  const path = "/api/candy/progress?challenges=1";
  assert.equal((await call("GET",path,null,"nope")).status,401);
  const st = {8:3, 1181:1, 1211:1, 1240:3, 1241:1, 1270:2, 1271:3};
  for(let i=1001;i<=1030;i++) st[i]=1;
  await call("POST","/api/candy/progress",{name,data:{st}});
  for(const [level,stars] of [[1181,3],[1181,1],[1210,2],[9,1]]) {
    await call("POST","/api/candy/players",{name,level,score:400,stars,playId:"isletest_"+level+"_"+stars});
  }
  const p = (await (await call("GET",path)).json()).players.find(x=>x.name===name);
  assert.equal(Object.keys(p.st).length,36);
  assert.equal(p.st[1211],1);
  assert.equal(p.st[1240],3);
  assert.equal(p.st[1241],1);
  assert.equal(p.st[1270],2);
  assert.equal(p.st[1271],undefined);
  assert.equal(p.st[1181],3);
  assert.equal(p.st[1210],2);
  assert.equal(p.st[8],undefined);
  assert.equal(p.st[9],undefined);
});

test("main levels 1001 and 2000 never overwrite the first island", async () => {
  const name = "Maršruts";
  const post = (level,score,stars) => call("POST","/api/candy/players",{name,level,score,stars,playId:"route_test_"+level});
  for (const [id,score,stars] of [[1001,500,1],[2001,800,2],[3000,1200,3]]) {
    assert.equal((await post(id,score,stars)).status,200);
  }
  assert.equal((await post(3001,200,2)).status,400);
  const mine = (await (await call("GET","/api/candy/players")).json()).players.find(p=>p.name===name);
  assert.deepEqual(mine,{name,level:2000,points:2500,games:3});
  await call("POST","/api/candy/progress",{name,data:{lv:2001,st:{2001:2,3001:3}}});
  const {data,bests} = await (await call("GET","/api/candy/progress?name="+encodeURIComponent(name))).json();
  assert.equal(data.lv,2000);
  assert.deepEqual(data.st,{1001:1,2001:2,3000:3});
  assert.equal(bests[2001],800);
  const challenge = (await (await call("GET","/api/candy/progress?challenges=1")).json()).players.find(p=>p.name===name);
  assert.deepEqual(challenge.st,{1001:1});
});

test("the day total can exceed 500000 while individual level limits still apply", async () => {
  const name = "High score";
  assert.equal((await call("POST","/api/candy",{name,day:today,score:754900})).status,200);
  assert.equal((await call("POST","/api/candy",{name,day:today,score:50})).status,200);
  const table = await (await call("GET","/api/candy?day="+today)).json();
  assert.equal(table.top.find(row=>row.name===name).score,754900);
  assert.equal((await call("POST","/api/candy/players",{name,level:2,score:754900,playId:"bad-level-score"})).status,400);
});

test('the previous Riga calendar date stays open on both DST changes', async t => {
  t.mock.method(Date,'now',()=>Date.parse('2026-03-29T21:15:00Z')); // 00:15 on Monday
  const post = day => call('POST','/api/candy',{day,score:400,name:'DST'});
  assert.equal((await post('2026-03-29')).status,200);
  assert.equal((await post('2026-03-28')).status,400);
  Date.now.mock.mockImplementation(()=>Date.parse('2026-10-25T21:15:00Z')); // 23:15 on Sunday
  assert.equal((await post('2026-10-24')).status,200);
  assert.equal((await post('2026-10-23')).status,400);
});

test("today counts each player once across sessions before taking the top ten", async () => {
  const day = '2025-11-18';
  for (let n=0;n<12;n++) rows.set(day+n,{day,name:n===0?'Testa Vārds':'testa Vārds',score:n===0?18510:7810});
  for (let n=0;n<10;n++) rows.set(day+'other'+n,{day,name:'Test '+n,score:400-n});
  const d=await (await call('GET','/api/candy?day='+day+'&name='+encodeURIComponent('Testa Vārds'))).json();
  assert.equal(d.top.length,10);
  assert.deepEqual(d.top[0],{name:'Testa Vārds',score:18510,me:true});
  assert.equal(d.top[1].score,400);
  assert.equal(d.top[9].score,392);
});

test("week cup uses the best total for each of the three best distinct days", () => {
  const cup = Function(source.slice(source.indexOf('function candyDailyBest('), source.indexOf('async function sha256Hex'))+';return candyWeekCup;')();
  const data = [18510,7810,300,200,100].map((score,i)=>({name:i?'Test':'TEST',day:Math.max(1,i),score}));
  assert.deepEqual(cup(data),[{name:'TEST',points:19010,days:4}]);
});
