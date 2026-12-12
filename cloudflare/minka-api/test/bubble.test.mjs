// Saldumu Burbuļi's shared records: signed-in only, sane numbers, each total kept at its highest.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const worker = (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)).default;
const players = new Map();
const DB = {
  prepare(sql) {
    const st = { sql, v: [] };
    st.bind = (...v) => { st.v = v; return st; };
    st.run = async () => {
      const [name, level, stars, points, pro_best] = st.v, o = players.get(name) || { level: 0, stars: 0, points: 0, pro_best: 0 };
      players.set(name, { name, level: Math.max(o.level, level), stars: Math.max(o.stars, stars), points: Math.max(o.points, points), pro_best: Math.max(o.pro_best, pro_best) });
      return { meta: { changes: 1 } };
    };
    st.all = async () => ({ results: [...players.values()] });
    return st;
  }
};
const env = { APP_PASSWORD: "app-secret", DB };
const call = (method, body, token = "app-secret") => worker.fetch(new Request("https://api.rgapp.page/api/bubble/players", {
  method, headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined
}), env, { waitUntil() {} });

test("needs a login", async () => {
  assert.equal((await call("GET", null, "nope")).status, 401);
});
test("keeps each total at its highest", async () => {
  assert.equal((await call("POST", { name: "Anonīmais gulbis", level: 5, stars: 9, points: 30000, proBest: 0 })).status, 200);
  assert.equal((await call("POST", { name: "Anonīmais gulbis", level: 3, stars: 4, points: 10000, proBest: 1200 })).status, 200);
  const d = await (await call("GET")).json();
  assert.deepEqual(d.players, [{ name: "Anonīmais gulbis", level: 5, stars: 9, points: 30000, proBest: 1200 }]);
});
test("refuses no name and bad numbers", async () => {
  assert.equal((await call("POST", { name: " ", level: 1, stars: 0, points: 0, proBest: 0 })).status, 400);
  assert.equal((await call("POST", { name: "X", level: 0, stars: 0, points: 0, proBest: 0 })).status, 400);
  assert.equal((await call("POST", { name: "X", level: 1, stars: -1, points: 0, proBest: 0 })).status, 400);
  assert.equal((await call("POST", { name: "X", level: 1, stars: 0, points: "lots", proBest: 0 })).status, 400);
});
