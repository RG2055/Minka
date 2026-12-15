const REACTIONS = new Set(["excellent", "good", "ok", "bad", "terrible"]);
const MESSAGE_KINDS = new Set(["comment", "suggestion"]);
const FEEDBACK_PATHS = new Set([
  "/api/feedback",
  "/api/feedback/days",
  "/api/feedback/month",
  "/api/feedback/rating",
  "/api/feedback/message",
  "/api/feedback/admin",
  "/api/radio"
]);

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

function corsHeaders(request) {
  const origin = allowedOrigin(request.headers.get("origin") || "");
  const headers = new Headers({
    ...(origin ? { "access-control-allow-origin": origin } : {}),
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-max-age": "86400",
    "cache-control": "no-store",
    "vary": "Origin",
    "x-content-type-options": "nosniff"
  });
  return headers;
}

// ── Login check ──────────────────────────────────────────────────────────
// The app sends the same bearer token it uses for minka-api; that worker is
// asked (service binding AUTH) whether it is valid, so the password lives in
// one place. While older cached clients still call without a token, a missing
// token is only logged; REQUIRE_AUTH = "1" turns it into a 401. A wrong token
// is always refused.
const GOOD_TOKENS = new Map();
async function checkAuth(request, env) {
  const header = request.headers.get('authorization') || '';
  if (!header) return 'missing';
  const until = GOOD_TOKENS.get(header);
  if (until && until > Date.now()) return 'ok';
  if (!env.AUTH) return 'unchecked';
  try {
    const r = await env.AUTH.fetch('https://minka-api/api/me', { headers: { authorization: header } });
    // Read the tiny reply: an unread body leaves the minka-api call logged as "canceled".
    await r.arrayBuffer().catch(() => {});
    if (r.ok) {
      if (GOOD_TOKENS.size > 50) GOOD_TOKENS.clear();
      GOOD_TOKENS.set(header, Date.now() + 10 * 60000);
      return 'ok';
    }
    return r.status === 401 ? 'bad' : 'unchecked';
  } catch (_e) {
    // minka-api briefly unreachable: do not lock people out of coffee.
    return 'unchecked';
  }
}
function authRefusal(state, env, path, method) {
  if (state === 'bad') return 'Unauthorized';
  if (state === 'missing') {
    if (env.REQUIRE_AUTH === '1') return 'Unauthorized';
    console.log(JSON.stringify({ message: 'request without login', path, method }));
  }
  return '';
}

function json(request, data, status = 200) {
  const headers = corsHeaders(request);
  headers.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(data), { status, headers });
}

async function readLimitedJson(request, maxBytes = 8 * 1024) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes || !request.body) return null;

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("body too large");
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } catch (_error) {
    return null;
  }
}

function cleanDay(value) {
  const text = String(value || "").trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2020 || year > 2100) return "";
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function cleanReaction(value) {
  const reaction = String(value || "").trim().toLowerCase();
  return REACTIONS.has(reaction) ? reaction : "";
}

function cleanKind(value, optional = false) {
  const kind = String(value || "").trim().toLowerCase();
  if (!kind && optional) return "";
  return MESSAGE_KINDS.has(kind) ? kind : "";
}

function cleanText(value) {
  if (typeof value !== "string") return "";
  const text = value.replace(/\r\n?/g, "\n").trim();
  if (!text || text.length > 700 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) return "";
  return text;
}

function cleanClientId(value) {
  const clientId = String(value || "").trim();
  return /^[a-zA-Z0-9_-]{8,80}$/.test(clientId) ? clientId : "";
}

function cleanEditToken(value, optional = false) {
  const token = String(value || "").trim();
  if (!token && optional) return "";
  // 32 random bytes encoded as unpadded base64url are exactly 43 characters.
  return /^[a-zA-Z0-9_-]{43}$/.test(token) ? token : "";
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value) {
  const hex = String(value || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(hex)) return null;
  const bytes = new Uint8Array(32);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

async function digestEditToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return new Uint8Array(digest);
}

async function hashEditToken(token) {
  return bytesToHex(await digestEditToken(token));
}

