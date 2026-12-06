// /world/tops: the radio tops of the "Pasaule" tab, made in the background (a cron, not a listener's browser and
// not on a request) from the whole Radio Browser directory, which sorts for us: clickcount is the clicks of the
// last 24 hours, clicktrend their change, votes the all-time votes. That is the directory's own audience, not the
// world's real listening. Every station in a top has been checked the way world.js checks a page (it answers with
// audio that a page on rgapp.page may read), six at a time; verdicts are kept so a later run asks only the new ones.
// One compact JSON in KV (env.RADIO): the stations once, the tops as lists of indices. (What RG itself listens to
// is behind the app's sign-in, so "for us" is worked out in the page from these tops: js/radio.js topsForUs.)
import { playable, directory } from "./world.js";

const PER_TOP = 20, CANDIDATES = 80, LANES = 6, MAX_CHECKS = 600, REFRESH_MS = 12 * 3600e3;
const OK_S = 3 * 86400, FAIL_S = 86400, SLOW_S = 3600;
const COUNTRIES = ["LT", "EE", "FI", "SE", "DE", "GB", "US", "FR"];
const GENRES = ["pop", "rock", "dance", "jazz", "classical", "hip hop", "chillout", "80s"];
// not music, or not for a ward's radio: left out of every top but a country's own
const SKIP = /\b(news|talk|sport|sports|religio\w*|christian|gospel|church|islam|quran|koran|bible|politic\w*|kids|children)\b|قرآن/i;
const BRAND_MAX = 2;   // one broadcaster's channels ("REYFM - #gaming", "REYFM - #hitsonly", ...) do not fill a top

const search = (q) => "/json/stations/search?" + new URLSearchParams({ hidebroken: "true", reverse: "true", limit: String(CANDIDATES), ...q });
export const TOPS = [
  { id: "hot", q: { order: "clickcount" } },
  { id: "rising", q: { order: "clicktrend" }, not: "hot" },   // what is rising and not at the top already
  { id: "loved", q: { order: "votes" } },
  { id: "lv", q: { order: "clickcount", countrycode: "LV" }, all: true },
  { id: "gems", q: { order: "votes", bitrateMin: "192", limit: "300" }, pick: gems },
  ...COUNTRIES.map((c) => ({ id: "c:" + c, q: { order: "clickcount", countrycode: c }, all: true })),
  ...GENRES.map((t) => ({ id: "g:" + t, q: { order: "clickcount", tag: t, tagExact: "true" } })),   // (a plain tag matches inside other tags: "jazz" gave Christmas radio)
];

// one station per name: "Radio X (128k)", "Radio X - AAC" and "Radio X" are the same station
export const nameKey = (name) => String(name || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/\((?:[^)]*\b(?:mp3|aac|kbps|\d{2,3}k|hq|hd)\b[^)]*)\)/g, " ").replace(/\b\d{2,3}\s?k(?:bps)?\b|\b(?:mp3|aac\+?|hq|hd|128|192|256|320)\b/g, " ")
  .replace(/[^a-z0-9Ѐ-ӿ]+/g, " ").trim();
const stream = (r) => r.url_resolved || r.url || "";
const brand = (name) => nameKey(name).split(" ").filter((w) => w.length > 1)[0] || "";
const usable = (r) => r && r.lastcheckok === 1 && /^https:\/\//i.test(stream(r)) && /^[a-f0-9-]{36}$/i.test(r.stationuuid || "") && String(r.name || "").trim();

// less known, but good: many votes for few clicks, at 192 kbps or more
function gems(rows) {
  const clicks = rows.map((r) => r.clickcount || 0).sort((a, b) => a - b), median = clicks[clicks.length >> 1] || 0;
  return rows.filter((r) => (r.clickcount || 0) <= median && (r.votes || 0) >= 20)
    .sort((a, b) => (b.votes || 0) / ((b.clickcount || 0) + 50) - (a.votes || 0) / ((a.clickcount || 0) + 50));
}

