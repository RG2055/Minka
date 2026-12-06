import test from "node:test";
import assert from "node:assert/strict";
process.env.TZ = "Europe/Riga";   // the native Date below is the browser's Date in Riga
const { makeRigaDate, rigaOffset } = await import("../src/riga-date.js");
const RigaDate = makeRigaDate(0);
const H = 3600000;
const from = Date.UTC(2024, 0, 1), to = Date.UTC(2033, 0, 1);

test("offset matches Intl Europe/Riga every hour 2024-2032", () => {
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Riga", timeZoneName: "longOffset" });
  for (let t = from; t < to; t += H) {
    const name = fmt.formatToParts(t).find((p) => p.type === "timeZoneName").value;   // GMT+02:00
    assert.equal(rigaOffset(t), Number(name.slice(4, 6)) * H, new Date(t).toISOString());
  }
});

test("getters and toDateString match the native Date in Riga", () => {
  for (let t = from; t < to; t += 37 * 60000 + 13000) {
    const n = new Date(t), r = new RigaDate(t);
    for (const k of ["getFullYear", "getMonth", "getDate", "getDay", "getHours", "getMinutes", "getSeconds", "getTimezoneOffset", "toDateString"]) assert.equal(r[k](), n[k](), k + " " + n.toISOString());
  }
});

test("local construction and setters match native across DST changes (gaps and repeats)", () => {
  for (let y = 2024; y <= 2032; y++) for (const m of [2, 9]) for (let d = 24; d <= 31; d++) for (let h = 0; h < 24; h++) for (const mi of [0, 30, 59]) {
    assert.equal(new RigaDate(y, m, d, h, mi).getTime(), new Date(y, m, d, h, mi).getTime(), `${y}-${m + 1}-${d} ${h}:${mi}`);
    const n = new Date(y, m, d, 12), r = new RigaDate(y, m, d, 12);
    n.setHours(h, mi, 0, 0); r.setHours(h, mi, 0, 0); assert.equal(r.getTime(), n.getTime());
    n.setDate(n.getDate() + 1); r.setDate(r.getDate() + 1); assert.equal(r.getTime(), n.getTime());
    n.setMinutes(n.getMinutes() + 95); r.setMinutes(r.getMinutes() + 95); assert.equal(r.getTime(), n.getTime());
    n.setDate(n.getDate() - 21); r.setDate(r.getDate() - 21); assert.equal(r.getTime(), n.getTime());
  }
});

test("clock and subclass behaviour", () => {
  const C = makeRigaDate(1234);
  assert.equal(new C().getTime(), 1234);
  assert.equal(C.now(), 1234);
  assert.ok(new C() instanceof Date);
  assert.equal(new C(new C(99)).getTime(), 99);
  assert.throws(() => new C("2026-01-01T00:00"));
  assert.equal(new C("2026-01-01T00:00:00Z").getTime(), Date.UTC(2026, 0, 1));
});
