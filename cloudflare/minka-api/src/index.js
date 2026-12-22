function nsTtl(dateStr) {
  const [dd, mm, yy] = dateStr.split(".").map(Number);
  const exp = new Date(Date.UTC(yy, mm - 1, dd + 1, 6, 0, 0));
  const ttl = Math.floor((exp.getTime() - Date.now()) / 1000);
  return Math.max(ttl, 120);
}

function cleanNsDate(value) {
  if (typeof value !== "string") return "";
  const match = value.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return "";
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 2020 || year > 2100) return "";
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  return `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.${year}`;
}

function cleanNsName(value) {
  if (typeof value !== "string") return "";
  const name = value.trim().replace(/\s+/g, " ");
  if (!name || name.length > 64 || /[<>&"'`\\\u0000-\u001f\u007f]/.test(name)) return "";
  return name;
}

function cleanNsOrder(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];
  for (const entry of value.slice(0, 16)) {
    const name = cleanNsName(entry);
    const key = name.toLocaleUpperCase("lv-LV");
    if (!name || seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}

function cleanNightRevision(value, now) {
  if (!value || typeof value !== 'object') return null;
  const order = cleanNsOrder(value.order);
  if (order.length < 2 || order.length > 8 || order.length !== value.order?.length) return null;
  const sh = Number(value.sh), ei = Number(value.ei), from = Number(value.from);
  // start: whole 5 minutes 22:00–02:00 (hours); end: preset 0–2 or own time in minutes after midnight 06:00–09:00 (night-plan-history.js)
  const sm = sh * 60;
  if (!Number.isFinite(sm) || Math.abs(sm - Math.round(sm)) > 1e-6 || Math.round(sm) % 5 || !(sh >= 22 && sh < 24 || sh >= 0 && sh <= 2)) return null;
  if (![0, 1, 2].includes(ei) && !(Number.isInteger(ei) && ei >= 360 && ei <= 540 && ei % 5 === 0)) return null;
  if (!Number.isFinite(from) || from <= 0) return null;
  return { order, sh, ei, from: Math.min(from, now) };
}
function sameNightPlan(a, b) {
  return a && b && a.sh === b.sh && a.ei === b.ei && JSON.stringify(a.order) === JSON.stringify(b.order);
}
function mergeNightHistory(previous, incoming, current, now) {
  const history = [];
  const source = previous?.revisions?.length ? previous.revisions : previous ? [{...previous, from:previous.savedAt}] : [];
  for (const raw of source) { const r=cleanNightRevision(raw,now); if(r)history.push(r); }
  // Retain offline changes after the last server-known revision. Earlier client
  // history cannot overwrite periods already recorded by this server.
  for (const raw of Array.isArray(incoming)?incoming:[]) {
    const r=cleanNightRevision(raw,now);
    if(r && (!history.length || r.from>history[history.length-1].from) && !sameNightPlan(history[history.length-1],r)) history.push(r);
  }
  if(!sameNightPlan(history[history.length-1],current)) history.push({...current,from:now});
  return history;
}

function cleanNsSavedAt(value) {
  const now = Date.now();
  const timestamp = Math.trunc(Number(value));
  if (!Number.isFinite(timestamp) || timestamp <= 0) return now;
  return Math.min(timestamp, now + 5 * 60 * 1000);
}

const BED_CARE_KEY = "bed-care:v1";
const BED_CARE_ITEMS = new Set(["all"]);

function cleanBedCareItem(value) {
  const item = typeof value === "string" ? value.trim() : "";
  return BED_CARE_ITEMS.has(item) ? item : "";
}

function cleanBedCareState(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const items = {};
  for (const item of BED_CARE_ITEMS) {
    const raw = source[item];
    const changedAt = Math.trunc(Number(raw && typeof raw === "object" ? raw.changedAt : raw));
    const rawUpdatedAt = Math.trunc(Number(raw && typeof raw === "object" ? raw.updatedAt : changedAt));
    if (Number.isFinite(changedAt) && changedAt > 0) {
      items[item] = {
        changedAt,
        updatedAt: Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0 ? rawUpdatedAt : changedAt,
      };
    }
  }
  return items;
}

async function readBedCare(env) {
  try {
    const raw = await env.MINKA_EMOJI.get(BED_CARE_KEY);
    return cleanBedCareState(raw ? JSON.parse(raw) : {});
  } catch {
    return {};
  }
}

const PAIR_TTL_SECONDS = 120;
const PAIR_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createPairCode() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) code += PAIR_ALPHABET[byte & 31];
  return code;
}

async function hashPairCode(code) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function pairDatabase(env) {
  return typeof env.DB.withSession === "function" ? env.DB.withSession("first-primary") : env.DB;
}

async function ensurePairSchema(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS pair_codes (
      code_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL,
      used_at INTEGER
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS pair_codes_expiry_idx ON pair_codes(expires_at)").run();
}

const SKINS_KEY = "skins:v1";
const SKIN_ART_PREFIX = "skin-art::";
const SKIN_ART_MAX_BYTES = 96 * 1024;
const SKY_ART_TTL = 60 * 86400;              // drawings in the comments and the mood sky
const SKIN_ART_ID_RE = /^[a-f0-9]{32}$/;
// Finished card effects (js/dither-core.js): one PNG per picture + effect +
// size + colours, named by a SHA-256 of that description. Made once on any
// device, then fetched instead of computed again. Unused ones expire.
const FX_PREFIX = "fx::";
const FX_HASH_RE = /^[a-f0-9]{64}$/;
const FX_MAX_BYTES = 600 * 1024;
const FX_MAX_SIDE = 2400;
const FX_TTL_SECONDS = 60 * 86400;
const SKIN_PART_RE = /^(img:[\w-]{1,40}|art:[a-f0-9]{32}|grad:[a-z]{1,16}|emo:[bcp][0-3]m?-(?:[0-9a-f]{2,6}(?:\.[0-9a-f]{2,6}){0,9}|x(?:[rb]\d{2}|[na][0-9a-z]{2}))|hue:\d{1,3},\d{1,3},\d{1,3}|txt:\d{1,3},\d{1,3},\d{1,3}|num:\d{1,3},\d{1,3},\d{1,3}|na:(0(\.\d{1,2})?|1)|em:(0(\.\d{1,2})?|1)|emn:[01]|es:[sbw]|te:[fgoh]|nf:[cnzrbkadlpeCNZRBKADLPE]|ez:(?:[123]|[6-9]\d|[1-3]\d\d)|dp:0|fx:[a-z]{1,12}|fxs:[0-3](\.\d{1,2})?|fp:\d{1,2},\d{1,2}|tm:(?:[a-h][1-3][1-3]|[p-t]11)|bd:[a-z]{2,12}|bp:\d{1,2}|bq:\d{1,2}|sf:[a-z](?:-[a-z0-9-]{1,40})?|fa:-?\d{1,2},\d{7,9}|av:1|ad:[a-z0-9-]{1,40},(?:[3-9]\d|1\d\d|200),[lr],-?(?:1000|[0-9]{1,3}),-?(?:1000|[0-9]{1,3}))$/;

function cleanSkinWorker(value) {
  if (typeof value !== "string") return "";
  const worker = value.trim().replace(/\s+/g, " ").toUpperCase();
  return worker.length >= 1 && worker.length <= 64 ? worker : "";
}

function cleanEmojiWorker(value) {
  if (typeof value !== "string") return "";
  const worker = value.trim().replace(/\s+/g, " ");
  if (!worker || worker.length > 64 || /[<>&"'`\\\u0000-\u001f\u007f]/.test(worker)) return "";
  return worker;
}

// PIN-protected cards: the owner can lock their card's emoji and look so that
// only they change it, signed in with the same PIN profile as the radio
// (lacitis-api sessions, which end at the next 08:00 handover).
const LACITIS_SESSION_URL = "https://lacitis-api.gamernr1elite.workers.dev/dezura/v2/session";
const cardLockKey = (name) => String(name || "").normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("lv-LV");
let cardLocksTable = null;
function ensureCardLocks(env) {
  cardLocksTable ||= env.DB.prepare("CREATE TABLE IF NOT EXISTS card_locks (worker TEXT PRIMARY KEY, updated_at INTEGER NOT NULL)").run()
    .catch((error) => { cardLocksTable = null; throw error; });
  return cardLocksTable;
}
async function isCardLocked(env, worker) {
  if (!env.DB) return false; // no lock store, no locks
  await ensureCardLocks(env);
  return !!(await env.DB.prepare("SELECT 1 AS hit FROM card_locks WHERE worker = ?1").bind(cardLockKey(worker)).first());
}
// The signed-in person's name, or "" (bad, expired or unknown session).
async function mediaSessionName(env, token) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ""))) return "";
  try {
    const req = new Request(LACITIS_SESSION_URL, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionToken: token })
    });
    // Service binding: a workers.dev Worker cannot fetch another one of the same account.
    const res = await (env.LACITIS ? env.LACITIS.fetch(req) : fetch(req, { signal: AbortSignal.timeout(8000) }));
    if (!res.ok) return "";
    const data = await res.json();
    return data && data.ok && data.session && typeof data.session.name === "string" ? data.session.name : "";
  } catch (_error) {
    return "";
  }
}
async function ownsCard(env, token, worker) {
  const name = await mediaSessionName(env, token);
  return !!name && cardLockKey(name) === cardLockKey(worker);
}
async function cardLockDenied(request, env, worker, token) {
  if (!(await isCardLocked(env, worker)) || await ownsCard(env, token, worker)) return null;
  return json(request, { ok: false, error: "locked" }, 423);
}

function cleanEmojiValue(value) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const emoji = value.trim();
  if (!emoji || emoji.length > 64 || /[<>&"'`\\\u0000-\u001f\u007f]/.test(emoji)) return undefined;
  return emoji;
}

// wf: is a compact, versioned card layout, never CSS or executable markup.
function validCardFacePart(part) {
  if (!part.startsWith("wf:")) return false;
  const a = part.slice(3).split("~");
  const coffee = a.length === 20 && a[0] === "3";
  // v4 adds per-element colours (hex or "-" per element) and a full-tint strength;
  // v5 adds each element's plate (one digit 0-4 per element).
  // v6 adds each text element's own font (0 = the card's, x = usual, or a font letter).
  const fonted = a.length === 24 && a[0] === "6";
  const plated = (a.length === 23 && a[0] === "5") || fonted;
  const colored = (a.length === 22 && a[0] === "4") || plated;
  if (!((a.length === 17 && a[0] === "1") || (a.length === 18 && a[0] === "2") || coffee || colored) || !/^[0-9a-g]$/.test(a[1]) || !/^[a-f0-9]{6}$/.test(a[2])) return false;
  if ((coffee || colored) && (!/^[01]$/.test(a[18]) || !/^[0-2]$/.test(a[19]))) return false;
  if (plated && !/^[0-4]{10}$/.test(a[22])) return false;
  if (fonted && !/^[0xcnzrbkadlpe]{10}$/.test(a[23])) return false;
  const integer = (s, min, max) => /^(0|[1-9]\d{0,2})$/.test(s) && Number(s) >= min && Number(s) <= max;
  if (colored) {
    const look = a[21].split(",");
    if (!/^(-|[a-f0-9]{6})(,(-|[a-f0-9]{6})){9}$/.test(a[20]) || look.length !== 5 || !/^[0-3]$/.test(look[0])
      || !integer(look[1], 0, 360) || !integer(look[2], 0, 100) || !/^[01]$/.test(look[3]) || !/^[0-2]$/.test(look[4])) return false;
  }
  if (!integer(a[3],0,23) || !integer(a[4],0,8) || !integer(a[5],0,100) || !integer(a[6],0,100) || !integer(a[7],100,180)) return false;
  return a.slice(8, (coffee || colored) ? 18 : a.length).every((part, index) => {
    const p = part.split(",");
    return p.length === 4 && integer(p[0],5,95) && integer(p[1],5,95) && integer(p[2],50,index === 0 ? 300 : 170)
      && /^[01]$/.test(p[3]);
  });
}

function cleanSkinValue(value) {
  // A full look: picture, colours, effect, layout (wf:), up to three decorations and the
  // bed's linen, pillow and toy: up to 21 parts, well under 1200 characters.
  if (typeof value !== "string" || value.length > 1200) return "";
  const skin = value.trim();
  const parts = skin.split(";");
  // One optional centre-card finish, separate from the legacy wf: layout.
  const finishes = parts.filter(part => part.startsWith("u2:"));
  if (finishes.length > 1 || parts.length - finishes.length > 24 || parts.filter(part => part.startsWith("wf:")).length > 1 || parts.filter(part => part.startsWith("dp:")).length > 1
    || parts.some((part) => !SKIN_PART_RE.test(part) && !/^u2:[0gm][0ho]s?$/.test(part) && !validCardFacePart(part))) return "";
  return skin;
}

function skinArtId(skin) {
  const match = String(skin || "").match(/(?:^|;)art:([a-f0-9]{32})(?:;|$)/);
  return match ? match[1] : "";
}

function replaceSkinBackground(skin, backgroundPart) {
  const parts = String(skin || "").split(";").filter(Boolean);
  const rest = parts.filter((part) => !/^(?:img|art|grad|hue):/.test(part));
  return [backgroundPart, ...rest].join(";");
}

function createSkinArtId() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function ascii(bytes, offset, length) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function pngDimensions(buffer) {
  const b = new Uint8Array(buffer);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 33 || sig.some((v, i) => b[i] !== v) || ascii(b, 12, 4) !== "IHDR") return null;
  const dv = new DataView(buffer);
  return { width: dv.getUint32(16), height: dv.getUint32(20) };
}

function webpDimensions(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return null;
  const type = ascii(bytes, 12, 4);
  if (type === "VP8X") {
    return {
      width: 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16),
      height: 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16)
    };
  }
  if (type === "VP8 " && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return {
      width: (bytes[26] | (bytes[27] << 8)) & 0x3fff,
      height: (bytes[28] | (bytes[29] << 8)) & 0x3fff
    };
  }
  if (type === "VP8L" && bytes.length >= 25 && bytes[20] === 0x2f) {
    return {
      width: 1 + bytes[21] + ((bytes[22] & 0x3f) << 8),
      height: 1 + (bytes[22] >> 6) + (bytes[23] << 2) + ((bytes[24] & 0x0f) << 10)
    };
  }
  return null;
}

async function readSkins(env, strict = false) {
  try {
    const raw = await env.MINKA_EMOJI.get(SKINS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    if (strict) throw error;
    return {};
  }
}

// The Apps Script web apps answer only callers that know APPS_SCRIPT_KEY (a
// Script Property there, a secret here), so their URLs alone no longer expose
// names. Without the secret the URL is used as before.
function appsScriptUrl(base, env, params) {
  const url = new URL(base);
  if (env.APPS_SCRIPT_KEY) url.searchParams.set("key", env.APPS_SCRIPT_KEY);
  for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, v);
  return url.toString();
}