// The tops as { v, at, complete, stations, tops }. verdicts: { stream: [1|0|"?", untilSecond] }, read and updated here.
export async function buildTops({ fetcher, verdicts = {}, now = Date.now() }) {
  const second = Math.floor(now / 1000);
  for (const k of Object.keys(verdicts)) if (verdicts[k][1] < second) delete verdicts[k];
  let checks = 0, complete = true;
  const lists = await Promise.all(TOPS.map(async (top) => {
    const rows = await directory(search(top.q), fetcher);
    if (!rows) { complete = false; return { top, rows: [] }; }
    return { top, rows: top.pick ? top.pick(rows) : rows };
  }));
  const stations = [], index = new Map(), tops = [], taken = {};
  for (const { top, rows } of lists) {
    const seen = new Set(), brands = new Map(), not = taken[top.not] || new Set();
    const wanted = rows.filter((r) => {
      const k = nameKey(r.name), b = brand(r.name);
      if (!usable(r) || !k || not.has(k) || (!top.all && SKIP.test((r.tags || "") + " " + r.name))) return false;
      if (seen.has(k) || (brands.get(b) || 0) >= BRAND_MAX) return false;
      seen.add(k); brands.set(b, (brands.get(b) || 0) + 1); return true;
    });
    // down the ranking, six at a time, until the top is full
    const picked = [];
    for (let i = 0; i < wanted.length && picked.length < PER_TOP; i += LANES) {
      const batch = wanted.slice(i, i + LANES);
      const oks = await Promise.all(batch.map(async (r) => {
        const known = verdicts[stream(r)];
        if (known) return known[0] === 1;
        if (checks >= MAX_CHECKS) { complete = false; return false; }
        checks++;
        const ok = await playable(stream(r), fetcher);
        verdicts[stream(r)] = [ok === true ? 1 : ok === false ? 0 : "?", second + (ok === true ? OK_S : ok === false ? FAIL_S : SLOW_S)];
        return ok === true;
      }));
      batch.forEach((r, j) => { if (oks[j] && picked.length < PER_TOP) picked.push(r); });
    }
    const items = picked.map((r) => {
      if (!index.has(r.stationuuid)) {
        index.set(r.stationuuid, stations.length);
        stations.push([r.stationuuid, String(r.name).trim().slice(0, 80), /^[A-Z]{2}$/.test(r.countrycode) ? r.countrycode : "", stream(r), String(r.favicon || "").slice(0, 300),
          String(r.tags || "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 3).join(","), Number(r.bitrate) || 0, String(r.codec || "").slice(0, 12), r.hls === 1 ? 1 : 0]);
      }
      return index.get(r.stationuuid);
    });
    taken[top.id] = new Set(picked.map((r) => nameKey(r.name)));
    if (items.length) tops.push({ id: top.id, items });
  }
  return { v: 1, at: now, complete, checks, stations, tops };
}

// The cron: nothing to do while the tops are fresh; otherwise build, keep the verdicts, keep the tops (the last
// good ones stay, for up to three days, if this build got nothing or fewer tops).
export async function refreshTops(env, fetcher = fetch, now = Date.now()) {
  const kv = env && env.RADIO;
  if (!kv) return null;
  const last = JSON.parse((await kv.get("tops")) || "null");
  if (last && last.complete && now - last.at < REFRESH_MS) return last;
  const verdicts = JSON.parse((await kv.get("verdicts")) || "{}");
  const built = await buildTops({ fetcher, verdicts, now });
  await kv.put("verdicts", JSON.stringify(verdicts));
  if (!built.tops.length || (last && built.tops.length < last.tops.length && now - last.at < 3 * 86400e3)) return last;   // a poorer build (the directory half away) does not replace good tops
  await kv.put("tops", JSON.stringify(built));
  return built;
}

export async function handleTops(request, env, ctx, cors) {
  const reply = (body, status, seconds) => new Response(body, { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": seconds ? "public, max-age=" + seconds : "no-store", ...cors } });
  if (request.method !== "GET") return reply('{"error":"GET only"}', 405);
  const key = new Request("https://radio-proxy.cache/world-tops"), hit = await caches.default.match(key);
  if (hit) return reply(await hit.text(), 200, 900);
  const body = env.RADIO ? await env.RADIO.get("tops") : null;
  if (!body) return reply('{"error":"not ready"}', 503);
  ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { "cache-control": "public, max-age=900" } })));
  return reply(body, 200, 900);
}
