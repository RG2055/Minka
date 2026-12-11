// The date card's photo: Bing's picture of the day, one small copy per duty day.
// GET /daily-image/YYYY-MM-DD answers from KV (a year in the browser's cache, the address never changes);
// the first ask of a day takes it from Bing, already cut by Bing's own image service to the card's
// 640x256 (smart crop, ~15-45 KB JPEG), so nothing is decoded or encoded here. When Bing has no picture
// for that day or does not answer, the address sends the page to the last good day's picture for 10 min.
// The picture's Mica colours (mica.js, the header tiles' surfaces) ride on the same answer, in its x-mica header.
import { rigaOffset } from "./riga-date.js";
import { micaColors } from "./mica.js";

const KEY = "daily-image:";
const LAST = "daily-image:last";
const HOUR = 3600000;
// en-GB turns over at 00:00 UTC (02:00 in Riga), so the new picture is there before the 08:00 shift change.
const FEED = "https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=en-GB";

// The duty day: the Riga date, until 08:00 still the day before.
export function shiftDay(now = Date.now()) {
  return new Date(now + rigaOffset(now) - 8 * HOUR).toISOString().slice(0, 10);
}

async function fromBing(day, fetchFn) {
  const feed = await fetchFn(FEED);
  if (!feed.ok) return null;
  const item = ((await feed.json()).images || []).find((i) => i && i.startdate === day.replace(/-/g, ""));
  if (!item || !/^\/th\?id=OHR\.[\w.-]+$/.test(item.urlbase || "")) return null;
  const pic = await fetchFn("https://www.bing.com" + item.urlbase + "_1920x1080.jpg&w=640&h=256&c=7&rs=1&qlt=75&pid=hp");
  const type = pic.headers.get("content-type") || "";
  if (!pic.ok || !/^image\/(jpeg|webp)$/.test(type)) return null;
  const body = await pic.arrayBuffer();
  if (body.byteLength < 2000 || body.byteLength > 150000) return null;
  return { body, type, credit: String(item.copyright || "").slice(0, 300) };
}

export async function dailyImage(env, day, headers, now = Date.now(), fetchFn = fetch) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(Date.parse(day))) return new Response("Bad date", { status: 400, headers });
  const image = (body, type, mica, credit) => {
    const expose = [headers["access-control-expose-headers"], mica ? "x-mica" : "", credit ? "x-credit" : ""].filter(Boolean).join(", ");
    return new Response(body, { headers: { ...headers, "content-type": type, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff",
      ...(mica ? { "x-mica": mica } : {}),
      ...(credit ? { "x-credit": encodeURIComponent(credit) } : {}),
      ...(expose ? { "access-control-expose-headers": expose } : {}) } });
  };
  const mica = (body) => (micaColors(body) || []).join(" ");
  const kept = await env.MINKA_EMOJI.getWithMetadata(KEY + day, { type: "arrayBuffer", cacheTtl: 86400 });
  if (kept.value) {
    const meta = kept.metadata || {};
    if (meta.mica == null) { meta.mica = mica(kept.value); await env.MINKA_EMOJI.put(KEY + day, kept.value, { expirationTtl: 40 * 24 * 3600, metadata: meta }); }   // (a day stored before the colours)
    return image(kept.value, meta.type || "image/jpeg", meta.mica, meta.credit);
  }

  const today = shiftDay(now), oldest = shiftDay(now - 7 * 24 * HOUR);
  let got = null;
  if (day <= today && day >= oldest) {
    try { got = await fromBing(day, fetchFn); } catch (error) { console.error(JSON.stringify({ message: "Daily image fetch failed", day, error: String(error) })); }
  }
  if (got) {
    got.mica = mica(got.body);
    await env.MINKA_EMOJI.put(KEY + day, got.body, { expirationTtl: 40 * 24 * 3600, metadata: { type: got.type, credit: got.credit, mica: got.mica } });
    const last = await env.MINKA_EMOJI.get(LAST);
    if (!last || day > last) await env.MINKA_EMOJI.put(LAST, day);
    return image(got.body, got.type, got.mica, got.credit);
  }
  const last = await env.MINKA_EMOJI.get(LAST);
  if (!last || last === day) return new Response("Not found", { status: 404, headers: { ...headers, "cache-control": "no-store" } });
  return new Response(null, { status: 307, headers: { ...headers, location: "/daily-image/" + last, "cache-control": "public, max-age=600" } });
}