function hint(env, ctx, topic, channel = "bolus") {
  if (env.BOLUS_LIVE) ctx.waitUntil(Promise.resolve()
    .then(() => env.BOLUS_LIVE.getByName(channel).changed(topic))
    .catch(() => console.warn("Live notification unavailable")));
}

async function nightState(env, date, kind, known) {
  if (env.NIGHT_D1 === "1") {
    const row = await env.DB.prepare(`
      SELECT revision, CASE WHEN revision = ?3 THEN NULL ELSE body END AS body
      FROM night_state WHERE date = ?1 AND kind = ?2 AND expires > ?4
    `).bind(date, kind, known || "", Date.now()).first();
    if (row) return { rev: row.revision, value: row.body ? JSON.parse(row.body) : null };
  }
  // Existing KV keys expire on their original schedule. Never write back a
  // stale KV snapshot over a versioned D1 row.
  const key = (kind === "order" ? "ns::" : "nsrooms::") + date;
  const raw = await env.MINKA_EMOJI.get(key);
  return { rev: "0", value: raw ? JSON.parse(raw) : {} };
}

async function commitNight(env, ctx, date, kind, value, previous, ttl) {
  const db = env.DB, plan = kind === "order";
  const revision = crypto.randomUUID();
  const now = Date.now();
  const row = { date, savedAt: value.savedAt, order: value.order || [], sh: value.sh || 0,
    ei: value.ei || 0, beds: value.beds || {}, source: "cloudflare" };
  // All statements are guarded by the writer's unique revision. A losing
  // writer cannot append statistics, invalidate V17 or send a notification.
  const tx = [
    db.prepare(`INSERT INTO night_state(date,kind,revision,body,expires)
      SELECT ?1,?2,?3,?4,?5 WHERE ?6 = '0' OR EXISTS (
        SELECT 1 FROM night_state WHERE date=?1 AND kind=?2 AND revision=?6)
      ON CONFLICT(date,kind) DO UPDATE SET revision=excluded.revision,
        body=excluded.body, expires=excluded.expires
      WHERE night_state.revision=?6 OR (night_state.expires<=?7 AND ?6='0')`)
      .bind(date,kind,revision,JSON.stringify(value),now + ttl * 1000,previous,now),
    db.prepare(`INSERT INTO night_stats_log(date,saved_at,order_json,sh,ei,beds_json,source)
      SELECT ?1,?2,?3,?4,?5,?6,'cloudflare' FROM night_state
      WHERE date=?1 AND kind=?7 AND revision=?8`)
      .bind(date,row.savedAt,JSON.stringify(row.order),row.sh,row.ei,JSON.stringify(row.beds),kind,revision)
  ];
  const dirty = "edited:" + revision;
  if (plan) {
    await ensureUpstreamCache(db);
    tx.push(db.prepare(`INSERT INTO upstream_cache(key, hash, lock_until)
      SELECT ?1,?2,?3 FROM night_state WHERE date=?4 AND kind='order' AND revision=?5
      ON CONFLICT(key) DO UPDATE SET hash=excluded.hash, lock_until=excluded.lock_until`)
      .bind(FATIGUE_KEY,dirty,now + FATIGUE_LEASE_MS,date,revision));
  }
  const [write] = await db.batch(tx);
  if (!write.meta.changes) return null;
  hint(env,ctx,kind + ":" + date);
  ctx.waitUntil(archiveNight(env,row));
  if (plan) ctx.waitUntil(refreshFatigue(env, {dirty, date, plan:value})
    .then(ready => { if (ready && env.BOLUS_LIVE) return env.BOLUS_LIVE.getByName("bolus").changed("fatigue"); })
    .catch(() => console.warn("Night model refresh pending")));
  return revision;
}

// Night plans and bed layouts are logged in D1 (night_stats_log) and the
// statistics are computed from it; the sheet keeps receiving a copy as an
// archive, as it did when it was the only store.
async function pushNightStats(env, payload, savedPlan) {
  const row = {
    date: payload.date || "",
    savedAt: payload.savedAt || Date.now(),
    order: Array.isArray(payload.order) ? payload.order : [],
    sh: typeof payload.sh === "number" ? payload.sh : 0,
    ei: typeof payload.ei === "number" ? payload.ei : 0,
    beds: payload.beds && typeof payload.beds === "object" ? payload.beds : {},
    source: "cloudflare"
  };
  try {
    if (env.DB) {
      const append = env.DB.prepare(`
        INSERT INTO night_stats_log (date, saved_at, order_json, sh, ei, beds_json, source)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
      `).bind(row.date, row.savedAt, JSON.stringify(row.order), row.sh, row.ei, JSON.stringify(row.beds), row.source);
      // A time-only edit also carries the full order. Bed moves affect statistics only.
      if (row.order.length) {
        const dirty = "edited:" + crypto.randomUUID();
        await ensureUpstreamCache(env.DB);
        // Reserve the first refresh for the writer, which has the exact KV payload.
        await env.DB.batch([append, env.DB.prepare(`
          INSERT INTO upstream_cache (key, hash, lock_until)
          SELECT ?1, ?2, ?3 WHERE NOT EXISTS (
            SELECT 1 FROM night_stats_log WHERE date = ?4 AND saved_at > ?5 AND order_json <> '[]'
          )
          ON CONFLICT(key) DO UPDATE SET hash = excluded.hash, lock_until = excluded.lock_until
        `).bind(FATIGUE_KEY, dirty, Date.now() + FATIGUE_LEASE_MS, row.date, row.savedAt)]);
        await refreshFatigue(env, { dirty, date: row.date, plan: savedPlan })
          .catch((error) => console.error(JSON.stringify({ message: "Fatigue precompute failed", error: String(error) })));
      } else {
        await append.run();
      }
    }
  } catch (err) {
    console.error(JSON.stringify({ message: "NS stats log failed", error: String(err) }));
  }
  await archiveNight(env,row);
}

async function archiveNight(env,row) {
  try {
    if (!env.NS_STATS_URL) return;
    await fetch(appsScriptUrl(env.NS_STATS_URL, env), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(row)
    });
  } catch (err) {
    console.error(JSON.stringify({ message: "NS stats push failed", error: String(err) }));
  }
}

// Migration 0012 changes the revision on every log mutation. A slow reader
// can return its snapshot but cannot republish it over a newer revision.
async function nightStatsBody(db, check) {
  const snapshot = await db.prepare(`
    SELECT revision, body IS NOT NULL AS ready,
      CASE WHEN 'h1-' || revision = ?1 THEN NULL ELSE body END AS body
    FROM night_stats_cache WHERE id = 1
  `).bind(check?.known || "")
    .first().catch(() => null); // The log also works before the cache migration.
  if (snapshot?.ready) {
    if (check) check.rev = "h1-" + snapshot.revision;
    return snapshot.body;
  }
  const rows = await db.prepare(
    "SELECT date, saved_at, order_json, beds_json FROM night_stats_log ORDER BY id"
  ).all();
  const { computeNightStats } = await import("./night-stats.js");
  const body = JSON.stringify(computeNightStats(rows.results || []));
  if (snapshot) {
    const saved = await db.prepare("UPDATE night_stats_cache SET body = ?1 WHERE id = 1 AND revision = ?2 AND body IS NULL")
      .bind(body, snapshot.revision).run().catch(() => console.warn("Night statistics cache write failed"));
    if (check && saved?.meta?.changes === 1) check.rev = "h1-" + snapshot.revision;
  }
  return body;
}

/* ── Schedule copy ──────────────────────────────────────────────────────
   The schedule itself stays in Google Sheets (colleagues edit it there); the
   Apps Script reply takes ~8 s. The cron (every 2 min) and any request that
   finds the copy older than SCHEDULE_REFRESH_MS fetch it again in the
   background. A reply replaces the copy only when it is complete, so a
   half-saved sheet or a Google outage keeps the last good schedule. */
const SCHEDULE_KEY = "schedule";
const SCHEDULE_REFRESH_MS = 90 * 1000;
const SCHEDULE_MAX_AGE_MS = 30 * 60 * 1000;
const SCHEDULE_LOCK_MS = 45 * 1000;

async function ensureUpstreamCache(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS upstream_cache (
      key TEXT PRIMARY KEY,
      body TEXT,
      hash TEXT,
      fetched_at INTEGER NOT NULL DEFAULT 0,
      changed_at INTEGER NOT NULL DEFAULT 0,
      lock_until INTEGER NOT NULL DEFAULT 0,
      last_error TEXT
    )
  `).run();
}

// A reply counts only if it has the radiographers with at least one full
// month of days that actually lists people.
function validSchedule(data) {
  if (!data || typeof data !== "object" || data.success !== true) return false;
  const tech = data.radiographers;
  if (!tech || typeof tech !== "object" || Array.isArray(tech)) return false;
  const months = Object.values(tech).filter(Array.isArray);
  if (!months.some((days) => days.length >= 28 && days.some((d) => d && Array.isArray(d.workers) && d.workers.length))) return false;
  const docs = data.radiologists;
  return docs === undefined || (docs && typeof docs === "object" && !Array.isArray(docs));
}

// A sheet tab duplicated in Google ("Copy of Decembris 26", "Kopija …") parses
// as the same month and its stale days were merged in front of the real ones.
const SHEET_COPY = /^\s*(copy of|kopija|kopēt)\b/i;
function dropSheetCopies(data) {
  const clean = (months) => months && typeof months === "object" && !Array.isArray(months)
    ? Object.fromEntries(Object.entries(months).filter(([name]) => !SHEET_COPY.test(name)))
    : months;
  return { ...data, radiographers: clean(data.radiographers), radiologists: clean(data.radiologists) };
}

async function scheduleHash(data) {
  const text = JSON.stringify([data.radiographers, data.radiologists ?? null]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function readScheduleSnapshot(env, known) {
  const row = await env.DB.prepare("SELECT hash, CASE WHEN hash = ?2 THEN NULL ELSE body END AS body, fetched_at FROM upstream_cache WHERE key = ?1 AND body IS NOT NULL")
    .bind(SCHEDULE_KEY,known || null).first();
  if (row && known && row.hash === known) return {same:true, hash:row.hash, fetchedAt:row.fetched_at, age:Math.max(0, Math.round((Date.now()-row.fetched_at)/1000))};
  if (!row || !row.body) return null;
  const data = JSON.parse(row.body);
  if (!validSchedule(data)) return null;
  return { data, hash:row.hash, age: Math.max(0, Math.round((Date.now() - Number(row.fetched_at || 0)) / 1000)), fetchedAt: Number(row.fetched_at || 0) };
}

async function refreshSchedule(env) {
  if (!env.SOURCE_URL || !env.DB) return false;
  const db = env.DB;
  await ensureUpstreamCache(db);
  const now = Date.now();
  // One refresh at a time across cron and requests, so Google is not asked
  // by every open device at once; a crashed refresh frees the lock in 45 s.
  const claim = await db.prepare(`
    INSERT INTO upstream_cache (key, lock_until) VALUES (?1, ?2)
    ON CONFLICT(key) DO UPDATE SET lock_until = excluded.lock_until WHERE upstream_cache.lock_until < ?3
  `).bind(SCHEDULE_KEY, now + SCHEDULE_LOCK_MS, now).run();
  if (Number(claim?.meta?.changes || 0) !== 1) return false;
  try {
    const upstream = await fetch(appsScriptUrl(env.SOURCE_URL, env), { headers: { accept: "application/json" }, signal: AbortSignal.timeout(40000) });
    if (!upstream.ok) throw new Error("upstream status " + upstream.status);
    const text = await upstream.text();
    const data = JSON.parse(text);
    if (!validSchedule(data)) throw new Error("incomplete schedule reply");
    const hash = await scheduleHash(data);
    const done = Date.now();
    const published = await db.prepare(`
      UPDATE upstream_cache
      SET body = ?2, hash = ?3, fetched_at = ?4,
          changed_at = CASE WHEN hash IS ?3 THEN changed_at ELSE ?4 END,
          lock_until = 0, last_error = NULL
      WHERE key = ?1
      RETURNING changed_at
    `).bind(SCHEDULE_KEY, text, hash, done).first();
    if (published?.changed_at === done && env.BOLUS_LIVE) {
      try { await env.BOLUS_LIVE.getByName("bolus").changed("schedule"); }
      catch (_) { /* normal revalidation remains available */ }
    }
    return true;
  } catch (error) {
    console.error(JSON.stringify({ message: "Schedule refresh failed", error: String(error) }));
    await db.prepare("UPDATE upstream_cache SET lock_until = 0, last_error = ?2 WHERE key = ?1")
      .bind(SCHEDULE_KEY, String(error).slice(0, 200)).run().catch(() => {});
    return false;
  }
}

async function serveScheduleSnapshot(env, ctx, knownCarryovers, known) {
  if (!env.DB || !ctx || typeof ctx.waitUntil !== "function") return null;
  try {
    // A missing table (first run) or unreadable row counts as "no copy yet".
    let snap = await readScheduleSnapshot(env, known).catch(() => null);
    if (!snap || Date.now() - snap.fetchedAt > SCHEDULE_MAX_AGE_MS) {
      // No copy yet, or the cron has not run for a while: give Google a
      // normal reply time to refresh it; an old copy still beats an error.
      const refresh = refreshSchedule(env);
      ctx.waitUntil(refresh);
      await Promise.race([refresh, new Promise((resolve) => setTimeout(resolve, 15000))]);
      snap = (await readScheduleSnapshot(env, known).catch(() => null)) || snap;
      if (!snap) return null;
    } else if (Date.now() - snap.fetchedAt > SCHEDULE_REFRESH_MS) {
      ctx.waitUntil(refreshSchedule(env));
    }
    return { body: snap.same ? null : { ...dropSheetCopies(snap.data), knownCarryovers }, age: snap.age, hash:snap.hash };
  } catch (error) {
    console.error(JSON.stringify({ message: "Schedule copy unavailable", error: String(error) }));
    return null;
  }
}

/* ── Bolus ────────────────────────────────────────────────────────────────
   The injector change log, formerly the Apps Script "Bolus" sheet. Reads and
   writes keep that script's exact rules and reply shape, so the client only
   changes where it asks. Every write is also sent to the sheet in the
   background, which stays a complete archive (and a way back). */
const BOLUS_ROOMS = ["ge", "philips"];

function bolusRoom(value) {
  const raw = String(value || "").toLowerCase().trim();
  if (raw.indexOf("ge") !== -1) return "ge";
  if (raw.indexOf("philips") !== -1 || raw.indexOf("ph") !== -1) return "philips";
  return "";
}

function bolusTs(value) {
  const ts = Math.floor(Number(value));
  if (!Number.isFinite(ts)) return null;
  // Past entries may be corrected later; only a practical future guard.
  if (ts < Date.UTC(2019, 11, 31) || ts > Date.now() + 366 * 86400000) return null;
  return Math.floor(ts / 60000) * 60000;
}

function bolusName(value) {
  const text = String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  if (!text || text.length > 64) return "";
  return text.replace(/[<>&`\u0000-\u001f\u007f]/g, "").trim();
}