function timingSafeEqual(left, right) {
  if (!(left instanceof Uint8Array) || !(right instanceof Uint8Array) || left.byteLength !== right.byteLength) {
    return false;
  }
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(left, right);
  }
  // Node's Web Crypto used by local tests does not expose the Workers-only
  // timingSafeEqual extension. Both inputs are fixed-size SHA-256 digests.
  let difference = 0;
  for (let index = 0; index < left.byteLength; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

async function ownsMessage(env, clientId, editToken) {
  const result = await env.DB.prepare(
    "SELECT edit_token_hash FROM feedback_messages WHERE client_id = ?1"
  ).bind(clientId).all();
  const row = (result.results || [])[0];
  const expected = hexToBytes(row && row.edit_token_hash);
  if (!expected) return false;
  return timingSafeEqual(await digestEditToken(editToken), expected);
}

function mapMessage(row) {
  return {
    id: Number(row.id),
    clientId: row.client_id,
    date: row.shift_day,
    kind: row.kind,
    text: row.body,
    createdAt: Number(row.created_at) || 0
  };
}

async function getDayGroups(request, env, url) {
  const kind = cleanKind(url.searchParams.get("kind"));
  if (!kind) return json(request, { ok: false, error: "valid kind required" }, 400);
  const requestedLimit = Math.trunc(Number(url.searchParams.get("limit")) || 90);
  const limit = Math.min(180, Math.max(1, requestedLimit));
  const [result, totalResult] = await env.DB.batch([env.DB.prepare(`
    SELECT shift_day, COUNT(*) AS entry_count, MAX(created_at) AS last_activity
    FROM feedback_messages
    WHERE kind = ?1 AND body NOT LIKE '[[rgmood;%'
    GROUP BY shift_day
    ORDER BY shift_day DESC
    LIMIT ?2
  `).bind(kind, limit), env.DB.prepare(`
    SELECT COUNT(*) AS entry_count
    FROM feedback_messages
    WHERE kind = ?1 AND body NOT LIKE '[[rgmood;%'
  `).bind(kind)]);
  const totalRow = (totalResult.results || [])[0];
  return json(request, {
    ok: true,
    kind,
    total: Math.max(0, Number(totalRow && totalRow.entry_count) || 0),
    days: (result.results || []).map((row) => ({
      date: row.shift_day,
      count: Math.max(0, Number(row.entry_count) || 0),
      lastActivity: Math.max(0, Number(row.last_activity) || 0)
    }))
  });
}

// A shift's own mood (emoji + a few words) travels as a message with an
// [[rgmood;…]] marker. It belongs to the mood card, not to the conversation,
// so none of the comment counts include it.
// Match the existing newest-100-comments window, never send the conversation.
async function getMonth(request, env, url) {
  const month = url.searchParams.get("month");
  const from = cleanDay(month + "-01");
  if (!from) return json(request, { ok: false, error: "valid month required" }, 400);
  const count = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
  const to = month + "-" + count;
  const [ratings, markers] = await env.DB.batch([
    env.DB.prepare("SELECT shift_day, reaction, count FROM feedback_ratings WHERE shift_day BETWEEN ?1 AND ?2").bind(from, to),
    env.DB.prepare(`
      SELECT shift_day, body, created_at FROM (
        SELECT shift_day, body, created_at, ROW_NUMBER() OVER (PARTITION BY shift_day ORDER BY id DESC) AS pos
        FROM feedback_messages WHERE shift_day BETWEEN ?1 AND ?2 AND kind = 'comment'
      ) WHERE pos <= 100 AND body LIKE '[[rgmood;%'
      ORDER BY shift_day, created_at DESC, pos
    `).bind(from, to)
  ]);
  const days = {};
  for (let i = 1; i <= count; i++) days[month + "-" + String(i).padStart(2, "0")] = { ratings: {} };
  for (const r of ratings.results) days[r.shift_day].ratings[r.reaction] = r.count;
  for (const m of markers.results) {
    const day = days[m.shift_day];
    if (day.own) continue;
    const match = m.body.match(/^\[\[rgmood;emoji=([^\]]*)\]\]/);
    if (!match) continue;
    try {
      const emoji = decodeURIComponent(match[1]);
      if (emoji) day.own = { emoji, note: m.body.slice(match[0].length).trim().slice(0, 24), at: m.created_at };
    } catch { /* malformed legacy marker */ }
  }
  return json(request, { ok: true, month, days });
}

