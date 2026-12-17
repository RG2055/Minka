// Forwards /api/... to radiorecord.ru for the radio metadata (the site sends no
// CORS headers). Every open radio polls /api/stations/now/ (~460 KB), so GET
// replies are shared through the edge cache for a few seconds, and when Radio
// Record answers 429 or an error the last good copy is served instead.
import { handleWorld } from "./world.js";
import { handleTops, refreshTops } from "./tops.js";
const FRESH_SECONDS = (path) => (path.startsWith("/api/stations/now") ? 5 : 3600);
const STALE_SECONDS = 600;

function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,accept",
  };
}

function toClient(body, status, contentType, extra) {
  const res = new Response(body, { status });
  if (contentType) res.headers.set("content-type", contentType);
  Object.entries(corsHeaders()).forEach(([k, v]) => res.headers.set(k, v));
  res.headers.set("cache-control", "no-store");
  for (const [k, v] of Object.entries(extra || {})) res.headers.set(k, v);
  return res;
}

function cacheKey(target, kind) {
  return new Request("https://radio-proxy.cache/" + kind + "/" + encodeURIComponent(target));
}

// Only opt-in clients receive a projection. Cache the original response once
// for every station and legacy client, even during an upstream outage.
function projection(url) {
  if (url.pathname === "/api/stations/" && url.search === "?rg=compact") return "catalogue";
  if (url.pathname === "/api/stations/now/") return url.search.match(/^\?rg_station=(\d{1,12})$/)?.[1];
}

async function present(mode, body, status, contentType, extra) {
  if (!mode || status !== 200) return toClient(body, status, contentType, extra);
  try {
    const json = await new Response(body).json();
    const root = json?.result ?? json?.data ?? json;
    const rows = Array.isArray(root) ? root : root?.stations;
    if (!Array.isArray(rows)) throw new Error("Missing stations");
    let result;
    if (mode === "catalogue") {
      const stations = rows.map(s => ({
        id: s.id ?? s.station_id, title: s.title || s.name, prefix: s.prefix || s.code,
        tooltip: s.tooltip || s.description, cover: s.bg_image_mobile || s.bg_image || s.cover,
        stream_320: s.stream_320 || s.stream_256 || s.stream_192,
        stream_128: s.stream_128 || s.stream_96, stream_64: s.stream_64,
        stream_hls: s.hls || s.stream_hls, stream: s.stream, url: s.url,
      }));
      result = { stations };
    } else {
      result = rows.filter(s => String(s.id ?? s.station_id) === mode);
    }
    return toClient(JSON.stringify({ rg: 1, result }), 200, "application/json", extra);
  } catch {
    return toClient("Invalid radio metadata", 502, "text/plain", extra);
  }
}

export default {
  // The radio tops are rebuilt here in the background (src/tops.js); most runs find them fresh and do nothing.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshTops(env).catch(() => {}));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // The world directory, filtered to what RG's radio can play (src/world.js)
    if (url.pathname === "/world/search" || url.pathname === "/world/tops") {
      if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });
      return url.pathname === "/world/tops" ? handleTops(request, env, ctx, corsHeaders()) : handleWorld(request, ctx, corsHeaders());
    }
    // Only allow /api/... paths
    if (!url.pathname.startsWith("/api/")) {
      return new Response("Use /api/... e.g. /api/stations/", { status: 404 });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }

    const mode = request.method === "GET" && projection(url);
    const target = "https://www.radiorecord.ru" + url.pathname + (mode ? "" : url.search);
    const cache = caches.default;
    const isGet = request.method === "GET";

    if (isGet) {
      const hit = await cache.match(cacheKey(target, "fresh"));
      if (hit) return present(mode, hit.body, hit.status, hit.headers.get("content-type"), { "x-proxy-cache": "hit" });
    }

    let upstream = null;
    try {
      upstream = await fetch(target, {
        method: request.method,
        headers: {
          "accept": request.headers.get("accept") || "*/*",
          "content-type": request.headers.get("content-type") || "application/json",
        },
        body: isGet ? undefined : await request.arrayBuffer(),
      });
    } catch (_e) {
      upstream = null;
    }

    if (isGet && (!upstream || upstream.status === 429 || upstream.status >= 500)) {
      const stale = await cache.match(cacheKey(target, "stale"));
      if (stale) return present(mode, stale.body, 200, stale.headers.get("content-type"), { "x-proxy-cache": "stale" });
    }
    if (!upstream) return toClient("Upstream unavailable", 502, "text/plain");

    const body = await upstream.arrayBuffer();
    const contentType = upstream.headers.get("content-type");
    if (isGet && upstream.status === 200) {
      const store = (kind, seconds) => cache.put(cacheKey(target, kind), new Response(body.slice(0), {
        headers: { "content-type": contentType || "application/json", "cache-control": "public, max-age=" + seconds },
      }));
      ctx.waitUntil(Promise.all([store("fresh", FRESH_SECONDS(url.pathname)), store("stale", STALE_SECONDS)]));
    }
    return present(mode, body, upstream.status, contentType);
  }
};
