import test from "node:test";
import assert from "node:assert/strict";
const { shiftDay, dailyImage } = await import("../src/daily-image.js");

test("the duty day turns at 08:00 Riga, winter and summer", () => {
  assert.equal(shiftDay(Date.UTC(2026, 11, 8, 5, 59)), "2026-12-07");   // 07:59 EET
  assert.equal(shiftDay(Date.UTC(2026, 11, 8, 6, 0)), "2026-12-08");    // 08:00 EET
  assert.equal(shiftDay(Date.UTC(2026, 6, 8, 4, 59)), "2026-07-07");    // 07:59 EEST
  assert.equal(shiftDay(Date.UTC(2026, 6, 8, 5, 0)), "2026-07-08");
});

function kv() {
  const m = new Map();
  return { m,
    async get(k) { return m.has(k) ? m.get(k).v : null; },
    async getWithMetadata(k) { return m.has(k) ? { value: m.get(k).v, metadata: m.get(k).meta } : { value: null, metadata: null }; },
    async put(k, v, o) { m.set(k, { v, meta: o && o.metadata }); } };
}
const NOW = Date.UTC(2026, 11, 8, 9);
const jpeg = new Uint8Array(5000).buffer;
const bing = (ok = true) => async (url) => {
  if (!ok) throw new Error("down");
  if (url.includes("HPImageArchive")) return Response.json({ images: [{ startdate: "20261208", urlbase: "/th?id=OHR.Tree_EN-GB1", copyright: "Tree (c) X" }] });
  assert.match(url, /OHR\.Tree_EN-GB1_1920x1080\.jpg&w=640&h=256/);
  return new Response(jpeg, { headers: { "content-type": "image/jpeg" } });
};

test("first ask takes Bing's picture and keeps it; then KV answers", async () => {
  const env = { MINKA_EMOJI: kv() };
  const r = await dailyImage(env, "2026-12-08", {}, NOW, bing());
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /immutable/);
  assert.equal(await env.MINKA_EMOJI.get("daily-image:last"), "2026-12-08");
  const again = await dailyImage(env, "2026-12-08", {}, NOW, bing(false));
  assert.equal(again.status, 200);
  assert.equal((await again.arrayBuffer()).byteLength, 5000);
});

test("Bing down or a future day: sent to the last good day, briefly cached", async () => {
  const env = { MINKA_EMOJI: kv() };
  await dailyImage(env, "2026-12-08", {}, NOW, bing());
  const r = await dailyImage(env, "2026-12-09", {}, NOW, bing());
  assert.equal(r.status, 307);
  assert.equal(r.headers.get("location"), "/daily-image/2026-12-08");
  assert.doesNotMatch(r.headers.get("cache-control"), /immutable/);
  const empty = await dailyImage({ MINKA_EMOJI: kv() }, "2026-12-08", {}, NOW, bing(false));
  assert.equal(empty.status, 404);
  assert.equal((await dailyImage(env, "2026-1x-08", {}, NOW, bing())).status, 400);
});