async function getFeedback(request, env, url) {
  const date = cleanDay(url.searchParams.get("date"));
  const rawKind = url.searchParams.get("kind");
  const kind = cleanKind(rawKind, true);
  if (!date) return json(request, { ok: false, error: "valid date required" }, 400);
  if (rawKind && !kind) return json(request, { ok: false, error: "invalid kind" }, 400);

  const includeMessages = url.searchParams.get("messages") !== "0";
  const requestedLimit = Math.trunc(Number(url.searchParams.get("limit")) || 50);
  const limit = Math.min(100, Math.max(1, requestedLimit));
  const rawBefore = Math.trunc(Number(url.searchParams.get("before")) || 0);
  const before = rawBefore > 0 ? rawBefore : Number.MAX_SAFE_INTEGER;
  const ratingsQuery = env.DB.prepare(
    "SELECT reaction, count, updated_at FROM feedback_ratings WHERE shift_day = ?1"
  ).bind(date);
  const countsQuery = env.DB.prepare(`
    SELECT kind, COUNT(*) AS entry_count
    FROM feedback_messages
    WHERE shift_day = ?1 AND body NOT LIKE '[[rgmood;%'
    GROUP BY kind
  `).bind(date);
  const messagesQuery = kind
    ? env.DB.prepare(`
        SELECT id, client_id, shift_day, kind, body, created_at
        FROM feedback_messages
        WHERE shift_day = ?1 AND kind = ?2 AND id < ?3
        ORDER BY id DESC LIMIT ?4
      `).bind(date, kind, before, limit + 1)
    : env.DB.prepare(`
        SELECT id, client_id, shift_day, kind, body, created_at
        FROM feedback_messages
        WHERE shift_day = ?1 AND id < ?2
        ORDER BY id DESC LIMIT ?3
      `).bind(date, before, limit + 1);

  const results = includeMessages
    ? await env.DB.batch([ratingsQuery, messagesQuery, countsQuery])
    : await env.DB.batch([ratingsQuery, countsQuery]);
  const ratingResult = results[0];
  const messageResult = includeMessages ? results[1] : { results: [] };
  const countResult = includeMessages ? results[2] : results[1];
  const ratings = {};
  for (const row of ratingResult.results || []) {
    const reaction = cleanReaction(row.reaction);
    if (reaction) ratings[reaction] = Math.max(0, Number(row.count) || 0);
  }
  const messageRows = (messageResult.results || []).slice(0, limit);
  const messages = messageRows.map(mapMessage);
  const entryCounts = { comment: 0, suggestion: 0 };
  for (const row of countResult.results || []) {
    const entryKind = cleanKind(row.kind);
    if (entryKind) entryCounts[entryKind] = Math.max(0, Number(row.entry_count) || 0);
  }
  return json(request, {
    ok: true,
    date,
    ratings,
    entryCounts,
    messages,
    hasMore: (messageResult.results || []).length > limit,
    nextBefore: messages.length ? messages[messages.length - 1].id : null
  });
}

// D1 has already committed. Never fail or replay a write because the hint failed.
function changed(env, ctx, topic) {
  if (!env.RG_LIVE || !ctx) return;
  ctx.waitUntil(Promise.resolve().then(() => env.RG_LIVE.getByName("bolus").changed(topic))
    .catch(() => console.warn("RG hint unavailable")));
}

async function addRating(request, env, ctx) {
  const body = await readLimitedJson(request);
  const date = cleanDay(body?.date);
  const reaction = cleanReaction(body?.reaction);
  const delta = Math.trunc(Number(body?.delta) || 0);
  if (!date) return json(request, { ok: false, error: "valid date required" }, 400);
  if (!reaction) return json(request, { ok: false, error: "invalid reaction" }, 400);
  if (delta < 1 || delta > 1000) return json(request, { ok: false, error: "delta must be 1-1000" }, 400);
  // The client batches taps saved while offline, so a delta above 1 is real;
  // but no single request may add more than a handful of votes.
  const counted = Math.min(delta, 10);

  const now = Date.now();
  const results = await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO feedback_ratings (shift_day, reaction, count, updated_at)
      VALUES (?1, ?2, ?3, ?4)
      ON CONFLICT(shift_day, reaction) DO UPDATE SET
        count = feedback_ratings.count + excluded.count,
        updated_at = excluded.updated_at
    `).bind(date, reaction, counted, now),
    env.DB.prepare(
      "SELECT count, updated_at FROM feedback_ratings WHERE shift_day = ?1 AND reaction = ?2"
    ).bind(date, reaction)
  ]);
  const row = (results[1].results || [])[0];
  changed(env, ctx, "rating:" + date);
  return json(request, {
    ok: true,
    date,
    reaction,
    count: Math.max(0, Number(row?.count) || 0),
    updatedAt: Number(row?.updated_at) || now
  });
}

async function addMessage(request, env, ctx) {
  const body = await readLimitedJson(request);
  const date = cleanDay(body?.date);
  const kind = cleanKind(body?.kind);
  const text = cleanText(body?.text);
  const clientId = cleanClientId(body?.clientId);
  // Optional during rollout so an older cached PWA can still post. Such a
  // legacy message is readable but intentionally cannot be edited or deleted.
  const editToken = cleanEditToken(body?.editToken, true);
  if (!date) return json(request, { ok: false, error: "valid date required" }, 400);
  if (!kind) return json(request, { ok: false, error: "invalid kind" }, 400);
  if (!text) return json(request, { ok: false, error: "text must be 1-700 characters" }, 400);
  if (!clientId) return json(request, { ok: false, error: "valid clientId required" }, 400);
  if (body?.editToken && !editToken) return json(request, { ok: false, error: "invalid editToken" }, 400);

  const createdAt = Date.now();
  const editTokenHash = editToken ? await hashEditToken(editToken) : null;
  const results = await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO feedback_messages (client_id, shift_day, kind, body, created_at, edit_token_hash)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6)
      ON CONFLICT(client_id) DO NOTHING
    `).bind(clientId, date, kind, text, createdAt, editTokenHash),
    env.DB.prepare(`
      SELECT id, client_id, shift_day, kind, body, created_at
      FROM feedback_messages WHERE client_id = ?1
    `).bind(clientId)
  ]);
  const row = (results[1].results || [])[0];
  if (!row) return json(request, { ok: false, error: "message unavailable" }, 500);
  if (results[0].meta?.changes) changed(env, ctx, kind + ":" + date);
  return json(request, { ok: true, message: mapMessage(row) }, 201);
}

