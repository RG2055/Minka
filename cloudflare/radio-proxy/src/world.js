// /world/search: a page of the Radio Browser directory with only the stations RG's radio can play.
// The directory calls a station working when its own servers reach it. RG's player reads the sound through the
// Web Audio graph (EQ, spectrum), so the stream must also allow cross-origin reading (CORS), which the directory
// does not check. The check runs here, once for everybody, not in each listener's browser when the list opens
// (the user: that loads the PC). Verdicts are remembered at the edge: playable 3 days, not playable 1 day, no
// answer in time 1 hour (a slow start is not a dead station).
const HOSTS = ["https://de1.api.radio-browser.info", "https://nl1.api.radio-browser.info", "https://at1.api.radio-browser.info"];
const ORIGIN = "https://rgapp.page", PAGE = 60, OK_TTL = 3 * 86400, FAIL_TTL = 86400, SLOW_TTL = 3600, PAGE_TTL = 300;
const MAX_CHECKS = 45, CHECK_MS = 3000;   // one request stays under the 50-subrequest limit of the free plan
// A Worker has 6 connections open at a time: 45 checks started together mostly waited in line and timed out before
// they began (20 of 41 stations survived instead of 36). So six at a time, each timed from its own start.
const LANES = 6, BUDGET_MS = 20000;   // (after the answer: a Worker may go on for 30 s)
const AUDIO = /^(audio\/|application\/(ogg|vnd\.apple\.mpegurl|x-mpegurl)|video\/mp2t)/i;

const verdictKey = (stream) => new Request("https://radio-proxy.cache/world-verdict2/" + encodeURIComponent(stream));

// The station's own answer to a browser on rgapp.page: an audio reply that this origin may read.
// true / false, or null when it did not answer in time (not a verdict on the station).
export async function playable(stream, fetcher) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), CHECK_MS);
  try {
    const res = await fetcher(stream, { headers: { origin: ORIGIN, accept: "*/*" }, redirect: "follow", signal: controller.signal });
    const allow = res.headers.get("access-control-allow-origin") || "", type = res.headers.get("content-type") || "";
    try { await res.body?.cancel(); } catch (_) {}
    return res.ok && (allow === "*" || allow === ORIGIN) && AUDIO.test(type);
  } catch (_) { return null; }
  finally { clearTimeout(timer); }
}

function query(params) {
  const q = new URLSearchParams({ hidebroken: "true", order: "clickcount", reverse: "true", limit: String(PAGE) });
  const offset = Math.max(0, Math.min(100000, Number(params.get("offset")) || 0));
  q.set("offset", String(offset));
  const country = params.get("countrycode") || "", tag = params.get("tag") || "", name = params.get("name") || "", bitrate = Number(params.get("bitrateMin"));
  if (/^[A-Z]{2}$/.test(country)) q.set("countrycode", country);
  if (tag) q.set("tag", tag.slice(0, 60));
  if (name.trim()) q.set("name", name.trim().slice(0, 100));
  if ([128, 192, 256].includes(bitrate)) q.set("bitrateMin", String(bitrate));
  return q;
}

// A region is a list of country codes, sent by the page (its table: REGION_CODES in js/radio.js).
const regionCodes = (params) => { const v = params.get("countries") || ""; return /^[A-Z]{2}(,[A-Z]{2}){1,99}$/.test(v) ? v : ""; };

export async function directory(path, fetcher) {
  for (const host of HOSTS) {
    try {
      const res = await fetcher(host + path, { headers: { "user-agent": "rg-radio/1.0", accept: "application/json" } });
      if (!res.ok) continue;
      const rows = await res.json();
      if (Array.isArray(rows)) return rows;
    } catch (_) { /* the next mirror */ }
  }
  return null;
}

