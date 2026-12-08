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

// 64x32, 4:2:0: light grey top left, green bottom left, blue on the right
const FX = Uint8Array.from(atob("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAgAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6IooooAKKKKAPkKiiiv0g+YCiiigCCiiivyg4wooooAnooor9XOwKKKKAP//Z"), (c) => c.charCodeAt(0)).buffer;
test("the Mica colours: 4 x 2 deep tones from the picture, in its x-mica header", async () => {
  const { micaColors } = await import("../src/mica.js");
  assert.deepEqual(micaColors(FX), ["#3b3b3b", "#3b3b3b", "#202e47", "#202e47", "#193521", "#193521", "#202e47", "#202e47"]);
  assert.equal(micaColors(new Uint8Array(5000).buffer), null);
  const env = { MINKA_EMOJI: kv() };
  env.MINKA_EMOJI.m.set("daily-image:2026-12-08", { v: FX, meta: { type: "image/jpeg" } });   // stored before the colours
  const r = await dailyImage(env, "2026-12-08", { "access-control-expose-headers": "x-minka-token" }, NOW, bing(false));
  assert.equal(r.headers.get("x-mica").split(" ").length, 8);
  assert.equal(r.headers.get("access-control-expose-headers"), "x-minka-token, x-mica");
  assert.equal(env.MINKA_EMOJI.m.get("daily-image:2026-12-08").meta.mica, r.headers.get("x-mica"));
});