async function editMessage(request, env, ctx) {
  const body = await readLimitedJson(request);
  const clientId = cleanClientId(body?.clientId);
  const editToken = cleanEditToken(body?.editToken);
  const text = cleanText(body?.text);
  if (!clientId) return json(request, { ok: false, error: "valid clientId required" }, 400);
  if (!editToken) return json(request, { ok: false, error: "valid editToken required" }, 400);
  if (!text) return json(request, { ok: false, error: "text must be 1-700 characters" }, 400);
  if (!await ownsMessage(env, clientId, editToken)) {
    return json(request, { ok: false, error: "message mutation not authorized" }, 403);
  }
  const result = await env.DB.prepare(`
    UPDATE feedback_messages SET body = ?1 WHERE client_id = ?2
    RETURNING id, client_id, shift_day, kind, body, created_at
  `).bind(text, clientId).all();
  const row = (result.results || [])[0];
  if (!row) return json(request, { ok: false, error: "message not found" }, 404);
  changed(env, ctx, row.kind + ":" + row.shift_day);
  return json(request, { ok: true, message: mapMessage(row) });
}

async function deleteMessage(request, env, ctx) {
  const body = await readLimitedJson(request);
  const clientId = cleanClientId(body?.clientId);
  const editToken = cleanEditToken(body?.editToken);
  if (!clientId) return json(request, { ok: false, error: "valid clientId required" }, 400);
  if (!editToken) return json(request, { ok: false, error: "valid editToken required" }, 400);
  if (!await ownsMessage(env, clientId, editToken)) {
    return json(request, { ok: false, error: "message mutation not authorized" }, 403);
  }
  const result = await env.DB.prepare(
    "DELETE FROM feedback_messages WHERE client_id = ?1 RETURNING id, shift_day, kind"
  ).bind(clientId).all();
  if (!(result.results || []).length) return json(request, { ok: false, error: "message not found" }, 404);
  changed(env, ctx, result.results[0].kind + ":" + result.results[0].shift_day);
  return json(request, { ok: true, deleted: true });
}

// DELETE /api/feedback/admin { artId, ticket } — the gallery's administrator removes
// any drawing: minka-api checked the password and deleted the picture, and its
// ticket (checked there again through the service binding) lets this remove every
// message that shows that drawing.
async function adminDeleteArt(request, env, ctx) {
  const body = await readLimitedJson(request);
  const artId = String(body?.artId || "");
  const ticket = String(body?.ticket || "").slice(0, 120);
  if (!/^[a-f0-9]{32}$/.test(artId) || !ticket) return json(request, { ok: false, error: "artId and ticket required" }, 400);
  if (!env.AUTH) return json(request, { ok: false, error: "no auth service" }, 503);
  const check = await env.AUTH.fetch("https://minka-api/api/admin/ticket", {
    method: "POST",
    headers: { authorization: request.headers.get("authorization") || "", "content-type": "application/json" },
    body: JSON.stringify({ artId, ticket })
  });
  const verdict = await check.json().catch(() => null);
  if (!verdict || verdict.ok !== true) return json(request, { ok: false, error: "ticket not valid" }, 403);
  const result = await env.DB.prepare(
    "DELETE FROM feedback_messages WHERE instr(body, ?1) > 0 RETURNING id, shift_day, kind"
  ).bind("art=" + artId).all();
  for (const topic of new Set((result.results || []).map(row => row.kind + ":" + row.shift_day))) changed(env, ctx, topic);
  return json(request, { ok: true, deleted: (result.results || []).length });
}