function bolusConc(value) {
  const match = String(value == null ? "" : value).match(/(?:^|\D)(300|370)(?:\D|$)/);
  return match ? Number(match[1]) : null;
}
function bolusContrastMl(value) { const ml = Number(value); return ml === 200 || ml === 500 ? ml : null; }
function bolusNaclMl(value) { const ml = Number(value); return ml === 500 || ml === 1000 ? ml : null; }

function bolusMedia(row) {
  if (!row.left_conc && !row.nacl_ml && !row.right_conc) return null;
  return {
    left: { enabled: !!(row.left_conc && row.left_ml), concentration: row.left_conc || 370, volumeMl: row.left_ml || 500 },
    // 500 for a NaCl that was not fitted: the value the live sheet script
    // has always answered with (the client only shows a fitted volume).
    nacl: { enabled: !!row.nacl_ml, volumeMl: row.nacl_ml || 500 },
    right: { enabled: !!(row.right_conc && row.right_ml), concentration: row.right_conc || 300, volumeMl: row.right_ml || 500 }
  };
}

const BOLUS_HISTORY = "SELECT id, room, ts, name, left_conc, left_ml, nacl_ml, right_conc, right_ml FROM bolus_entries ORDER BY ts DESC, id ASC";

async function readBolus(request, db, known, live) {
  let rows, rev;
  if (known !== null) {
    // One transaction and one round trip. LIMIT 0 skips the history scan and
    // sort entirely, even when an older row was edited or the last row removed.
    try {
      const [version, history] = await db.batch([
        db.prepare("SELECT rev FROM bolus_revision WHERE id = 1"),
        db.prepare(BOLUS_HISTORY + " LIMIT CASE WHEN (SELECT rev FROM bolus_revision WHERE id = 1) = ?1 THEN 0 ELSE -1 END").bind(known)
      ]);
      rev = version.results[0]?.rev;
      rows = history;
    } catch (e) {
      if (!String(e).includes("no such table: bolus_revision")) throw e;
    }
  }
  const headers = rev ? { "x-bolus-revision": rev, "access-control-expose-headers": "x-bolus-revision" } : {};
  if (rev && live) {
    headers["x-bolus-live"] = "1";
    headers["access-control-expose-headers"] += ", x-bolus-live";
  }
  if (rev && rev === known) return jsonText(request, null, 204, headers);
  if (!rows) rows = await db.prepare(BOLUS_HISTORY).all();
  const out = { ge: { changedAt: null, history: [] }, philips: { changedAt: null, history: [] } };
  for (const row of rows.results || []) {
    const room = out[row.room];
    if (!room) continue;
    const entry = { ts: Number(row.ts), name: String(row.name || "Anonīms"), media: bolusMedia(row) };
    if (rev) entry.id = row.id;
    room.history.push(entry);
    if (!room.changedAt || row.ts > room.changedAt) room.changedAt = Number(row.ts);
  }
  return json(request, out, 200, headers);
}

// Keeps the sheet archive complete; failures are logged, never shown.
function mirrorBolusToSheet(env, ctx, params) {
  if (!env.BOLUS_SHEET_URL || !ctx || typeof ctx.waitUntil !== "function") return;
  const url = appsScriptUrl(env.BOLUS_SHEET_URL, env, params);
  ctx.waitUntil((async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
        const body = r.ok ? await r.json().catch(() => null) : null;
        if (body && body.ok) return;
      } catch (_) {}
      await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
    }
    console.error(JSON.stringify({ message: "Bolus sheet mirror failed", action: params.action }));
  })());
}

async function handleBolusPost(env, ctx, body) {
  const action = String(body?.action || "");
  const room = bolusRoom(body?.room);
  if (!room) return { status: 400, body: { ok: false, error: "invalid_room" } };
  const now = Date.now();
  if (action === "write") {
    const ts = bolusTs(body.ts);
    if (!ts) return { status: 400, body: { ok: false, error: "invalid_bolus" } };
    const who = bolusName(body.name) || "Anonīms";
    const leftConc = bolusConc(body.leftConc), leftMl = bolusContrastMl(body.leftMl);
    const naclMl = bolusNaclMl(body.naclMl);
    const rightConc = bolusConc(body.rightConc), rightMl = bolusContrastMl(body.rightMl);
    const left = leftConc && leftMl, right = rightConc && rightMl;
    await env.DB.prepare(`
      INSERT INTO bolus_entries (room, ts, name, left_conc, left_ml, nacl_ml, right_conc, right_ml, updated_at)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
    `).bind(room, ts, who, left ? leftConc : null, left ? leftMl : null, naclMl, right ? rightConc : null, right ? rightMl : null, now).run();
    const params = { action: "write", room, ts: String(body.ts), name: who };
    if (left) { params.leftConc = String(leftConc); params.leftMl = String(leftMl); }
    if (naclMl) params.naclMl = String(naclMl);
    if (right) { params.rightConc = String(rightConc); params.rightMl = String(rightMl); }
    mirrorBolusToSheet(env, ctx, params);
    return { status: 200, body: { ok: true } };
  }
  if (action === "edit_entry" || action === "delete_entry") {
    const matchTs = bolusTs(action === "edit_entry" ? (body.oldTs || body.ts) : body.ts);
    const nextTs = bolusTs(body.ts);
    if (!matchTs || !nextTs) return { status: 400, body: { ok: false, error: "invalid_timestamp" } };
    // The archive targets the last row in that minute. Never silently map
    // an older selection or a stale edit to another person's new entry.
    const row = await env.DB.prepare("SELECT id, name FROM bolus_entries WHERE room = ?1 AND ts = ?2 ORDER BY id DESC LIMIT 1")
      .bind(room, matchTs).first();
    if (!row) return { status: 404, body: { ok: false, error: "not_found" } };
    const conflict = { status: 409, body: { ok: false, error: "conflict" } };
    if (body.id !== undefined && body.id !== row.id) return conflict;
    if (body.oldName !== undefined && body.oldName !== (row.name || "Anonīms")) return conflict;
    const guard = " WHERE id = ?1 AND name = ?2 AND ts = ?3 AND room = ?4 AND id = (SELECT max(id) FROM bolus_entries WHERE room = ?4 AND ts = ?3)";
    const who = bolusName(body.name) || bolusName(row.name) || "Anonīms";
    const result = action === "delete_entry"
      ? await env.DB.prepare("DELETE FROM bolus_entries" + guard).bind(row.id, row.name, matchTs, room).run()
      : await env.DB.prepare("UPDATE bolus_entries SET ts = ?5, name = ?6, updated_at = ?7" + guard)
          .bind(row.id, row.name, matchTs, room, nextTs, who, now).run();
    if (!result.meta.changes) return conflict;
    const params = { action, room, ts: String(body.ts) };
    if (action === "edit_entry") Object.assign(params, { oldTs: String(body.oldTs || body.ts), name: who });
    mirrorBolusToSheet(env, ctx, params);
    return { status: 200, body: { ok: true, action } };
  }
  return { status: 400, body: { ok: false, error: "invalid_action" } };
}

/* ── Sign-in ──────────────────────────────────────────────────────────────
   The team password is exchanged once for a random per-device token (90 days,
   extended while the device is used); only its hash is stored. A device that
   still holds the password itself (signed in before this change) keeps
   working and is quietly given its own token on the next schedule load, so a
   later password change signs nobody out. Wrong passwords are limited per
   address. "Sign out every device": DELETE FROM sessions. */
const SESSION_DAYS = 90;
const SESSION_EXTEND_BELOW_DAYS = 60;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const SESSION_CACHE = new Map();

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return "s1." + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Konfektes progress merge (pure): the furthest level and each level's stars keep their highest, the collection and
// badges are unions of short ids. Anything else in the data is dropped.
// Challenge IDs have their own bests and stars, but never advance the map.
const CANDY_ISLAND_END = 1000 + 9 * 30; // Mura kubs
const CANDY_MAIN_END = 2000;
// Main 1001..2000 uses save IDs 2001..3000, separate from challenge stars.
const candyLevelId = id => Number.isInteger(id) && ((id >= 1 && id <= CANDY_ISLAND_END) ||
  (id > 2000 && id <= 1000 + CANDY_MAIN_END));
function candyMerge(a, b) {
  const ids = (v) => (Array.isArray(v) ? v : []).map((x) => String(x)).filter((x) => /^[a-z0-9_-]{1,32}$/i.test(x));
  const out = { lv: Math.max(1, Math.min(CANDY_MAIN_END, Math.max(Math.floor(Number(a?.lv) || 1), Math.floor(Number(b?.lv) || 1)))), st: {}, col: [], badge: [] };
  for (const src of [a?.st, b?.st]) for (const [k, v] of Object.entries(src && typeof src === "object" ? src : {})) {
    const lv = Math.floor(Number(k)), n = Math.floor(Number(v));
    if (candyLevelId(lv) && n >= 1 && n <= 3) out.st[lv] = Math.max(out.st[lv] || 0, n);
  }
  out.col = [...new Set([...ids(a?.col), ...ids(b?.col)])].slice(0, 400);
  out.badge = [...new Set([...ids(a?.badge), ...ids(b?.badge)])].slice(0, 400);
  // Kafijas pasaule (cw): the same rule, every number keeps its highest
  if (a?.cw || b?.cw) {
    const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
    const cw = { unlocked: 1, beans: 0, cups: 0, bestScore: 0, stars: {} };
    for (const s of [a?.cw, b?.cw]) {
      if (!s || typeof s !== "object") continue;
      cw.unlocked = Math.max(cw.unlocked, n(s.unlocked, 1000)); cw.beans = Math.max(cw.beans, n(s.beans, 1e7));
      cw.cups = Math.max(cw.cups, n(s.cups, 1e5)); cw.bestScore = Math.max(cw.bestScore, n(s.bestScore, 1e8));
      for (const [k, v] of Object.entries(s.scores && typeof s.scores === "object" ? s.scores : {})) {
        const lv = Number(k), score = n(v, 1e8);
        if (!Number.isInteger(lv) || lv < 1 || lv > 1000 || !score) continue;
        cw.scores ||= {};
        cw.scores[lv] = Math.max(cw.scores[lv] || 0, score);
      }
      for (const [k, v] of Object.entries(s.stars && typeof s.stars === "object" ? s.stars : {})) {
        const lv = Math.floor(Number(k)), st = n(v, 3);
        if (lv >= 1 && lv <= 1000 && st >= 1) cw.stars[lv] = Math.max(cw.stars[lv] || 0, st);
      }
    }
    out.cw = cw;
  }
  return out;
}

// A refreshed login can create a second voter for the same player.
// Scores are cumulative. Take the best total per calendar day before ranking.
function candyDailyBest(rows) {
  const best = new Map();
  for (const r of rows) {
    const name = r.name.normalize("NFC").trim().replace(/\s+/g, " ");
    const key = name.toLocaleLowerCase("lv");
    let player = best.get(key);
    if (!player) {
      player = {name, days:new Map()};
      best.set(key, player);
    }
    player.days.set(r.day, Math.max(player.days.get(r.day) || 0, Number(r.score) || 0));
  }
  return [...best.values()];
}