// The directory cannot filter by several countries, so a region's page is read out of it: the same query and
// order, 2000 rows at a time (0.5 s), keeping the region's rows until a page is full. Europe is 4 rows in 10 and
// fills from the first read; Oceania is 1 in 100, so three more reads go out together. `next` is where the
// following page starts reading (the page sends it back as offset), so nothing is read twice.
const SCAN = 2000, SCAN_STEPS = [1, 3];
async function regionRows(q, codes, fetcher) {
  const want = new Set(codes.split(",")), out = [];
  let at = Number(q.get("offset"));
  q.set("limit", String(SCAN)); q.set("is_https", "true");
  for (const width of SCAN_STEPS) {
    const parts = await Promise.all(Array.from({ length: width }, (_, i) => { const p = new URLSearchParams(q); p.set("offset", String(at + i * SCAN)); return directory("/json/stations/search?" + p, fetcher); }));
    for (const rows of parts) {
      if (!rows) return out.length || at > Number(q.get("offset")) ? { rows: out, next: at, hasNext: true } : null;
      for (let i = 0; i < rows.length; i++) {
        if (!want.has(rows[i].countrycode)) continue;
        out.push(rows[i]);
        if (out.length === PAGE) return { rows: out, next: at + i + 1, hasNext: i + 1 < rows.length || rows.length === SCAN };
      }
      if (rows.length < SCAN) return { rows: out, next: at + rows.length, hasNext: false };
      at += SCAN;
    }
  }
  return { rows: out, next: at, hasNext: true };
}

// { rows, hasNext, complete }: the directory's page at once, less the stations already known not to play. A
// station with no verdict yet stays in the page (as it always was) and is checked after the answer has gone, so
// nobody waits for checks (the user: the list got slow, 4-7 s a page) and the next reader gets the cleaner page.
export async function worldPage(params, { fetcher, cache, waitUntil, now = Date.now }) {
  const codes = regionCodes(params), scan = codes ? await regionRows(query(params), codes, fetcher) : null;
  const rows = codes ? scan && scan.rows : await directory("/json/stations/search?" + query(params), fetcher);
  if (!rows) return null;
  const https = rows.filter((r) => r && r.lastcheckok === 1 && /^https:\/\//i.test(r.url_resolved || r.url || ""));
  const stream = (r) => r.url_resolved || r.url;
  const known = await Promise.all(https.map(async (r) => { const hit = await cache.match(verdictKey(stream(r))); return hit ? await hit.text() : ""; }));
  const todo = https.filter((_, i) => !known[i]).slice(0, MAX_CHECKS), started = now();
  let next = 0;
  const lane = async () => {
    while (next < todo.length && now() - started < BUDGET_MS) {
      const url = stream(todo[next++]), ok = await playable(url, fetcher);
      await cache.put(verdictKey(url), new Response(ok === true ? "1" : ok === false ? "0" : "?", { headers: { "cache-control": "public, max-age=" + (ok === true ? OK_TTL : ok === false ? FAIL_TTL : SLOW_TTL) } }));
    }
  };
  if (todo.length) waitUntil(Promise.all(Array.from({ length: LANES }, lane)));
  return { rows: https.filter((_, i) => known[i] !== "0"), hasNext: scan ? scan.hasNext : rows.length === PAGE, complete: !todo.length, ...(scan && { next: scan.next }) };
}

export async function handleWorld(request, ctx, cors) {
  const url = new URL(request.url), cache = caches.default;
  const reply = (body, status, seconds) => new Response(body, { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": seconds ? "public, max-age=" + seconds : "no-store", ...cors } });
  if (request.method !== "GET") return reply('{"error":"GET only"}', 405);
  const q = query(url.searchParams), pageKey = new Request("https://radio-proxy.cache/world-page2/" + q + "&in=" + regionCodes(url.searchParams));
  const hit = await cache.match(pageKey);
  if (hit) return reply(await hit.text(), 200, PAGE_TTL);
  const page = await worldPage(url.searchParams, { fetcher: fetch, cache, waitUntil: (p) => ctx.waitUntil(p) });
  if (!page) return reply('{"error":"directory unavailable"}', 502);
  const body = JSON.stringify(page);
  if (!page.complete) return reply(body, 200);   // not kept: the next request goes on with the stations left
  ctx.waitUntil(cache.put(pageKey, new Response(body, { headers: { "cache-control": "public, max-age=" + PAGE_TTL } })));
  return reply(body, 200, PAGE_TTL);
}