function cleanStation(value) {
  const text = String(value || "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (!text || text.length > 120 || /[<>]/.test(text)) return "";
  return text;
}

// Which stations played on which shift days, for the statistics view.
// GET /api/radio?from=YYYY-MM-DD&to=YYYY-MM-DD (at most 93 days).
async function getRadioDays(request, env, url) {
  const from = cleanDay(url.searchParams.get("from"));
  const to = cleanDay(url.searchParams.get("to"));
  if (!from || !to || from > to) return json(request, { ok: false, error: "valid from/to required" }, 400);
  const span = (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000;
  if (span > 92) return json(request, { ok: false, error: "range too long" }, 400);
  const result = await env.DB.prepare(
    "SELECT shift_day, station, first_at, plays FROM radio_days WHERE shift_day BETWEEN ?1 AND ?2 ORDER BY shift_day, first_at"
  ).bind(from, to).all();
  return json(request, {
    ok: true,
    from,
    to,
    live: !!env.RG_LIVE,
    days: (result.results || []).map((row) => ({
      day: row.shift_day,
      station: row.station,
      firstAt: Math.max(0, Number(row.first_at) || 0),
      plays: Math.max(1, Number(row.plays) || 1)
    }))
  });
}

// POST /api/radio { date, station } — records that a station was switched on during that shift day: the first
// time adds its row, each later switch counts one more play. The day may not be in the future.
async function addRadioDay(request, env, ctx) {
  const body = await readLimitedJson(request);
  const date = cleanDay(body?.date);
  const station = cleanStation(body?.station);
  if (!date) return json(request, { ok: false, error: "valid date required" }, 400);
  if (!station) return json(request, { ok: false, error: "valid station required" }, 400);
  const today = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); // Riga is UTC+2/+3
  if (date > today) return json(request, { ok: false, error: "date in the future" }, 400);
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO radio_days (shift_day, station, first_at, plays) VALUES (?1, ?2, ?3, 1) ON CONFLICT(shift_day, station) DO UPDATE SET plays = plays + 1"
  ).bind(date, station, now).run();
  changed(env, ctx, "radio:" + date);
  return json(request, { ok: true, date, station });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return json(request, { ok: true, service: "minka-feedback-api" });
    }

    if (FEEDBACK_PATHS.has(url.pathname)) {
      const refusal = authRefusal(await checkAuth(request, env), env, url.pathname, request.method);
      if (refusal) return json(request, { ok: false, error: refusal }, 401);
    }

    try {
      if (url.pathname === "/api/feedback/month" && request.method === "GET") return await getMonth(request, env, url);
      if (url.pathname === "/api/feedback/days" && request.method === "GET") return await getDayGroups(request, env, url);
      if (url.pathname === "/api/feedback" && request.method === "GET") return await getFeedback(request, env, url);
      if (url.pathname === "/api/feedback/rating" && request.method === "POST") return await addRating(request, env, ctx);
      if (url.pathname === "/api/feedback/message" && request.method === "POST") return await addMessage(request, env, ctx);
      if (url.pathname === "/api/feedback/message" && request.method === "PATCH") return await editMessage(request, env, ctx);
      if (url.pathname === "/api/feedback/message" && request.method === "DELETE") return await deleteMessage(request, env, ctx);
      if (url.pathname === "/api/feedback/admin" && request.method === "DELETE") return await adminDeleteArt(request, env, ctx);
      if (url.pathname === "/api/radio" && request.method === "GET") return await getRadioDays(request, env, url);
      if (url.pathname === "/api/radio" && request.method === "POST") return await addRadioDay(request, env, ctx);
      if (FEEDBACK_PATHS.has(url.pathname)) return json(request, { ok: false, error: "Method not allowed" }, 405);
      return json(request, { ok: false, error: "Not found" }, 404);
    } catch (error) {
      console.error(JSON.stringify({
        message: "feedback request failed",
        path: url.pathname,
        error: error instanceof Error ? error.message : String(error)
      }));
      return json(request, { ok: false, error: "Feedback storage unavailable" }, 500);
    }
  }
};