function candyWeekCup(rows) {
  return candyDailyBest(rows).map(({name, days}) => ({
    name, points: [...days.values()].sort((x, y) => y - x).slice(0, 3).reduce((s, x) => s + x, 0), days: days.size
  })).sort((x, y) => y.points - x.points || x.name.localeCompare(y.name, 'lv')).slice(0, 50);
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Constant-time comparison of two strings (compared as their hashes, so the
// lengths never leak either).
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([sha256Hex(String(a)), sha256Hex(String(b))]);
  const ex = new TextEncoder().encode(x), ey = new TextEncoder().encode(y);
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(ex, ey);
  let diff = 0;
  for (let i = 0; i < ex.length; i++) diff |= ex[i] ^ ey[i];
  return diff === 0;
}

// The gallery's administrator (Paint's Start menu → Administrators): the password is
// the ADMIN_PASSWORD secret, never in the page. A drawing deleted here gets a short
// ticket (its id and an expiry, signed with that secret) with which the feedback API
// removes the drawing's message; the feedback API checks it here (service binding).
const ADMIN_TICKET_MS = 2 * 60 * 1000;
async function adminSign(env, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("admin-ticket:" + env.ADMIN_PASSWORD), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function adminTicket(env, artId) {
  const until = Date.now() + ADMIN_TICKET_MS;
  return until + "." + await adminSign(env, artId + "." + until);
}
async function adminTicketValid(env, artId, ticket) {
  const m = /^(\d{13})\.([a-f0-9]{64})$/.exec(String(ticket || ""));
  if (!env.ADMIN_PASSWORD || !SKIN_ART_ID_RE.test(artId) || !m || Number(m[1]) < Date.now()) return false;
  return sameSecret(m[2], await adminSign(env, artId + "." + m[1]));
}

async function createSession(env, kind) {
  if (!env.DB) return env.APP_PASSWORD;
  const token = randomToken();
  const now = Date.now();
  await env.DB.prepare("INSERT INTO sessions (token_hash, kind, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(await sha256Hex(token), kind, now, now + SESSION_DAYS * 86400000).run();
  return token;
}

// The login limit counts failures per address, but stores only a hash of it
// (the column is still called "ip"); rows older than a day are removed by
// purgeOldRows().
async function clientIp(request) {
  return sha256Hex("login-ip:" + (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown"));
}

// Every 10 minutes: drop expired sessions and day-old login failure counts,
// so neither table keeps anything longer than it is useful.
async function purgeOldRows(env) {
  if (!env.DB) return;
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?1").bind(now),
    env.DB.prepare("DELETE FROM login_failures WHERE window_start < ?1").bind(now - 86400000)
  ]).catch((e) => console.error(JSON.stringify({ message: "Purge failed", error: String(e && e.message || e) })));
}

async function loginBlocked(env, ip) {
  if (!env.DB) return false;
  const row = await env.DB.prepare("SELECT window_start, count FROM login_failures WHERE ip = ?1").bind(ip).first().catch(() => null);
  return !!row && Date.now() - Number(row.window_start) < LOGIN_WINDOW_MS && Number(row.count) >= LOGIN_MAX_FAILURES;
}

async function noteLoginFailure(env, ip) {
  if (!env.DB) return;
  const now = Date.now();
  await env.DB.prepare(`
    INSERT INTO login_failures (ip, window_start, count) VALUES (?1, ?2, 1)
    ON CONFLICT(ip) DO UPDATE SET
      count = CASE WHEN ?2 - login_failures.window_start >= ?3 THEN 1 ELSE login_failures.count + 1 END,
      window_start = CASE WHEN ?2 - login_failures.window_start >= ?3 THEN ?2 ELSE login_failures.window_start END
  `).bind(ip, now, LOGIN_WINDOW_MS).run().catch(() => {});
}

// "session" | "password" (a device from before per-device tokens) | "".
async function authKind(request, env) {
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) return "";
  const token = header.slice(7);
  if (!token) return "";
  if (token.startsWith("s1.") && env.DB) {
    const now = Date.now();
    const cached = SESSION_CACHE.get(token);
    if (cached && cached > now) return "session";
    try {
      const hash = await sha256Hex(token);
      const row = await env.DB.prepare("SELECT expires_at FROM sessions WHERE token_hash = ?1").bind(hash).first();
      if (!row || Number(row.expires_at) <= now) return "";
      if (Number(row.expires_at) - now < SESSION_EXTEND_BELOW_DAYS * 86400000) {
        await env.DB.prepare("UPDATE sessions SET expires_at = ?2 WHERE token_hash = ?1").bind(hash, now + SESSION_DAYS * 86400000).run();
      }
      if (SESSION_CACHE.size > 200) SESSION_CACHE.clear();
      SESSION_CACHE.set(token, now + 5 * 60000);
      return "session";
    } catch (_e) {
      return "";
    }
  }
  if (typeof env.APP_PASSWORD === "string" && env.APP_PASSWORD.length > 0 && await sameSecret(token, env.APP_PASSWORD)) return "password";
  return "";
}

/* ── Raw sheet grids ─────────────────────────────────────────────────────
   The Apps Script's ?fn=grid reply: every target month as displayed values,
   background colours and merged ranges, for the radiologist mirror ("doc")
   and the radiographer schedule plus its leave sheet ("tech"). Sections
   (attending radiologists, residents, interns…) and absences (DNL, ATV…) are
   read from it here, not in the sheet script. Kept in KV (the replies are
   too large for a D1 row), rewritten only when the content changes. */
const GRID_SOURCES = ["doc", "tech"];
const ROTA_CACHE = { key: "", body: "", absences: "", rad: "", dept: "" };

// The rota replies, rebuilt only when a stored grid changed; null without the radiologist grid.
async function loadRota(env) {
  const [doc, tech] = await Promise.all(GRID_SOURCES.map((src) => env.MINKA_EMOJI.getWithMetadata("grid:" + src, { type: "text" })));
  if (!doc || !doc.value) return null;
  const key = (doc.metadata?.hash || "") + "|" + (tech?.metadata?.hash || "");
  if (ROTA_CACHE.key !== key) {
    const { buildRota, radSchedule, deptDoctors } = await import("./rota.js");
    const rota = buildRota(JSON.parse(doc.value), tech && tech.value ? JSON.parse(tech.value) : null);
    const sourceFetchedAt = { doc: doc.metadata?.fetchedAt || null, tech: tech?.metadata?.fetchedAt || null };
    ROTA_CACHE.key = key;
    ROTA_CACHE.body = JSON.stringify({ ...rota, sourceFetchedAt });
    ROTA_CACHE.absences = JSON.stringify({ ok: true, absences: rota.absences, leavePlan: rota.leavePlan, techMonths: rota.techMonths, sourceFetchedAt });
    ROTA_CACHE.rad = JSON.stringify({ ...radSchedule(rota), serverTime: new Date().toISOString(), sourceFetchedAt });
    ROTA_CACHE.dept = JSON.stringify(deptDoctors(rota));
  }
  return ROTA_CACHE;
}

/* ── Precomputed fatigue ─────────────────────────────────────────────────
   The calendar's fatigue model run here (./fatigue.js) for everyone over the
   roster's months, so a slow work PC only reads numbers. Kept in D1 next to
   the schedule copy (key "fatigue", ~140 KB) and recomputed by the 2-minute
   cron only when its stamp changes: the schedule copy's hash, the 08:00 roster
   day in Riga, the rota grids (department doctors), or a saved night plan
   (/api/ns-order invalidates the stamp). The page checks the result's rev against
   its own inputs and runs the model itself when they differ. */
const FATIGUE_KEY = "fatigue";

// Keep serving the last good body while one Worker owns the rebuild.
// The temporary stamp identifies the owner even after expiry or a night edit.
const FATIGUE_LEASE_MS = 45000;

async function refreshFatigue(env, edit) {
  if (!env.DB || !env.MINKA_EMOJI) return false;
  const db = env.DB;
  // The schedule writer creates upstream_cache before it can store a schedule.
  const state = await db.prepare(`
    SELECT s.hash AS schedule_hash, f.hash AS stamp, f.lock_until AS busy_until,
           f.body IS NOT NULL AS ready
    FROM upstream_cache s LEFT JOIN upstream_cache f ON f.key = ?1
    WHERE s.key = ?2 AND s.body IS NOT NULL
  `).bind(FATIGUE_KEY, SCHEDULE_KEY).first();
  if (!state) return false;
  if (edit ? state.stamp !== edit.dirty : state.busy_until > Date.now()) return false;
  const { precomputeFatigue, planDates, rigaDay } = await import("./fatigue.js");
  const rota = await loadRota(env).catch(() => null);
  const now = Date.now();
  const day = rigaDay(now);
  const stamp = [state.schedule_hash, day, rota ? rota.key : ""].join("|");
  if (state.ready && state.stamp === stamp) return false;

  const owner = edit?.dirty ?? "building:" + crypto.randomUUID();
  if (!edit) {
    const claim = await db.prepare(`
      INSERT INTO upstream_cache (key, hash, lock_until) VALUES (?1, ?2, ?3)
      ON CONFLICT(key) DO UPDATE SET hash = excluded.hash, lock_until = excluded.lock_until
      WHERE upstream_cache.hash IS ?4 AND upstream_cache.lock_until <= ?5
    `).bind(FATIGUE_KEY, owner, now + FATIGUE_LEASE_MS, state.stamp, now).run();
    if (claim.meta.changes !== 1) return false;
  }

  let published = false;
  try {
    const sched = await db.prepare("SELECT body FROM upstream_cache WHERE key = ?1 AND hash IS ?2")
      .bind(SCHEDULE_KEY, state.schedule_hash).first();
    if (!sched?.body) return false;
    const schedule = dropSheetCopies(JSON.parse(sched.body));
    if (!validSchedule(schedule)) return false;
    const deptDays = rota ? JSON.parse(rota.dept).days || {} : {};
    const dates = planDates({ schedule, deptDays, now });
    const active = new Map();
    if (env.NIGHT_D1 === "1") {
      const current = await db.prepare("SELECT date, body FROM night_state WHERE kind='order' AND expires > ?1").bind(now).all();
      for (const row of current.results) active.set(row.date, JSON.parse(row.body));
    }
    const stored = await Promise.all(dates.map((d) =>
      edit?.date === d ? edit.plan : active.get(d) || env.MINKA_EMOJI.get("ns::" + d, "json")));
    const plans = {};
    dates.forEach((d, i) => { if (stored[i]) plans[d] = stored[i]; });
    const habit = JSON.parse(await nightStatsBody(db)).parts;
    const started = Date.now();
    const body = JSON.stringify(precomputeFatigue({ schedule, deptDays, plans, habit, now }));
    if (rigaDay(Date.now()) !== day) return false;
    const saved = await db.prepare(`
      UPDATE upstream_cache SET body = ?1, hash = ?2, fetched_at = ?3, changed_at = ?3, lock_until = 0
      WHERE key = ?4 AND hash = ?5
        AND EXISTS (SELECT 1 FROM upstream_cache WHERE key = ?6 AND hash IS ?7)
    `).bind(body, stamp, now, FATIGUE_KEY, owner, SCHEDULE_KEY, state.schedule_hash).run();
    published = saved.meta.changes === 1;
    if (published) console.log(JSON.stringify({ message: "Fatigue precomputed", ms: Date.now() - started, bytes: body.length, plans: Object.keys(plans).length }));
    return published;
  } finally {
    if (!published) {
      await db.prepare("UPDATE upstream_cache SET hash = '', lock_until = 0 WHERE key = ?1 AND hash = ?2")
        .bind(FATIGUE_KEY, owner).run();
    }
  }
}

async function refreshGrid(env, src) {
  if (!env.SOURCE_URL || !env.MINKA_EMOJI) return false;
  try {
    const upstream = await fetch(appsScriptUrl(env.SOURCE_URL, env, { fn: "grid", src }), { signal: AbortSignal.timeout(90000) });
    if (!upstream.ok) throw new Error("upstream status " + upstream.status);
    const text = await upstream.text();
    const data = JSON.parse(text);
    if (!data || data.success !== true || !Array.isArray(data.sheets) || !data.sheets.length) throw new Error("incomplete grid reply");
    const hash = await sha256Hex(JSON.stringify(data.sheets));
    const previous = await env.MINKA_EMOJI.getWithMetadata("grid:" + src, { type: "text" });
    if (previous && previous.metadata && previous.metadata.hash === hash) {
      await env.MINKA_EMOJI.put("grid-checked:" + src, String(Date.now()));
      return true;
    }
    await env.MINKA_EMOJI.put("grid:" + src, text, { metadata: { hash, fetchedAt: Date.now() } });
    return true;
  } catch (error) {
    console.error(JSON.stringify({ message: "Grid refresh failed", src, error: String(error) }));
    return false;
  }
}

const worker = {
  async scheduled(event, env, ctx) {
    if (event && event.cron === "*/10 * * * *") {
      if (env.NIGHT_D1 === "1") ctx.waitUntil(env.DB.prepare("DELETE FROM night_state WHERE expires <= ?1").bind(Date.now()).run());
      ctx.waitUntil(Promise.all([...GRID_SOURCES.map((src) => refreshGrid(env, src)), purgeOldRows(env)]));
      return;
    }
    ctx.waitUntil(refreshSchedule(env).then(() => refreshFatigue(env)).catch((error) => {
      console.error(JSON.stringify({ message: "Fatigue precompute failed", error: String(error && error.stack || error).slice(0, 500) }));
    }));
  },

  // A thrown error (Google answering with an HTML page, a D1 hiccup) must
  // still reach the page as JSON with CORS headers, not as a network failure.
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (error) {
      console.error(JSON.stringify({ message: "Unhandled error", path: new URL(request.url).pathname, error: String(error && error.stack || error).slice(0, 500) }));
      return json(request, { ok: false, error: "Server error" }, 502);
    }
  }
};

async function route(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { headers: cors(request) });
    }

    const dailyImageMatch = url.pathname.match(/^\/daily-image\/([\d-]{10})$/);
    if (dailyImageMatch && method === "GET") {
      const { dailyImage } = await import("./daily-image.js");
      return dailyImage(env, dailyImageMatch[1], cors(request));
    }

    const skinAssetMatch = url.pathname.match(/^\/skin-assets\/([a-f0-9]{32})\.webp$/);
    if (skinAssetMatch && method === "GET") {
      const image = await env.MINKA_EMOJI.get(SKIN_ART_PREFIX + skinAssetMatch[1], { type: "arrayBuffer", cacheTtl: 86400 });
      if (!image) return new Response("Not found", { status: 404 });
      const headers = new Headers(cors(request));
      headers.set("content-type", "image/webp");
      headers.set("cache-control", "public, max-age=31536000, immutable");
      headers.set("etag", '"' + skinAssetMatch[1] + '"');
      headers.set("x-content-type-options", "nosniff");
      return new Response(image, { headers });
    }

    if (url.pathname === "/api/login" && method === "POST") {
      const ip = await clientIp(request);
      if (await loginBlocked(env, ip)) {
        return json(request, { ok: false, error: "Too many attempts, try again in a few minutes" }, 429);
      }
      const body = await readJson(request);
      const valid = typeof env.APP_PASSWORD === "string" && env.APP_PASSWORD.length > 0
        && !!body && typeof body.password === "string" && await sameSecret(body.password, env.APP_PASSWORD);
      if (!valid) {
        await noteLoginFailure(env, ip);
        return json(request, { ok: false, error: "Wrong password" }, 401);
      }
      if (env.DB) await env.DB.prepare("DELETE FROM login_failures WHERE ip = ?1").bind(ip).run().catch(() => {});
      return json(request, { ok: true, token: await createSession(env, "login") });
    }

    if (url.pathname === "/api/pair/claim" && method === "POST") {
      const body = await readJson(request);
      const code = String(body?.code || "").trim();
      if (!/^[A-Z2-9]{8}$/.test(code)) {
        return json(request, { ok: false, error: "Invalid or expired pairing code" }, 410);
      }

      const db = pairDatabase(env);
      try {
        await ensurePairSchema(db);
      } catch (error) {
        console.error(JSON.stringify({ message: "Pairing storage unavailable", error: String(error) }));
        return json(request, { ok: false, error: "Pairing storage unavailable" }, 500);
      }
      const now = Math.floor(Date.now() / 1000);
      let result;
      try {
        const codeHash = await hashPairCode(code);
        result = await db.prepare(`
          UPDATE pair_codes
          SET used_at = ?1
          WHERE code_hash = ?2
            AND used_at IS NULL
            AND expires_at >= ?1
        `).bind(now, codeHash).run();
      } catch (error) {
        console.error(JSON.stringify({ message: "Pairing claim failed", error: String(error) }));
        return json(request, { ok: false, error: "Pairing claim failed" }, 500);
      }

      if (Number(result?.meta?.changes || 0) !== 1) {
        return json(request, { ok: false, error: "Invalid or expired pairing code" }, 410);
      }

      return json(request, { ok: true, token: await createSession(env, "pair") });
    }

    // Browser upgrades cannot set Authorization. Only accept an origin-bound,
    // single-use ticket issued by the authenticated HTTP endpoint below.
    const channel = url.pathname === "/api/bolus/live" ? "bolus" : url.pathname === "/api/games/live" ? "games" : null;
    if (channel && method === "GET") {
      const origin = allowedOrigin(request.headers.get("origin"));
      if (!env.BOLUS_LIVE || !origin || request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
        return json(request, { ok: false }, 403);
      }
      return env.BOLUS_LIVE.getByName(channel).fetch(new Request(request.url, { headers: {
        upgrade: "websocket", origin,
        "sec-websocket-protocol": request.headers.get("sec-websocket-protocol") || ""
      }}));
    }

    const auth = await authKind(request, env);
    if (!auth) {
      return json(request, { ok: false, error: "Unauthorized" }, 401);
    }

    // Administrator: /check only answers whether the password is right; /art-delete
    // removes a gallery drawing's picture for good (a mood-sky drawing only, never a
    // card's own) and its hearts, and answers with the ticket for the feedback API.
    // Wrong passwords count like the login's (10 per 10 minutes, a counter of their own).
    if ((url.pathname === "/api/admin/check" || url.pathname === "/api/admin/art-delete") && method === "POST") {
      if (!env.ADMIN_PASSWORD) return json(request, { ok: false, error: "Administrators nav iestatīts" }, 503);
      const ip = "admin:" + await clientIp(request);
      if (await loginBlocked(env, ip)) return json(request, { ok: false, error: "Pārāk daudz mēģinājumu, pamēģini pēc 10 minūtēm" }, 429);
      const body = await readJson(request);
      if (!await sameSecret(String(body?.password || ""), env.ADMIN_PASSWORD)) {
        await noteLoginFailure(env, ip);
        return json(request, { ok: false, error: "Nepareiza parole" }, 403);
      }
      if (url.pathname === "/api/admin/check") return json(request, { ok: true });
      const artId = String(body?.artId || "");
      if (!SKIN_ART_ID_RE.test(artId)) return json(request, { ok: false, error: "artId required" }, 400);
      const key = SKIN_ART_PREFIX + artId;
      const found = await env.MINKA_EMOJI.getWithMetadata(key, { type: "arrayBuffer" });
      if (found && found.value) {
        if (!(found.metadata && found.metadata.sky)) return json(request, { ok: false, error: "Tā nav galerijas zīmējuma bilde" }, 400);
        await env.MINKA_EMOJI.delete(key);
      }
      if (env.DB) await env.DB.prepare("DELETE FROM art_likes WHERE art_id = ?1").bind(artId).run().catch(() => {});
      return json(request, { ok: true, ticket: await adminTicket(env, artId) });
    }
    if (url.pathname === "/api/admin/ticket" && method === "POST") {
      const body = await readJson(request);
      return json(request, { ok: await adminTicketValid(env, String(body?.artId || ""), String(body?.ticket || "")) });
    }

    if (url.pathname === "/api/weather" && method === "GET") {
      return weatherResponse(request, env, ctx);
    }

    const fxMatch = url.pathname.match(/^\/api\/fx\/([a-f0-9]{64})$/);
    if (fxMatch && method === "GET") {
      const image = await env.MINKA_EMOJI.get(FX_PREFIX + fxMatch[1], { type: "arrayBuffer", cacheTtl: 86400 });
      const headers = new Headers(cors(request));
      if (!image) {
        // Not made yet: 204, not 404, so browsers do not log every miss as an error.
        headers.set("cache-control", "no-store");
        return new Response(null, { status: 204, headers });
      }
      headers.set("content-type", "image/png");
      headers.set("cache-control", "private, max-age=86400");
      headers.set("x-content-type-options", "nosniff");
      return new Response(image, { headers });
    }
    if (fxMatch && method === "POST") {
      const declared = Number(request.headers.get("content-length") || 0);
      if (declared > FX_MAX_BYTES) return json(request, { ok: false, error: "image too large" }, 413);
      const body = await request.arrayBuffer();
      if (body.byteLength > FX_MAX_BYTES) return json(request, { ok: false, error: "image too large" }, 413);
      const size = pngDimensions(body);
      if (!size || !size.width || !size.height || size.width > FX_MAX_SIDE || size.height > FX_MAX_SIDE) {
        return json(request, { ok: false, error: "PNG image required" }, 400);
      }
      await env.MINKA_EMOJI.put(FX_PREFIX + fxMatch[1], body, { expirationTtl: FX_TTL_SECONDS, metadata: { w: size.width, h: size.height } });
      return json(request, { ok: true });
    }

    if (url.pathname === "/api/news" && method === "GET") {
      return newsResponse(request, env, ctx);
    }

    if (url.pathname === "/api/pair/new" && method === "POST") {
      const db = pairDatabase(env);
      await ensurePairSchema(db);
      const now = Math.floor(Date.now() / 1000);
      const code = createPairCode();
      const codeHash = await hashPairCode(code);
      const expiresAt = now + PAIR_TTL_SECONDS;

      await db.prepare("DELETE FROM pair_codes WHERE expires_at < ?1 OR used_at IS NOT NULL").bind(now).run();
      await db.prepare("INSERT INTO pair_codes (code_hash, expires_at, used_at) VALUES (?1, ?2, NULL)").bind(codeHash, expiresAt).run();

      return json(request, { ok: true, code, ttl: PAIR_TTL_SECONDS, expiresAt });
    }

    if (url.pathname === "/api/me" && method === "GET") {
      return json(request, { ok: true });
    }

    if (url.pathname === "/api/birthdays" && method === "GET") {
      let birthdays = [];
      try {
        const parsed = JSON.parse(env.BIRTHDAYS_JSON || "[]");
        const list = Array.isArray(parsed) ? parsed : parsed.birthdays;
        birthdays = Array.isArray(list) ? list.map((b) => {
          const d = String((b && (b.d || b.date || b.day)) || "").trim();
          const dm = d.match(/^(\d{1,2})\.(\d{1,2})(?:\.\d{4})?$/);
          const name = String((b && b.name) || "").trim();
          if (!dm || !name) return null;
          return { d: dm[1].padStart(2, "0") + "." + dm[2].padStart(2, "0"), name };
        }).filter(Boolean) : [];
      } catch (err) {
        birthdays = [];
      }
      return json(request, { ok: true, birthdays });
    }

    if (url.pathname === "/api/phones" && method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT id, name, phone, cat, sub FROM phones WHERE hidden = 0 ORDER BY name ASC"
      ).all();
      return json(request, rows.results || []);
    }

    if (url.pathname === "/api/phones" && method === "POST") {
      const body = await readJson(request);
      // Plain text only: a number is digits and separators, the rest has no
      // markup or quote characters, and every field has a length cap.
      const text = (value, max) => typeof value === "string"
        ? value.replace(/[\u0000-\u001f<>"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "";
      const name = text(body?.name, 80), cat = text(body?.cat, 40), sub = text(body?.sub, 80);
      const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
      if (!name || !/^[0-9 +()./,-]{2,40}$/.test(phone)) {
        return json(request, { ok: false, error: "name and phone required" }, 400);
      }
      await env.DB.prepare(
        "INSERT INTO phones (name, phone, cat, sub) VALUES (?, ?, ?, ?)"
      ).bind(name, phone, cat, sub).run();
      return json(request, { ok: true });
    }

    // Emoji live in D1 (one query, read-your-write) instead of one KV read per
    // person plus a list() on every poll. KV keeps a mirror of each write so a
    // rollback to the old worker still finds every emoji.
    if (url.pathname === "/api/card-locks" && method === "GET") {
      await ensureCardLocks(env);
      const rows = await env.DB.prepare("SELECT worker FROM card_locks").all();
      return json(request, { locked: (rows.results || []).map((row) => row.worker) });
    }

    if (url.pathname === "/api/card-lock" && method === "POST") {
      const body = await readJson(request);
      const worker = cleanEmojiWorker(body?.worker);
      if (!worker || typeof body?.locked !== "boolean") {
        return json(request, { ok: false, error: "worker and locked required" }, 400);
      }
      if (!(await ownsCard(env, body.mediaSession, worker))) {
        return json(request, { ok: false, error: "sign in as this person" }, 403);
      }
      await ensureCardLocks(env);
      if (body.locked) {
        await env.DB.prepare("INSERT INTO card_locks (worker, updated_at) VALUES (?1, ?2) ON CONFLICT(worker) DO UPDATE SET updated_at = excluded.updated_at")
          .bind(cardLockKey(worker), Date.now()).run();
      } else {
        await env.DB.prepare("DELETE FROM card_locks WHERE worker = ?1").bind(cardLockKey(worker)).run();
      }
      return json(request, { ok: true, locked: body.locked });
    }

    if (url.pathname === "/api/emoji" && method === "GET") {
      const worker = cleanEmojiWorker(url.searchParams.get("worker"));
      if (worker) {
        const one = await env.DB.prepare("SELECT emoji FROM emoji_store WHERE worker = ?1").bind(worker).first();
        return json(request, { worker, emoji: cleanEmojiValue(one && one.emoji) || null });
      }
      const rows = await env.DB.prepare("SELECT worker, emoji FROM emoji_store").all();
      const out = Object.create(null);
      for (const row of rows.results || []) {
        const name = cleanEmojiWorker(row.worker);
        const emoji = cleanEmojiValue(row.emoji);
        if (name && emoji) out[name] = emoji;
      }
      return json(request, out);
    }

    if (url.pathname === "/api/emoji" && method === "POST") {
      const body = await readJson(request);
      const worker = cleanEmojiWorker(body?.worker);
      const emoji = cleanEmojiValue(body?.emoji);
      if (!worker) {
        return json(request, { ok: false, error: "invalid worker" }, 400);
      }
      if (emoji === undefined) {
        return json(request, { ok: false, error: "invalid emoji" }, 400);
      }
      const emojiLocked = await cardLockDenied(request, env, worker, body?.mediaSession);
      if (emojiLocked) return emojiLocked;
      if (!emoji) {
        await env.DB.prepare("DELETE FROM emoji_store WHERE worker = ?1").bind(worker).run();
        hint(env, ctx, "emoji");
        ctx.waitUntil(env.MINKA_EMOJI.delete(worker));
        return json(request, { ok: true, removed: true });
      }
      await env.DB.prepare(`
        INSERT INTO emoji_store (worker, emoji, updated_at) VALUES (?1, ?2, CURRENT_TIMESTAMP)
        ON CONFLICT(worker) DO UPDATE SET emoji = excluded.emoji, updated_at = excluded.updated_at
      `).bind(worker, emoji).run();
      hint(env, ctx, "emoji");
      ctx.waitUntil(env.MINKA_EMOJI.put(worker, emoji));
      return json(request, { ok: true });
    }

    if (url.pathname === "/api/skin-art" && method === "POST") {
      const contentLength = Number(request.headers.get("content-length") || 0);
      if (contentLength > SKIN_ART_MAX_BYTES + 48 * 1024) {
        return json(request, { ok: false, error: "image too large" }, 413);
      }

      let form;
      try {
        form = await request.formData();
      } catch (_error) {
        return json(request, { ok: false, error: "invalid form data" }, 400);
      }
      const workerName = cleanSkinWorker(form.get("worker"));
      const image = form.get("image");
      if (!workerName) {
        return json(request, { ok: false, error: "worker must be 1-64 characters" }, 400);
      }
      if (!image || typeof image.arrayBuffer !== "function" || image.type !== "image/webp") {
        return json(request, { ok: false, error: "384x384 WebP image required" }, 400);
      }
      if (image.size < 32 || image.size > SKIN_ART_MAX_BYTES) {
        return json(request, { ok: false, error: "image must be at most 96 KB" }, 413);
      }

      const imageBuffer = await image.arrayBuffer();
      const dimensions = webpDimensions(imageBuffer);
      const isCurrentSquare = dimensions && dimensions.width === 384 && dimensions.height === 384;
      const isLegacyWide = dimensions && dimensions.width === 480 && dimensions.height === 270;
      if (!isCurrentSquare && !isLegacyWide) {
        return json(request, { ok: false, error: "image must be exactly 384x384" }, 400);
      }

      const skins = await readSkins(env, true);
      const previousSkin = skins[workerName] || "";
      const previousArtId = skinArtId(previousSkin);
      const artId = createSkinArtId();
      const artKey = SKIN_ART_PREFIX + artId;
      const nextSkin = cleanSkinValue(replaceSkinBackground(previousSkin, "art:" + artId));
      if (!nextSkin) return json(request, { ok: false, error: "invalid resulting skin" }, 400);

      await env.MINKA_EMOJI.put(artKey, imageBuffer, { metadata: { worker: workerName, contentType: "image/webp" } });
      try {
        skins[workerName] = nextSkin;
        await env.MINKA_EMOJI.put(SKINS_KEY, JSON.stringify(skins), { metadata: { revision: crypto.randomUUID() } });
        hint(env, ctx, workerName === "SYSTEM-CHALKBOARD" ? "board" : "skins");
      } catch (error) {
        await env.MINKA_EMOJI.delete(artKey);
        throw error;
      }
      if (previousArtId && previousArtId !== artId) {
        await env.MINKA_EMOJI.delete(SKIN_ART_PREFIX + previousArtId);
      }
      return json(request, {
        ok: true,
        worker: workerName,
        skin: nextSkin,
        artId,
        asset: "/skin-assets/" + artId + ".webp"
      });
    }

    // A drawing for the comments and the mood sky (kalendars mood-feedback.js):
    // stored and served like a card's drawing (/skin-assets/<id>.webp), but
    // nobody's skin, and it goes away by itself after 60 days. The comment
    // that shows it lives in the feedback API.
    if (url.pathname === "/api/sky-art" && method === "POST") {
      const contentLength = Number(request.headers.get("content-length") || 0);
      if (contentLength > SKIN_ART_MAX_BYTES + 48 * 1024) {
        return json(request, { ok: false, error: "image too large" }, 413);
      }
      let form;
      try {
        form = await request.formData();
      } catch (_error) {
        return json(request, { ok: false, error: "invalid form data" }, 400);
      }
      const image = form.get("image");
      if (!image || typeof image.arrayBuffer !== "function" || image.type !== "image/webp") {
        return json(request, { ok: false, error: "384x384 WebP image required" }, 400);
      }
      if (image.size < 32 || image.size > SKIN_ART_MAX_BYTES) {
        return json(request, { ok: false, error: "image must be at most 96 KB" }, 413);
      }
      const imageBuffer = await image.arrayBuffer();
      const dimensions = webpDimensions(imageBuffer);
      if (!dimensions || dimensions.width !== 384 || dimensions.height !== 384) {
        return json(request, { ok: false, error: "image must be exactly 384x384" }, 400);
      }
      const artId = createSkinArtId();
      await env.MINKA_EMOJI.put(SKIN_ART_PREFIX + artId, imageBuffer, {
        expirationTtl: SKY_ART_TTL,
        metadata: { sky: true, contentType: "image/webp" }
      });
      return json(request, { ok: true, artId, asset: "/skin-assets/" + artId + ".webp" });
    }

    // Hearts for the gallery's drawings: GET ?ids=a,b,c gives each one's count
    // and which this device has hearted; POST { artId, like } sets this
    // device's heart. The device is a hash of its bearer token (no names).
    // Konfektes 98 (the gallery's old computer): GET ?day= the day's ten best; POST { day, score, name }
    // keeps this device's best for the day. Only today or yesterday (Riga), a sane score, a plain name.
    if (url.pathname === "/api/candy" && (method === "GET" || method === "POST")) {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      // Riga's calendar day in summer and winter time alike (as the gallery's own rigaDay)
      const rigaFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Riga", year: "numeric", month: "2-digit", day: "2-digit" });
      const riga = (ms) => rigaFmt.format(ms);
      // Subtract a calendar date, not 24 elapsed hours across Riga's DST switch.
      const today = riga(Date.now());
      const yesterday = new Date(Date.parse(today + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
      const okDay = (d) => d === today || d === yesterday;
      // one computer is shared by the people at work: each name on it is its own row (the name chosen in the game)
      const cleanName = (v) => String(v || "").normalize("NFC").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
      const voterOf = async (name) => (await sha256Hex("candy:" + (request.headers.get("authorization") || "") + "|" + name)).slice(0, 32);
      if (method === "GET") {
        const mine = (cleanName(url.searchParams.get("name")) || "Anonīms").toLocaleLowerCase("lv");
        const day = String(url.searchParams.get("day") || "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return json(request, { ok: false, error: "day required" }, 400);
        const rows = await env.DB.prepare("SELECT name, day, score FROM candy_scores WHERE day = ?1 ORDER BY score DESC, created_at ASC, name ASC, voter ASC").bind(day).all();
        // Keep the first occurrence in tie order. Apply the limit after merging.
        const top = candyDailyBest(rows.results || []).slice(0, 10).map(({name, days}) =>
          ({name, score: days.get(day), me: name.toLocaleLowerCase("lv") === mine}));
        return json(request, { ok: true, day, top });
      }
      const body = await readJson(request);
      const day = String(body?.day || ""), score = Math.floor(Number(body?.score));
      const name = cleanName(body?.name) || "Anonīms", voter = await voterOf(name);
      if (!okDay(day)) return json(request, { ok: false, error: "day not open" }, 400);
      // A whole day's cumulative total, not the score of one level.
      if (!Number.isSafeInteger(score) || score < 0 || score > 2147483647) return json(request, { ok: false, error: "bad score" }, 400);
      await env.DB.prepare(`INSERT INTO candy_scores (day, voter, name, score, created_at) VALUES (?1, ?2, ?3, ?4, ?5)
        ON CONFLICT(day, voter) DO UPDATE SET name = excluded.name, score = MAX(candy_scores.score, excluded.score),
        created_at = CASE WHEN excluded.score > candy_scores.score THEN excluded.created_at ELSE candy_scores.created_at END`).bind(day, voter, name, score, Date.now()).run();
      hint(env, ctx, "daily", "games");
      return json(request, { ok: true });
    }

    // Konfektes' records (the game in the calendar's middle): GET the players by points, then level; POST
    // { name, level, add } after a level is made: the level kept at its highest, the points added up. The name is the
    // one chosen at the game's door (a colleague or an anonymous animal); a sane level and a sane game's points only.
    if (url.pathname === "/api/candy/players" && (method === "GET" || method === "POST")) {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      if (method === "GET") {
        const rows = await env.DB.prepare("SELECT name, level, points, games FROM candy_players ORDER BY points DESC, level DESC LIMIT 100").all();
        return json(request, { ok: true, players: (rows.results || []).map((r) => ({ name: r.name, level: Number(r.level) || 1, points: Number(r.points) || 0, games: Number(r.games) || 0 })) });
      }
      const body = await readJson(request);
      const name = String(body?.name || "").normalize("NFC").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
      const level = Math.floor(Number(body?.level)), add = Math.floor(Number(body?.add));
      if (!name) return json(request, { ok: false, error: "name required" }, 400);
      if (!Number.isFinite(level) || level < 1 || (body?.playId === undefined ? level > 1000 : !candyLevelId(level))) return json(request, { ok: false, error: "bad level" }, 400);
      // v2: { name, level, score, stars, playId }. The play is counted once whatever the retries; the player's points
      // grow only by what beats this level's own best, so replaying one level cannot pile points up.
      if (body?.playId !== undefined) {
        const playId = String(body.playId), score = Math.floor(Number(body?.score)), stars = Math.floor(Number(body?.stars) || 0);
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(playId)) return json(request, { ok: false, error: "bad play" }, 400);
        if (!Number.isFinite(score) || score < 0 || score > 200000) return json(request, { ok: false, error: "bad points" }, 400);
        if (stars < 0 || stars > 3) return json(request, { ok: false, error: "bad stars" }, 400);
        const now = Date.now(), fresh = "NOT EXISTS (SELECT 1 FROM candy_plays WHERE play_id = ?1)";
        // one transaction: the points (only what beats the level's best), the level's best, then the play's id; a play
        // already counted changes nothing, a failed batch changes nothing and the retry counts it
        const [pts] = await env.DB.batch([
          env.DB.prepare(`INSERT INTO candy_players (name, level, points, games, updated_at)
            SELECT ?2, CASE WHEN ?3 > 2000 THEN ?3 - 1000 WHEN ?3 > 1000 THEN 1 ELSE ?3 END, MAX(0, ?4 - COALESCE((SELECT best FROM candy_level_best WHERE name = ?2 AND level = ?3), 0)), 1, ?5 WHERE ${fresh}
            ON CONFLICT(name) DO UPDATE SET level = MAX(candy_players.level, excluded.level), points = candy_players.points + excluded.points,
            games = candy_players.games + 1, updated_at = excluded.updated_at`).bind(playId, name, level, score, now),
          env.DB.prepare(`INSERT INTO candy_level_best (name, level, best, stars, updated_at) SELECT ?2, ?3, ?4, ?6, ?5 WHERE ${fresh}
            ON CONFLICT(name, level) DO UPDATE SET best = MAX(candy_level_best.best, excluded.best), stars = MAX(candy_level_best.stars, excluded.stars), updated_at = excluded.updated_at`).bind(playId, name, level, score, now, stars),
          env.DB.prepare("INSERT INTO candy_plays (play_id, name, level, score, created_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(play_id) DO NOTHING").bind(playId, name, level, score, now)
        ]);
        if (Number(pts?.meta?.changes || 0) !== 1) return json(request, { ok: true, counted: false });
        hint(env, ctx, "candy", "games");
        return json(request, { ok: true, counted: true });
      }
      if (!Number.isFinite(add) || add < 0 || add > 200000) return json(request, { ok: false, error: "bad points" }, 400);
      await env.DB.prepare(`INSERT INTO candy_players (name, level, points, games, updated_at) VALUES (?1, ?2, ?3, 1, ?4)
        ON CONFLICT(name) DO UPDATE SET level = MAX(candy_players.level, excluded.level), points = candy_players.points + excluded.points,
        games = candy_players.games + 1, updated_at = excluded.updated_at`).bind(name, level, add, Date.now()).run();
      hint(env, ctx, "candy", "games");
      return json(request, { ok: true });
    }

    // Konfektes progress per player name (stars per level, collection, badges): GET ?name=, POST { name, data }.
    // The server merges, never overwrites: stars and the furthest level keep their highest, the collection and
    // badges only grow, so two computers saving out of order lose nothing.
    if (url.pathname === "/api/candy/progress" && (method === "GET" || method === "POST")) {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      const nameOf = (v) => String(v || "").normalize("NFC").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
      const parse = (t) => { try { const o = JSON.parse(t); return o && typeof o === "object" ? o : {}; } catch { return {}; } };
      if (method === "GET") {
        // A replay, a queued progress upload and a confirmed play can all
        // refer to the same leg. Count it once at its best star rating.
        if (url.searchParams.get("challenges") === "1") {
          const totals = new Map();
          const add = (name, level, stars) => {
            if (!Number.isInteger(level) || level <= 1000 || level > CANDY_ISLAND_END ||
                !Number.isInteger(stars) || stars < 1 || stars > 3) return;
            if (!totals.has(name)) totals.set(name, {});
            const st = totals.get(name);
            st[level] = Math.max(st[level] || 0, stars);
          };
          const saves = await env.DB.prepare("SELECT name, json_extract(data, '$.st') AS stars FROM candy_progress WHERE json_valid(data)").all();
          for (const r of saves.results || []) {
            for (const [lv, stars] of Object.entries(parse(r.stars))) add(r.name, Number(lv), stars);
          }
          const plays = await env.DB.prepare("SELECT name, level, stars FROM candy_level_best WHERE level > 1000 AND level <= ?1 AND stars > 0").bind(CANDY_ISLAND_END).all();
          for (const r of plays.results || []) add(r.name, r.level, r.stars);
          return json(request, { ok: true, players: Array.from(totals, ([name, st]) => ({ name, st })) });
        }
        // ?coffee=1: every player's Kafijas pasaule progress, for its records
        if (url.searchParams.get("coffee") === "1") {
          const rows = await env.DB.prepare("SELECT name, data FROM candy_progress WHERE data LIKE '%\"cw\"%' ORDER BY updated_at DESC LIMIT 300").all();
          return json(request, { ok: true, players: (rows.results || []).map((r) => ({ name: r.name, cw: candyMerge({}, parse(r.data)).cw })).filter((p) => p.cw) });
        }
        const name = nameOf(url.searchParams.get("name"));
        if (!name) return json(request, { ok: false, error: "name required" }, 400);
        const row = await env.DB.prepare("SELECT data FROM candy_progress WHERE name = ?1").bind(name).first();
        // A confirmed play may have arrived before its separate progress upload.
        const records = await env.DB.prepare("SELECT level, best, stars FROM candy_level_best WHERE name = ?1").bind(name).all();
        const bests = {}, st = {};
        for (const r of records.results || []) {
          bests[r.level] = r.best;
          if (r.level > 1000) st[r.level] = r.stars;
        }
        return json(request, { ok: true, data: candyMerge({st}, parse(row?.data || "{}")), bests });
      }
      const body = await readJson(request);
      const name = nameOf(body?.name);
      if (!name) return json(request, { ok: false, error: "name required" }, 400);
      const row = await env.DB.prepare("SELECT data FROM candy_progress WHERE name = ?1").bind(name).first();
      const data = candyMerge(parse(row?.data || "{}"), body?.data || {});
      const text = JSON.stringify(data);
      if (text.length > 48000) return json(request, { ok: false, error: "too big" }, 413);
      await env.DB.prepare(`INSERT INTO candy_progress (name, data, updated_at) VALUES (?1, ?2, ?3)
        ON CONFLICT(name) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`).bind(name, text, Date.now()).run();
      if (text !== row?.data) hint(env, ctx, "progress", "games");
      return json(request, { ok: true, data });
    }

    // Kaķu miegs' players (the cats' puzzle in the calendar's middle): GET the list by furthest level; POST
    // { name, level } after a level is made: the level kept at its highest (a retry or an older save changes nothing)
    if (url.pathname === "/api/catnap/players" && (method === "GET" || method === "POST")) {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      if (method === "GET") {
        const rows = await env.DB.prepare("SELECT name, level FROM catnap_players ORDER BY level DESC, updated_at ASC LIMIT 200").all();
        return json(request, { ok: true, players: (rows.results || []).map((r) => ({ name: r.name, level: Number(r.level) || 1 })) });
      }
      const body = await readJson(request);
      const name = String(body?.name || "").normalize("NFC").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
      const level = Math.floor(Number(body?.level));
      if (!name) return json(request, { ok: false, error: "name required" }, 400);
      if (!Number.isFinite(level) || level < 1 || level > 100000) return json(request, { ok: false, error: "bad level" }, 400);
      await env.DB.prepare(`INSERT INTO catnap_players (name, level, updated_at) VALUES (?1, ?2, ?3)
        ON CONFLICT(name) DO UPDATE SET level = MAX(catnap_players.level, excluded.level),
        updated_at = CASE WHEN excluded.level > catnap_players.level THEN excluded.updated_at ELSE catnap_players.updated_at END`).bind(name, level, Date.now()).run();
      hint(env, ctx, "catnap", "games");
      return json(request, { ok: true });
    }

    // Saldumu Burbuļi's records (the bubble shooter in the calendar's middle): GET the list; POST
    // { name, level, stars, points, proBest } after a save: the player's totals, each kept at its highest
    if (url.pathname === "/api/bubble/players" && (method === "GET" || method === "POST")) {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      if (method === "GET") {
        const rows = await env.DB.prepare("SELECT name, level, stars, points, pro_best FROM bubble_players ORDER BY points DESC, level DESC, stars DESC LIMIT 200").all();
        return json(request, { ok: true, players: (rows.results || []).map((r) => ({ name: r.name, level: Number(r.level) || 1, stars: Number(r.stars) || 0, points: Number(r.points) || 0, proBest: Number(r.pro_best) || 0 })) });
      }
      const body = await readJson(request);
      const name = String(body?.name || "").normalize("NFC").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
      const n = (v, max) => { const x = Math.floor(Number(v)); return Number.isFinite(x) && x >= 0 && x <= max ? x : -1; };
      const level = n(body?.level, 1000), stars = n(body?.stars, 3000), points = n(body?.points, 100000000), proBest = n(body?.proBest, 10000000);
      if (!name) return json(request, { ok: false, error: "name required" }, 400);
      if (level < 1 || stars < 0 || points < 0 || proBest < 0) return json(request, { ok: false, error: "bad numbers" }, 400);
      await env.DB.prepare(`INSERT INTO bubble_players (name, level, stars, points, pro_best, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
        ON CONFLICT(name) DO UPDATE SET level = MAX(bubble_players.level, excluded.level), stars = MAX(bubble_players.stars, excluded.stars),
        points = MAX(bubble_players.points, excluded.points), pro_best = MAX(bubble_players.pro_best, excluded.pro_best), updated_at = excluded.updated_at`).bind(name, level, stars, points, proBest, Date.now()).run();
      hint(env, ctx, "bubble", "games");
      return json(request, { ok: true });
    }

    // Biljards' records: GET today's shared table, this Riga week (each day's best added up), the journey's stars (levels:
    // a digit for each) and everyone's totals with their statistics (vs: { opponent: [won, lost] }); POST { id, name, mode, day,
    // score, won, run, lvl, stars, vs, shots, hits, pots, fouls, cup (1: the game won a tournament) } after a game. The id counts a game once whatever the retries.
    if (url.pathname === "/api/pool/players" && (method === "GET" || method === "POST")) {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Riga", year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.now());
      const shift = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
      if (method === "GET") {
        const monday = shift(today, -((new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7));
        const [day, week, all, way, duel, stat] = await env.DB.batch([
          env.DB.prepare("SELECT name, score FROM pool_days WHERE day = ?1 ORDER BY score DESC, updated_at ASC LIMIT 100").bind(today),
          env.DB.prepare("SELECT name, SUM(score) AS score FROM pool_days WHERE day >= ?1 AND day <= ?2 GROUP BY name ORDER BY SUM(score) DESC LIMIT 100").bind(monday, today),
          env.DB.prepare("SELECT name, points, games, wins, run FROM pool_players ORDER BY points DESC, updated_at ASC LIMIT 200"),
          env.DB.prepare("SELECT name, lvl, stars FROM pool_path ORDER BY name LIMIT 20000"),
          env.DB.prepare("SELECT name, vs, won, lost FROM pool_vs ORDER BY name, vs LIMIT 20000"),
          env.DB.prepare("SELECT name, shots, hits, pots, fouls, streak, best, cups FROM pool_stats LIMIT 1000")
        ]);
        const path = new Map(), players = new Map((all.results || []).map((p) => [p.name, { ...p, vs: {} }]));
        for (const { name: n, ...r } of stat.results || []) if (players.has(n)) Object.assign(players.get(n), r);
        for (const r of duel.results || []) if (players.has(r.name)) players.get(r.name).vs[r.vs] = [r.won, r.lost];
        for (const r of way.results || []) { const p = path.get(r.name) || { name: r.name, stars: 0, levels: [] }; p.stars += r.stars; while (p.levels.length < r.lvl) p.levels.push(0); p.levels[r.lvl] = r.stars; path.set(r.name, p); }
        return json(request, { ok: true, day: today, today: day.results || [], week: week.results || [], players: [...players.values()], path: [...path.values()].map((p) => ({ ...p, levels: Array.from(p.levels, (n) => n || 0).join("") })).sort((a, b) => b.stars - a.stars) });
      }
      const body = await readJson(request);
      const clean = (v) => String(v || "").normalize("NFC").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40), name = clean(body?.name);
      const id = String(body?.id || ""), score = Number(body?.score), run = Number(body?.run), won = body?.won ? 1 : 0, now = Date.now();
      if (!name) return json(request, { ok: false, error: "name required" }, 400);
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return json(request, { ok: false, error: "bad play" }, 400);
      if (!["daily", "cpu", "duo", "path"].includes(body?.mode)) return json(request, { ok: false, error: "bad mode" }, 400);
      // the client stops at 10 000; a run is fifteen balls at most
      if (!Number.isInteger(score) || score < 0 || score > 10000 || !Number.isInteger(run) || run < 0 || run > 15) return json(request, { ok: false, error: "bad score" }, 400);
      const lvl = Number(body?.lvl), stars = Number(body?.stars);
      if (body.mode === "path" && (!Number.isInteger(lvl) || lvl < 0 || lvl > 99 || !Number.isInteger(stars) || stars < 1 || stars > 3)) return json(request, { ok: false, error: "bad level" }, 400);
      // an older page sends no statistics: the game still counts
      const count = ["shots", "hits", "pots", "fouls"].map((k) => Number(body?.[k] ?? 0)), vs = body.mode === "cpu" || body.mode === "duo" ? clean(body?.vs) : "";
      if (count.some((n) => !Number.isInteger(n) || n < 0 || n > 500) || count[1] > count[0] || count[2] > 15 || (vs && (body.mode === "cpu" ? !/^[0-9]$/.test(vs) : /^\d*$/.test(vs) || vs === name))) return json(request, { ok: false, error: "bad statistics" }, 400);
      const fresh = "NOT EXISTS (SELECT 1 FROM pool_plays WHERE id = ?1)", work = [
        env.DB.prepare(`INSERT INTO pool_players (name, points, games, wins, run, updated_at) SELECT ?2, ?3, 1, ?4, ?5, ?6 WHERE ${fresh}
          ON CONFLICT(name) DO UPDATE SET points = pool_players.points + excluded.points, games = pool_players.games + 1, wins = pool_players.wins + excluded.wins,
          run = MAX(pool_players.run, excluded.run), updated_at = excluded.updated_at`).bind(id, name, score, body.mode === "cpu" ? won : 0, run, now)
      ];
      if (body.mode !== "path") work.push(env.DB.prepare(`INSERT INTO pool_stats (name, shots, hits, pots, fouls, streak, best, cups) SELECT ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?9 WHERE ${fresh}
          ON CONFLICT(name) DO UPDATE SET shots = pool_stats.shots + excluded.shots, hits = pool_stats.hits + excluded.hits, pots = pool_stats.pots + excluded.pots, fouls = pool_stats.fouls + excluded.fouls, cups = pool_stats.cups + excluded.cups,
          streak = CASE ?8 WHEN 0 THEN pool_stats.streak ELSE (pool_stats.streak + 1) * excluded.streak END,
          best = MAX(pool_stats.best, CASE ?8 WHEN 0 THEN 0 ELSE (pool_stats.streak + 1) * excluded.streak END)`).bind(id, name, ...count, vs ? won : 0, vs ? 1 : 0, body.mode === "cpu" && won && body.cup ? 1 : 0));
      if (vs) work.push(env.DB.prepare(`INSERT INTO pool_vs (name, vs, won, lost) SELECT ?2, ?3, ?4, ?5 WHERE ${fresh}
          ON CONFLICT(name, vs) DO UPDATE SET won = pool_vs.won + excluded.won, lost = pool_vs.lost + excluded.lost`).bind(id, name, vs, won, 1 - won));
      // the shared table is one day's: today's, or yesterday's sent late (a night shift, a lost network)
      if (body.mode === "daily" && (body.day === today || body.day === shift(today, -1))) work.push(
        env.DB.prepare(`INSERT INTO pool_days (day, name, score, updated_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(day, name) DO UPDATE SET score = excluded.score, updated_at = excluded.updated_at
          WHERE excluded.score > pool_days.score`).bind(body.day, name, score, now));
      if (body.mode === "path") work.push(env.DB.prepare("INSERT INTO pool_path (name, lvl, stars, updated_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(name, lvl) DO UPDATE SET stars = MAX(pool_path.stars, excluded.stars), updated_at = excluded.updated_at").bind(name, lvl, stars, now));
      work.push(env.DB.prepare("INSERT INTO pool_plays (id, created_at) VALUES (?1, ?2) ON CONFLICT(id) DO NOTHING").bind(id, now));
      await env.DB.batch(work);
      hint(env, ctx, "pool", "games");
      return json(request, { ok: true });
    }

    // Konfektes' week cup: the days of this Riga week (Mon-Sun), each name's three best daily scores added up, so
    // colleagues on different shifts can still count; ?week=YYYY-MM-DD (any day of the week) for another week.
    if (url.pathname === "/api/candy/week" && method === "GET") {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      const rigaFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Riga", year: "numeric", month: "2-digit", day: "2-digit" });
      const asked = String(url.searchParams.get("week") || "");
      const base = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : rigaFmt.format(Date.now());
      const d0 = new Date(base + "T12:00:00Z"), mon = new Date(d0.getTime() - ((d0.getUTCDay() + 6) % 7) * 86400000);
      const from = mon.toISOString().slice(0, 10), to = new Date(mon.getTime() + 6 * 86400000).toISOString().slice(0, 10);
      const rows = await env.DB.prepare("SELECT name, day, MAX(score) AS score FROM candy_scores WHERE day >= ?1 AND day <= ?2 GROUP BY name, day").bind(from, to).all();
      return json(request, { ok: true, from, to, cup: candyWeekCup(rows.results || []) });
    }

    if (url.pathname === "/api/art-likes" && (method === "GET" || method === "POST")) {
      if (!env.DB) return json(request, { ok: false, error: "no database" }, 503);
      const voter = (await sha256Hex("art-like:" + (request.headers.get("authorization") || ""))).slice(0, 32);
      if (method === "GET") {
        const ids = String(url.searchParams.get("ids") || "").split(",").filter((id) => /^[a-f0-9]{32}$/.test(id)).slice(0, 200);
        if (!ids.length) return json(request, { ok: true, likes: {}, mine: [] });
        const marks = ids.map((_, i) => "?" + (i + 1)).join(",");
        const [counts, mine] = await env.DB.batch([
          env.DB.prepare(`SELECT art_id, COUNT(*) AS n FROM art_likes WHERE art_id IN (${marks}) GROUP BY art_id`).bind(...ids),
          env.DB.prepare(`SELECT art_id FROM art_likes WHERE voter = ?${ids.length + 1} AND art_id IN (${marks})`).bind(...ids, voter)
        ]);
        const likes = {};
        (counts.results || []).forEach((row) => { likes[row.art_id] = Number(row.n) || 0; });
        return json(request, { ok: true, likes, mine: (mine.results || []).map((row) => row.art_id) });
      }
      const body = await readJson(request);
      const artId = String(body?.artId || "");
      if (!/^[a-f0-9]{32}$/.test(artId)) return json(request, { ok: false, error: "artId required" }, 400);
      if (body?.like === false) {
        await env.DB.prepare("DELETE FROM art_likes WHERE art_id = ?1 AND voter = ?2").bind(artId, voter).run();
      } else {
        await env.DB.prepare("INSERT OR IGNORE INTO art_likes (art_id, voter, created_at) VALUES (?1, ?2, ?3)").bind(artId, voter, Date.now()).run();
      }
      const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM art_likes WHERE art_id = ?1").bind(artId).first();
      return json(request, { ok: true, count: Number(row?.n) || 0, liked: body?.like !== false });
    }

    if (url.pathname === "/api/skins" && method === "GET") {
      if (url.searchParams.get("board") === "1") {
        const skins = await readSkins(env, true);
        const key = Object.keys(skins).find(k => k.trim().toUpperCase() === "SYSTEM-CHALKBOARD");
        return json(request, key ? { [key]: skins[key] } : {});
      }
      if (!url.searchParams.has("rev")) return json(request, await readSkins(env));
      // The version travels with this exact value, including at a lagging edge.
      // Legacy values have no version and stay readable until the next real edit.
      const { value, metadata } = await env.MINKA_EMOJI.getWithMetadata(SKINS_KEY);
      const raw = value || "{}";
      const rev = metadata?.revision || "";
      const same = rev && url.searchParams.get("rev") === rev;
      return jsonText(request, same ? null : raw, same ? 204 : 200, { "x-rg-revision": rev });
    }

    if (url.pathname === "/api/skins" && method === "POST") {
      const body = await readJson(request);
      const worker = cleanSkinWorker(body?.worker);
      if (!worker) {
        return json(request, { ok: false, error: "worker must be 1-64 characters" }, 400);
      }
      if (!Object.prototype.hasOwnProperty.call(body || {}, "skin")) {
        return json(request, { ok: false, error: "skin required" }, 400);
      }

      let skin = body.skin === null ? null : cleanSkinValue(body.skin);
      if (body.skin !== null && !skin) {
        return json(request, { ok: false, error: "invalid skin" }, 400);
      }
      const skinLocked = await cardLockDenied(request, env, worker, body?.mediaSession);
      if (skinLocked) return skinLocked;

      const skins = await readSkins(env, true);
      const previousArtId = skinArtId(skins[worker]);
      // Old clients ignore unknown parts when they save a different field.
      // Keep the finish unless a capable editor removed it or the card was cleared.
      if (skin && skin !== "av:1" && body.lookVersion !== 2 && !/(^|;)u2:/.test(skin)) {
        const finish = String(skins[worker] || "").split(";").find(part => /^u2:[0gm][0ho]s?$/.test(part));
        if (finish) {
          skin = cleanSkinValue(skin + ";" + finish);
          if (!skin) return json(request, { ok: false, error: "invalid skin" }, 400);
        }
      }
      const nextArtId = skinArtId(skin);
      if (skin === null) delete skins[worker];
      else skins[worker] = skin;
      await env.MINKA_EMOJI.put(SKINS_KEY, JSON.stringify(skins), { metadata: { revision: crypto.randomUUID() } });
      hint(env, ctx, worker === "SYSTEM-CHALKBOARD" ? "board" : "skins");
      if (previousArtId && previousArtId !== nextArtId) {
        await env.MINKA_EMOJI.delete(SKIN_ART_PREFIX + previousArtId);
      }
      return json(request, { ok: true, worker, skin });
    }

    if (url.pathname === "/api/bed-care" && method === "GET") {
      return json(request, { ok: true, items: await readBedCare(env) });
    }

    if (url.pathname === "/api/bed-care" && method === "POST") {
      const body = await readJson(request, 8 * 1024);
      const item = cleanBedCareItem(body?.item);
      if (!item) return json(request, { ok: false, error: "invalid item" }, 400);

      const now = Date.now();
      const requestedAt = Math.trunc(Number(body?.changedAt));
      const changedAt = Number.isFinite(requestedAt) && requestedAt > 0
        ? Math.min(requestedAt, now + 5 * 60 * 1000)
        : now;
      const items = await readBedCare(env);
      items[item] = { changedAt, updatedAt: now };
      await env.MINKA_EMOJI.put(BED_CARE_KEY, JSON.stringify(items));
      return json(request, { ok: true, items });
    }

    // /rad night: order of the radiologists' and the residents' night parts
    // (00:00–08:00) and who sleeps in which bed. Its own key, never the
    // radiographers' ns:: plan.
    if (url.pathname === "/api/rad/night" && method === "GET") {
      const date = cleanNsDate(url.searchParams.get("date"));
      if (!date) return json(request, { ok: false, error: "valid date required" }, 400);
      const val = await env.MINKA_EMOJI.get("radnight::" + date);
      return json(request, val ? JSON.parse(val) : {});
    }
    if (url.pathname === "/api/rad/night" && method === "POST") {
      const body = await readJson(request, 16 * 1024);
      const date = cleanNsDate(body?.date);
      if (!date) return json(request, { ok: false, error: "valid date required" }, 400);
      const plan = cleanRadNight(body);
      if (!plan) return json(request, { ok: false, error: "Invalid night plan" }, 400);
      const previousRaw = await env.MINKA_EMOJI.get("radnight::" + date);
      const previous = previousRaw ? JSON.parse(previousRaw) : null;
      if (previous?.savedAt > plan.savedAt) return json(request, { ok: false, error: "Newer night plan exists", plan: previous }, 409);
      await env.MINKA_EMOJI.put("radnight::" + date, JSON.stringify(plan), { expirationTtl: 120 * 86400 });
      return json(request, { ok: true, plan });
    }

    if ((url.pathname === "/api/ns-order" || url.pathname === "/api/ns-rooms") && method === "GET") {
      const date = cleanNsDate(url.searchParams.get("date"));
      if (!date) return json(request, { ok: false, error: "valid date required" }, 400);
      const kind = url.pathname.endsWith("order") ? "order" : "rooms";
      const known = url.searchParams.get("rev");
      const {rev,value} = await nightState(env,date,kind,known);
      if (known === null || env.NIGHT_D1 !== "1") return json(request,value);
      if (known === rev && (!value || !value.savedAt)) return jsonText(request,null,204);
      return json(request,{...value, rev});
    }

    if (url.pathname === "/api/ns-order" && method === "POST") {
      const body = await readJson(request, 64 * 1024);
      const date = cleanNsDate(body?.date);
      if (!date) return json(request, { ok: false, error: "valid date required" }, 400);

      const {value: previous, rev} = await nightState(env,date,"order");
      if (env.NIGHT_D1 === "1" && body.base !== undefined ? body.base !== rev : previous?.savedAt > Number(body.savedAt || 0))
        return json(request, {ok:false,error:"Newer night plan exists"}, 409);
      const now = Date.now();
      const current = cleanNightRevision({...body,from:now},now);
      if(!current) return json(request,{ok:false,error:"Invalid night plan"},400);
      const revisions=mergeNightHistory(previous?.order ? previous : null,body.revisions,current,now);
      if(revisions.length>64) return json(request,{ok:false,error:"Night history limit reached"},409);
      // Retain authenticated plan history for the model's bounded lookback.
      const ttl = nsTtl(date) + 42 * 86400;
      const orderPayload = {
        order: current.order,
        sh: current.sh,
        ei: current.ei,
        revisions,
        mode: body.mode === "freq" ? "freq" : "fatigue",
        savedAt: cleanNsSavedAt(body.savedAt)
      };

      if (env.NIGHT_D1 === "1") {
        const next = await commitNight(env,ctx,date,"order",orderPayload,rev,ttl);
        return next ? json(request,{ok:true,rev:next}) : json(request,{ok:false,error:"conflict"},409);
      }

      await env.MINKA_EMOJI.put(
        "ns::" + date,
        JSON.stringify(orderPayload),
        { expirationTtl: ttl }
      );

      ctx.waitUntil(pushNightStats(env, {
        date,
        savedAt: orderPayload.savedAt,
        order: orderPayload.order,
        sh: orderPayload.sh,
        ei: orderPayload.ei
      }, orderPayload));

      return json(request, { ok: true });
    }

    if (url.pathname === "/api/ns-rooms" && method === "POST") {
      const body = await readJson(request, 16 * 1024);
      const date = cleanNsDate(body?.date);
      if (!date) return json(request, { ok: false, error: "valid date required" }, 400);

      const beds = (body.beds && typeof body.beds === "object") ? body.beds : {};
      const ttl = nsTtl(date);

      const roomsPayload = {
        beds: {
          main_left_top: cleanNsName(beds.main_left_top),
          main_left_bottom: cleanNsName(beds.main_left_bottom),
          main_right_top: cleanNsName(beds.main_right_top),
          nmp_center: cleanNsName(beds.nmp_center)
        },
        savedAt: cleanNsSavedAt(body.savedAt)
      };

      if (env.NIGHT_D1 === "1") {
        const {value: previous,rev} = await nightState(env,date,"rooms");
        if (body.base !== undefined ? body.base !== rev : previous.savedAt > roomsPayload.savedAt)
          return json(request,{ok:false,error:"conflict"},409);
        const next = await commitNight(env,ctx,date,"rooms",roomsPayload,rev,ttl);
        return next ? json(request,{ok:true,rev:next}) : json(request,{ok:false,error:"conflict"},409);
      }

      await env.MINKA_EMOJI.put(
        "nsrooms::" + date,
        JSON.stringify(roomsPayload),
        { expirationTtl: ttl }
      );

      ctx.waitUntil(pushNightStats(env, {
        date,
        savedAt: roomsPayload.savedAt,
        beds: roomsPayload.beds
      }));

      return json(request, { ok: true });
    }


    if (url.pathname === "/api/ns-stats" && method === "GET") {
      try {
        const check = { known: url.searchParams.get("rev") };
        const body = await nightStatsBody(env.DB, check);
        return jsonText(request, body, body === null ? 204 : 200,
          check.rev ? { "x-rg-revision": check.rev } : {});
      } catch (err) {
        console.error(JSON.stringify({ message: "Night stats from D1 failed", error: String(err) }));
      }
      // Fallback while D1 is unavailable: the sheet script computes the same.
      if (!env.NS_STATS_URL) {
        return json(request, { ok: false, error: "NS_STATS_URL missing" }, 500);
      }
      try {
        const upstream = await fetch(appsScriptUrl(env.NS_STATS_URL, env), {
          method: "GET",
          headers: { accept: "application/json" }
        });
        const text = await upstream.text();
        if (!upstream.ok) {
          return json(request, { ok: false, error: "Upstream night stats fetch failed", status: upstream.status }, 502);
        }
        try {
          return json(request, JSON.parse(text));
        } catch (err) {
          return json(request, { ok: false, error: "Upstream night stats returned invalid JSON" }, 502);
        }
      } catch (err) {
        return json(request, { ok: false, error: "Night stats proxy failed" }, 502);
      }
    }

    if (url.pathname === "/api/schedule" && method === "GET") {
      if (!env.SOURCE_URL) {
        return json(request, { ok: false, error: "SOURCE_URL missing" }, 500);
      }
      let knownCarryovers;
      try {
        knownCarryovers = JSON.parse(env.KNOWN_CARRYOVERS_JSON || 'null');
        if (!knownCarryovers || typeof knownCarryovers !== 'object' || Array.isArray(knownCarryovers)) throw new Error();
      } catch (_) {
        return json(request, { ok: false, error: "Schedule exceptions unavailable" }, 503);
      }
      // Serve the last good copy of the Apps Script reply (refreshed by the
      // cron and in the background), so a reload no longer waits ~8 s on
      // Google. Any problem with the copy falls through to the live fetch.
      // A device still signed in with the password itself gets its own token
      // here (the schedule is loaded once per start and every 2 minutes).
      const upgrade = auth === "password" && env.DB
        ? { "x-minka-token": await createSession(env, "upgrade") } : {};
      // Carryover exceptions can change even when both sheets are identical.
      const suffix = "." + await sha256Hex(env.KNOWN_CARRYOVERS_JSON);
      const rev = url.searchParams.get("rev") || "";
      const known = rev.endsWith(suffix) ? rev.slice(0,-suffix.length) : "";
      const cached = await serveScheduleSnapshot(env, ctx, knownCarryovers, known);
      if (cached) {
        const headers = { "x-schedule-age": String(cached.age), ...upgrade };
        if (cached.hash) headers["x-rg-revision"] = cached.hash + suffix;
        return cached.body ? json(request,cached.body,200,headers) : jsonText(request,null,204,headers);
      }
      const upstream = await fetch(appsScriptUrl(env.SOURCE_URL, env), {
        method: "GET",
        headers: { accept: "application/json" }
      });
      if (!upstream.ok) {
        return json(request, { ok: false, error: "Upstream schedule fetch failed", status: upstream.status }, 502);
      }
      const data = await upstream.json();
      return json(request, { ...dropSheetCopies(data), knownCarryovers }, 200, upgrade);
    }

    // The precomputed fatigue (see refreshFatigue): read once per new roster or roster day, never per day switch.
    if (url.pathname === "/api/fatigue" && method === "GET") {
      const read = () => env.DB ? env.DB.prepare("SELECT body FROM upstream_cache WHERE key = ?1").bind(FATIGUE_KEY).first().catch(() => null) : null;
      // Never computed while a page waits: the cron and the night plan saves keep it ready; a missing row (a wiped
      // cache) is made after this answer and the page keeps its own model until its next try.
      const row = await read();
      ctx.waitUntil(refreshFatigue(env).catch((error) => console.error(JSON.stringify({ message: "Fatigue precompute failed", error: String(error) }))));
      if (!row || !row.body) return json(request, { ok: false, error: "Fatigue unavailable" }, 503);
      return jsonText(request, row.body);
    }

    if (channel && method === "POST") {
      const origin = allowedOrigin(request.headers.get("origin"));
      if (!env.BOLUS_LIVE || !origin) return json(request, { ok: false }, 403);
      const ticket = await env.BOLUS_LIVE.getByName(channel).ticket(origin);
      return json(request, { ticket });
    }

    if (url.pathname === "/api/bolus" && method === "GET") {
      return readBolus(request, env.DB, url.searchParams.get("rev"), env.BOLUS_LIVE);
    }

    if (url.pathname === "/api/bolus" && method === "POST") {
      const body = await readJson(request, 8 * 1024);
      if (!body) return json(request, { ok: false, error: "invalid body" }, 400);
      const result = await handleBolusPost(env, ctx, body);
      // A missed hint is repaired by polling. Never turn a committed write
      // into a failed save (and a possible duplicate) if the stream is down.
      if (result.body.ok) hint(env,ctx,"changed");
      return json(request, result.body, result.status);
    }

    // Radiologist/resident rota and everyone's absences, read from the stored
    // grids (see ./rota.js); rebuilt only when a grid changes. /api/absences
    // is the small part the radiographer calendar needs; /api/rad/schedule
    // is the rota in /api/schedule's shape for the /rad app.
    if ((url.pathname === "/api/rota" || url.pathname === "/api/absences" || url.pathname === "/api/rad/schedule" || url.pathname === "/api/dept-doctors") && method === "GET") {
      if (!(await loadRota(env))) return json(request, { ok: false, error: "Rota unavailable" }, 503);
      const body = url.pathname === "/api/absences" ? ROTA_CACHE.absences : url.pathname === "/api/rad/schedule" ? ROTA_CACHE.rad
        : url.pathname === "/api/dept-doctors" ? ROTA_CACHE.dept : ROTA_CACHE.body;
      return new Response(body, { headers: { ...cors(request), "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }

    if (url.pathname === "/api/grid" && method === "GET") {
      const src = url.searchParams.get("src") === "tech" ? "tech" : "doc";
      let stored = await env.MINKA_EMOJI.getWithMetadata("grid:" + src, { type: "text" });
      if (!stored || !stored.value) {
        await refreshGrid(env, src);
        stored = await env.MINKA_EMOJI.getWithMetadata("grid:" + src, { type: "text" });
      }
      if (!stored || !stored.value) return json(request, { ok: false, error: "Grid unavailable" }, 503);
      return new Response(stored.value, { headers: { ...cors(request), "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }

    if (url.pathname === "/api/residents" && method === "GET") {
      if (!env.RESIDENTS_SOURCE_URL) {
        return json(request, { ok: false, error: "RESIDENTS_SOURCE_URL missing" }, 500);
      }
      const upstream = await fetch(appsScriptUrl(env.RESIDENTS_SOURCE_URL, env), {
        method: "GET",
        headers: { accept: "application/json" }
      });
      if (!upstream.ok) {
        return json(request, { ok: false, error: "Upstream residents fetch failed", status: upstream.status }, 502);
      }
      const data = await upstream.json();
      return json(request, data);
    }

    return json(request, { ok: false, error: "Not found" }, 404);
}

export default worker;


// Laikapstākļi Rīgā (OpenWeatherMap) visiem lietotājiem no viena malas keša.
// Atslēga ir tikai šeit, Worker slepenajā vērtībā OWM_KEY (npx wrangler secret
// put OWM_KEY), nevis pārlūka kodā. OWM tiek vaicāts ne biežāk kā reizi
// 10 minūtēs, lai cik skatījumu būtu, tāpēc limits netiek aizsniegts.
const OWM_BASE = "https://api.openweathermap.org/data/2.5/";
const WEATHER_TTL_SECONDS = 600;
async function weatherResponse(request, env, ctx) {
  if (!env.OWM_KEY) return json(request, { ok: false, error: "OWM_KEY missing" }, 503);
  const cache = caches.default;
  const key = new Request(new URL("/__cache/weather-riga-owm-v1", request.url).toString());
  let cached = await cache.match(key);
  if (!cached) {
    const query = "q=Riga&units=metric&appid=" + encodeURIComponent(env.OWM_KEY);
    const [current, forecast] = await Promise.all([
      fetch(OWM_BASE + "weather?" + query, { headers: { accept: "application/json" } }),
      fetch(OWM_BASE + "forecast?" + query, { headers: { accept: "application/json" } })
    ]);
    if (!current.ok) return json(request, { ok: false, error: "Weather unavailable", status: current.status }, 502);
    const body = JSON.stringify({
      ok: true,
      current: await current.json(),
      forecast: forecast.ok ? await forecast.json() : null,
      at: Date.now()
    });
    cached = new Response(body, {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + WEATHER_TTL_SECONDS }
    });
    ctx.waitUntil(cache.put(key, cached.clone()));
  }
  const headers = new Headers(cors(request));
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(cached.body, { headers });
}

/* Ziņas (LSM + Austrumu slimnīca, sk. ./news.js): savāktas reizi 10 minūtēs
   visiem kopā. Ja visi avoti reizē neatbild, atdod pēdējo labo kopiju no D1. */
const NEWS_TTL_SECONDS = 600;
const NEWS_KEY = "news";
async function newsResponse(request, env, ctx) {
  const cache = caches.default;
  const key = new Request(new URL("/__cache/news-v1", request.url).toString());
  let body = null;
  const hit = await cache.match(key);
  if (hit) body = await hit.text();
  if (!body) {
    const { collectNews } = await import("./news.js");
    const news = await collectNews(fetch);
    if (news.items.length) {
      body = JSON.stringify({ ok: true, ...news });
      ctx.waitUntil(cache.put(key, new Response(body, {
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + NEWS_TTL_SECONDS }
      })));
      if (env.DB) ctx.waitUntil(ensureUpstreamCache(env.DB).then(() => env.DB.prepare(`
        INSERT INTO upstream_cache (key, body, fetched_at) VALUES (?1, ?2, ?3)
        ON CONFLICT(key) DO UPDATE SET body = excluded.body, fetched_at = excluded.fetched_at, last_error = NULL
      `).bind(NEWS_KEY, body, news.at).run()).catch(() => {}));
    } else {
      console.error(JSON.stringify({ message: "News sources failed", status: news.status }));
      const row = env.DB ? await env.DB.prepare("SELECT body FROM upstream_cache WHERE key = ?1").bind(NEWS_KEY).first().catch(() => null) : null;
      if (!row || !row.body) return json(request, { ok: false, error: "News unavailable", status: news.status }, 502);
      body = row.body;
    }
  }
  const headers = new Headers(cors(request));
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(body, { headers });
}

// Browsers may call this API only from the app's own pages: rgapp.page, the
// GitHub Pages test copy and local/LAN dev servers. Any other site gets no
// CORS header, so its scripts cannot read the answers.
function allowedOrigin(origin) {
  if (origin === "https://rgapp.page" || origin === "https://rg2055.github.io") return origin;
  try {
    const u = new URL(origin);
    if (u.protocol === "http:" && /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|[\w-]+\.local)$/.test(u.hostname)) return origin;
  } catch { /* no or bad Origin */ }
  return "";
}

function cors(request) {
  const origin = allowedOrigin(request.headers.get("origin") || "");
  return {
    ...(origin ? { "access-control-allow-origin": origin } : {}),
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-expose-headers": "x-minka-token, x-schedule-age, x-rg-revision",
    // Without this the browser re-sends the OPTIONS preflight before nearly
    // every authorised call, which was half of this worker's traffic.
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}

const RAD_BEDS = ["virtuve1", "virtuve2", "uznemsana", "nodala"];
function cleanRadName(value) {
  const name = String(value || "").replace(/\s+/g, " ").trim();
  return name && name.length <= 80 ? name : "";
}
function cleanRadNight(body) {
  const list = (value) => Array.isArray(value) && value.length <= 12 ? value.map(cleanRadName).filter(Boolean) : null;
  const rd = list(body?.rd), rs = list(body?.rs);
  if (!rd || !rs) return null;
  const beds = {};
  for (const bed of RAD_BEDS) {
    const name = cleanRadName(body?.beds?.[bed]);
    if (name) beds[bed] = name;
  }
  const savedAt = Number(body?.savedAt);
  if (!Number.isFinite(savedAt) || savedAt <= 0 || savedAt > Date.now() + 60000) return null;
  return { rd, rs, beds, savedAt: Math.round(savedAt) };
}

function json(request, data, status = 200, extraHeaders = {}) {
  return jsonText(request, JSON.stringify(data), status, extraHeaders);
}

function jsonText(request, body, status = 200, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: {
      ...cors(request),
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders
    }
  });
}

async function readJson(request, maxBytes = 64 * 1024) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > maxBytes || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0, text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel('body too large');
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } catch (_e) {
    return null;
  } finally {
    reader.releaseLock();
  }
}
